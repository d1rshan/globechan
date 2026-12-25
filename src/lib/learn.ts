/**
 * Learn mode (docs/learn.md): the per-country, per-skill records, the confidence maths, which
 * round comes next, the passport, and merging and checking saved progress.
 *
 * Shared by the browser and the Worker, so both apply answers the same way. Records hold raw
 * facts only; confidence and levels are always worked out from them, at the time asked.
 * Nothing here touches the DOM or storage.
 */
import HINTS from '../data/hints.json';
import { QUIZZES, getQuiz, type RegionQuizId } from './quiz';
import { BY_ID, POOL, type CountryMeta } from './countries';
import { addDays } from './daily';

export const SKILLS = ['name', 'find'] as const;
export type Skill = (typeof SKILLS)[number];
/** Which skills a session asks. */
export type LearnMode = Skill | 'mix';
export const LEARN_MODES: LearnMode[] = ['mix', 'name', 'find'];
export const modeSkills = (m: LearnMode): Skill[] => (m === 'mix' ? [...SKILLS] : [m]);

/** One country and one skill, for one player. */
export interface LearnRecord {
  /** First asked, ms since epoch. */
  seenAt: number;
  /** Last asked. */
  lastAt: number;
  attempts: number;
  correct: number;
  /** Right answers in a row right now. */
  streak: number;
  /** The last 8 results as bits, newest in bit 0 (1 = right). */
  recent: number;
  /** Different days it was right; a miss halves it. */
  days: number;
  /** The last of those days (the player's local YYYY-MM-DD). */
  lastDay: string | null;
  /** Running average answer time. */
  avgMs: number;
  /** When either level first reached Shaky: unlocked for good. */
  unlockedAt: number | null;
}
/** Keyed by `recordKey`. */
export type LearnRecords = Record<string, LearnRecord>;

/** One local date of learning: the streak and the profile's activity chart. */
export interface LearnDay {
  date: string;
  rounds: number;
  correct: number;
  newCountries: number;
  /** Active time (docs/learn.md#timer) up to each answer. */
  activeMs: number;
}
export type LearnDays = Record<string, LearnDay>;

/** One answered round, as saved and synced. */
export interface LearnAnswer {
  id: string;
  skill: Skill;
  /** Right without the hint. */
  ok: boolean;
  /** Time to answer. */
  ms: number;
  /** When it was answered, ms since epoch. */
  at: number;
  /** The player's local date then. */
  day: string;
  /** Active time since the answer before it. */
  activeMs: number;
}

export interface LearnState {
  records: LearnRecords;
  days: LearnDays;
}

export const recordKey = (id: string, skill: Skill) => `${id}:${skill}`;
export const emptyState = (): LearnState => ({ records: {}, days: {} });

// --- the maths ----------------------------------------------------------------------

export const RECENT_BITS = 8;
/** Each older answer counts this much less in `form`. */
const FORM_DECAY = 0.8;
/** Full speed marks at or under FAST_MS, none at or over SLOW_MS. */
export const FAST_MS = 3000;
export const SLOW_MS = 15000;
/** Longer answers count as this long, so walking away doesn't wreck the average. */
export const MS_CAP = 30000;
const AVG_RATE = 0.3;
/** Memory stability doubles with each day right, up to 2^(7-1) = 64 days. */
const MAX_DAYS_EXP = 7;
/** Stability right after a miss. */
const MISS_STABILITY = 0.5;
const DAY_MS = 86_400_000;

export const LEVELS = ['new', 'learning', 'shaky', 'known', 'mastered'] as const;
export type Level = (typeof LEVELS)[number];
export const levelRank = (l: Level) => LEVELS.indexOf(l);
export const SHAKY = 0.4;
export const KNOWN = 0.7;
export const MASTERED = 0.85;
export const LEVEL_NAMES: Record<Level, string> = { new: 'New', learning: 'Learning', shaky: 'Shaky', known: 'Known', mastered: 'Mastered' };

/** Recent form, 0–1: the last 8 answers, newer ones weighted more. */
export function form(r: LearnRecord): number {
  const n = Math.min(r.attempts, RECENT_BITS);
  let s = 0;
  let w = 0;
  for (let i = 0; i < n; i++) {
    const wi = FORM_DECAY ** i;
    s += wi * ((r.recent >> i) & 1);
    w += wi;
  }
  return w ? s / w : 0;
}

/** Speed, 0–1. */
export const speed = (r: LearnRecord) => Math.max(0, Math.min(1, (SLOW_MS - r.avgMs) / (SLOW_MS - FAST_MS)));

/** How many days it takes to half-forget. */
export const stability = (r: LearnRecord) => (r.streak > 0 ? 2 ** (Math.min(r.days, MAX_DAYS_EXP) - 1) : MISS_STABILITY);

/** How much is still remembered, 0–1: halves every `stability` days since it was last asked. */
export const memory = (r: LearnRecord, now: number) => 2 ** (-Math.max(0, now - r.lastAt) / DAY_MS / stability(r));

/** Confidence, 0–1. */
export const confidence = (r: LearnRecord | undefined, now: number) => (r ? memory(r, now) * (0.8 * form(r) + 0.2 * speed(r)) : 0);

/** The level; `days` gates the top two so an evening of cramming can't reach them. */
export function level(r: LearnRecord | undefined, now: number): Level {
  if (!r) return 'new';
  const c = confidence(r, now);
  if (c >= MASTERED && r.days >= 4) return 'mastered';
  if (c >= KNOWN && r.days >= 2) return 'known';
  if (c >= SHAKY) return 'shaky';
  return 'learning';
}

/** The record after one more answer. */
export function applyAnswer(prev: LearnRecord | undefined, a: LearnAnswer): LearnRecord {
  const ok = a.ok ? 1 : 0;
  const ms = Math.min(Math.max(0, a.ms), MS_CAP);
  const r: LearnRecord = prev
    ? { ...prev }
    : { seenAt: a.at, lastAt: a.at, attempts: 0, correct: 0, streak: 0, recent: 0, days: 0, lastDay: null, avgMs: ms, unlockedAt: null };
  r.attempts += 1;
  r.correct += ok;
  r.recent = ((r.recent << 1) | ok) & 0xff;
  r.streak = ok ? r.streak + 1 : 0;
  if (ok && a.day !== r.lastDay) {
    r.days += 1;
    r.lastDay = a.day;
  }
  if (!ok) r.days = Math.floor(r.days / 2);
  if (prev) r.avgMs = Math.round(r.avgMs + AVG_RATE * (ms - r.avgMs));
  r.lastAt = a.at;
  if (r.unlockedAt === null && confidence(r, a.at) >= SHAKY) r.unlockedAt = a.at;
  return r;
}

/** Per answer, at most this much active time counts (the timer stops after a minute idle anyway). */
export const ACTIVE_CAP_MS = 5 * 60_000;

/**
 * Applies answers in time order, updating records and day rows in place. An answer no newer
 * than its record's last one is skipped, so sending the same answers twice is harmless.
 * Returns the answers applied, with whether each was the country's first round ever.
 */
export function applyAnswers(state: LearnState, answers: LearnAnswer[]): { answer: LearnAnswer; isNew: boolean }[] {
  const out: { answer: LearnAnswer; isNew: boolean }[] = [];
  for (const a of [...answers].sort((x, y) => x.at - y.at)) {
    const key = recordKey(a.id, a.skill);
    const prev = state.records[key];
    if (prev && a.at <= prev.lastAt) continue;
    const isNew = !isMet(state.records, a.id);
    state.records[key] = applyAnswer(prev, a);
    const d = (state.days[a.day] ??= { date: a.day, rounds: 0, correct: 0, newCountries: 0, activeMs: 0 });
    d.rounds += 1;
    d.correct += a.ok ? 1 : 0;
    d.newCountries += isNew ? 1 : 0;
    d.activeMs += Math.min(Math.max(0, Math.round(a.activeMs)), ACTIVE_CAP_MS);
    out.push({ answer: a, isNew });
  }
  return out;
}

/** Met = asked at least once, in either skill. */
export const isMet = (records: LearnRecords, id: string) => SKILLS.some((s) => records[recordKey(id, s)]);

// --- regions -------------------------------------------------------------------------

/** The countries a session draws from: the world or one quiz region. */
export function regionPool(region: RegionQuizId): CountryMeta[] {
  return (getQuiz(region) ?? QUIZZES[0]).countries;
}

/** The order new countries come in: easiest tier first, then the biggest (easier to find). */
export function introOrder(pool: CountryMeta[]): CountryMeta[] {
  return [...pool].sort((a, b) => a.tier - b.tier || b.areaKm2 - a.areaKm2 || a.id.localeCompare(b.id));
}

export const hintFor = (id: string): string => (HINTS as Record<string, string>)[id] ?? '';

// --- which round next ----------------------------------------------------------------

/** A round played this session. `ok` once answered. */
export interface Turn {
  id: string;
  skill: Skill;
  ok?: boolean;
}
export interface Pick {
  country: CountryMeta;
  skill: Skill;
  /** The country's first round ever: it gets the intro card. */
  isNew: boolean;
}

/** A pair asked this recently isn't asked again (unless nothing else is left). */
export const RECENT_SKIP = 3;
/**
 * A pair is unsettled until it's right this many times in a row (and past Learning). One
 * right answer is already Shaky, so the cap below counts unsettled pairs, not Learning ones:
 * otherwise a player on a roll would get a new country every round and never see one twice.
 */
export const SETTLE_STREAK = 2;
/** Unsettled pairs come back sooner: this much on top of their priority. */
const UNSETTLED_BOOST = 0.3;
/** New countries wait while this many pairs are unsettled… */
export const LEARNING_CAP = 5;
/** …unless at least WARM_RIGHT of the last WARM_WINDOW answers were right. */
export const WARM_WINDOW = 5;
export const WARM_RIGHT = 4;
const JITTER = 0.15;

/**
 * The next round. Started pairs compete on weakness, (1 − C) plus a little randomness, with
 * a boost for unsettled ones; a met country's untried skill counts as C = 0. A new country
 * (the easiest unmet one) comes in when the player is doing well and few pairs are
 * unsettled, when everything started is Known or better, or when nothing else can be asked.
 * Null only for an empty pool.
 */
export function pickNext(pool: CountryMeta[], skills: Skill[], records: LearnRecords, history: Turn[], now: number, rng = Math.random): Pick | null {
  const pairs = pool
    .filter((c) => isMet(records, c.id))
    .flatMap((c) => skills.map((skill) => ({ c, skill, rec: records[recordKey(c.id, skill)] })));
  const lvl = (p: (typeof pairs)[number]) => (p.rec ? level(p.rec, now) : 'learning');
  const last = history[history.length - 1];
  const recent = new Set(history.slice(-RECENT_SKIP).map((t) => recordKey(t.id, t.skill)));
  let cands = pairs.filter((p) => !recent.has(recordKey(p.c.id, p.skill)) && p.c.id !== last?.id);

  const unsettled = (p: (typeof pairs)[number]) => !p.rec || p.rec.streak < SETTLE_STREAK || lvl(p) === 'learning';
  const learning = pairs.filter(unsettled).length;
  const window = history.filter((t) => t.ok !== undefined).slice(-WARM_WINDOW);
  const warm = window.length >= WARM_WINDOW && window.filter((t) => t.ok).length >= WARM_RIGHT;
  const allKnown = pairs.every((p) => levelRank(lvl(p)) >= levelRank('known'));
  const fresh = introOrder(pool).find((c) => !isMet(records, c.id));
  if (fresh && (!cands.length || allKnown || (warm && learning < LEARNING_CAP))) {
    return { country: fresh, skill: skills.length === 1 ? skills[0] : rng() < 0.5 ? 'name' : 'find', isNew: true };
  }

  if (!cands.length) cands = pairs.filter((p) => p.c.id !== last?.id);
  if (!cands.length) cands = pairs;
  if (!cands.length) return null;
  let best = cands[0];
  let bestP = -Infinity;
  for (const p of cands) {
    const pr = 1 - confidence(p.rec, now) + (unsettled(p) ? UNSETTLED_BOOST : 0) + rng() * JITTER;
    if (pr > bestP) {
      best = p;
      bestP = pr;
    }
  }
  return { country: best.c, skill: best.skill, isNew: false };
}

// --- passport ------------------------------------------------------------------------

/** none: never met; met: started, not unlocked yet; then unlocked (for good), stamped (both Known), gold (both Mastered). */
export const STAMPS = ['none', 'met', 'unlocked', 'stamped', 'gold'] as const;
export type Stamp = (typeof STAMPS)[number];

export interface SkillView {
  level: Level;
  /** 0–1. */
  confidence: number;
  attempts: number;
  correct: number;
}
export interface PassportEntry {
  id: string;
  stamp: Stamp;
  /** The mean of both skills' confidence (an untried skill counts as 0): the passport's order. */
  score: number;
  unlockedAt: number | null;
  name: SkillView | null;
  find: SkillView | null;
}

function skillView(r: LearnRecord | undefined, now: number): SkillView | null {
  return r ? { level: level(r, now), confidence: confidence(r, now), attempts: r.attempts, correct: r.correct } : null;
}

export function passportEntry(records: LearnRecords, id: string, now: number): PassportEntry {
  const n = records[recordKey(id, 'name')];
  const f = records[recordKey(id, 'find')];
  const name = skillView(n, now);
  const find = skillView(f, now);
  const both = (l: Level) => !!name && !!find && levelRank(name.level) >= levelRank(l) && levelRank(find.level) >= levelRank(l);
  const unlocks = [n?.unlockedAt, f?.unlockedAt].filter((t): t is number => typeof t === 'number');
  const unlockedAt = unlocks.length ? Math.min(...unlocks) : null;
  const stamp: Stamp = !n && !f ? 'none' : both('mastered') ? 'gold' : both('known') ? 'stamped' : unlockedAt !== null ? 'unlocked' : 'met';
  return { id, stamp, score: ((name?.confidence ?? 0) + (find?.confidence ?? 0)) / 2, unlockedAt, name, find };
}

/** Every met country's entry (the profile sends these; `passportGrid` fills in the rest). */
export function passportEntries(records: LearnRecords, now: number): PassportEntry[] {
  const ids = new Set(Object.keys(records).map((k) => k.split(':')[0]));
  return [...ids].filter((id) => BY_ID.get(id)?.inPool).map((id) => passportEntry(records, id, now));
}

const stampRank = (s: Stamp) => STAMPS.indexOf(s);

/**
 * The whole passport for a region: strongest first (gold, stamped, unlocked, met, each by
 * score), then the countries not met yet in the order they'd be introduced.
 */
export function passportGrid(entries: PassportEntry[], region: RegionQuizId = 'world'): PassportEntry[] {
  const pool = regionPool(region);
  const byId = new Map(entries.map((e) => [e.id, e]));
  const met = pool
    .map((c) => byId.get(c.id))
    .filter((e): e is PassportEntry => !!e && e.stamp !== 'none')
    .sort((a, b) => stampRank(b.stamp) - stampRank(a.stamp) || b.score - a.score || a.id.localeCompare(b.id));
  const rest = introOrder(pool)
    .filter((c) => !byId.has(c.id) || byId.get(c.id)!.stamp === 'none')
    .map((c): PassportEntry => ({ id: c.id, stamp: 'none', score: 0, unlockedAt: null, name: null, find: null }));
  return [...met, ...rest];
}

export const isUnlocked = (e: PassportEntry) => stampRank(e.stamp) >= stampRank('unlocked');

/** Unlocked countries out of the region's total. */
export function regionProgress(entries: PassportEntry[], region: RegionQuizId): { unlocked: number; total: number } {
  const pool = regionPool(region);
  const ids = new Set(entries.filter(isUnlocked).map((e) => e.id));
  return { unlocked: pool.filter((c) => ids.has(c.id)).length, total: pool.length };
}

export interface LearnTiles {
  unlocked: number;
  stamped: number;
  gold: number;
  streak: number;
  bestStreak: number;
  activeMs: number;
}

/**
 * The tile numbers. `today` is the date the streak counts up to (the player's local date in
 * the browser; `streakToday` on a profile). Stamped includes gold.
 */
export function learnTiles(entries: PassportEntry[], days: LearnDay[], today: string): LearnTiles {
  const dates = days.filter((d) => d.rounds > 0).map((d) => d.date).sort();
  let bestStreak = 0;
  let run = 0;
  for (let i = 0; i < dates.length; i++) {
    run = i && addDays(dates[i - 1], 1) === dates[i] ? run + 1 : 1;
    bestStreak = Math.max(bestStreak, run);
  }
  const set = new Set(dates);
  let streak = 0;
  for (let d = set.has(today) ? today : addDays(today, -1); set.has(d); d = addDays(d, -1)) streak++;
  return {
    unlocked: entries.filter(isUnlocked).length,
    stamped: entries.filter((e) => e.stamp === 'stamped' || e.stamp === 'gold').length,
    gold: entries.filter((e) => e.stamp === 'gold').length,
    streak,
    bestStreak,
    activeMs: days.reduce((t, d) => t + d.activeMs, 0),
  };
}

export interface LearnSkill {
  /** Share right, 0–1, and mean answer time, per skill; null when never played. */
  name: { accuracy: number; avgMs: number } | null;
  find: { accuracy: number; avgMs: number } | null;
}

/** The skill line: accuracy and speed for each skill, over every country. */
export function learnSkill(records: LearnRecords): LearnSkill {
  const one = (skill: Skill) => {
    let attempts = 0;
    let correct = 0;
    let ms = 0;
    for (const [k, r] of Object.entries(records)) {
      if (!k.endsWith(`:${skill}`)) continue;
      attempts += r.attempts;
      correct += r.correct;
      ms += r.avgMs * r.attempts;
    }
    return attempts ? { accuracy: correct / attempts, avgMs: ms / attempts } : null;
  };
  return { name: one('name'), find: one('find') };
}

// --- after an answer: what changed ---------------------------------------------------

export type LearnEvent =
  | { kind: 'level'; id: string; skill: Skill; from: Level; to: Level }
  | { kind: 'unlock' | 'stamp' | 'gold'; id: string };

/**
 * What one answer changed for its country: a skill's level going up or down, and the
 * passport's unlock, stamp and gold. Compare the entries from just before and just after.
 */
export function answerEvents(before: PassportEntry, after: PassportEntry, skill: Skill): LearnEvent[] {
  const out: LearnEvent[] = [];
  const from = before[skill]?.level ?? 'new';
  const to = after[skill]?.level ?? 'new';
  // A first answer making it Learning isn't news.
  if (from !== to && !(from === 'new' && to === 'learning')) out.push({ kind: 'level', id: after.id, skill, from, to });
  const rank = (s: Stamp) => stampRank(s);
  if (rank(before.stamp) < rank('unlocked') && rank(after.stamp) >= rank('unlocked')) out.push({ kind: 'unlock', id: after.id });
  if (rank(before.stamp) < rank('stamped') && rank(after.stamp) >= rank('stamped')) out.push({ kind: 'stamp', id: after.id });
  if (before.stamp !== 'gold' && after.stamp === 'gold') out.push({ kind: 'gold', id: after.id });
  return out;
}

// --- merging a guest's progress into an account --------------------------------------

/**
 * Two records of the same country and skill: counts add up, and the histories join with the
 * more recent one's answers last, as if they had been played in that order.
 */
export function mergeRecord(a: LearnRecord, b: LearnRecord): LearnRecord {
  const [older, newer] = a.lastAt >= b.lastAt ? [b, a] : [a, b];
  const unlocks = [a.unlockedAt, b.unlockedAt].filter((t): t is number => t !== null);
  // `form` reads min(attempts, 8) bits, so the newer record's valid bits go on top of the
  // older's: taking the newer's alone would read its unfilled bits as misses.
  const n = Math.min(newer.attempts, RECENT_BITS);
  const recent = ((older.recent << n) | (newer.recent & ((1 << n) - 1))) & 0xff;
  return {
    seenAt: Math.min(a.seenAt, b.seenAt),
    lastAt: newer.lastAt,
    attempts: a.attempts + b.attempts,
    correct: a.correct + b.correct,
    // A newer record right every time carries on the older one's run.
    streak: newer.streak === newer.attempts ? newer.streak + older.streak : newer.streak,
    recent,
    days: Math.max(older.days, newer.days),
    lastDay: newer.lastDay,
    avgMs: newer.avgMs,
    unlockedAt: unlocks.length ? Math.min(...unlocks) : null,
  };
}

/** Adds `from` into `into` (in place): records merged, day rows added up. */
export function mergeState(into: LearnState, from: LearnState): LearnState {
  for (const [k, r] of Object.entries(from.records)) into.records[k] = into.records[k] ? mergeRecord(into.records[k], r) : { ...r };
  for (const [date, d] of Object.entries(from.days)) {
    const t = (into.days[date] ??= { date, rounds: 0, correct: 0, newCountries: 0, activeMs: 0 });
    t.rounds += d.rounds;
    t.correct += d.correct;
    t.newCountries += d.newCountries;
    t.activeMs += d.activeMs;
  }
  return into;
}

// --- checking what a browser sends (the Worker) --------------------------------------

/** Most answers one sync may carry. */
export const MAX_SYNC = 500;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const int = (x: unknown, min: number, max: number) => typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max;
const realDate = (s: unknown): s is string => typeof s === 'string' && DATE_RE.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
const poolId = (id: unknown): id is string => typeof id === 'string' && !!BY_ID.get(id)?.inPool;
/** A local date can be up to 14 hours ahead of UTC and 12 behind; a day either side is plenty. */
const dayFits = (day: string, at: number) => Math.abs(Date.parse(`${day}T12:00:00Z`) - at) <= 2 * DAY_MS;

export type Checked<T> = { ok: true; value: T } | { ok: false; reason: string };

/**
 * A sync's answers: real pool countries and skills, sane numbers, no further ahead than a
 * few minutes, and no older than 60 days. Answer times are clamped, not rejected.
 */
export function checkAnswers(body: unknown, now: number): Checked<LearnAnswer[]> {
  const list = (body as { answers?: unknown } | null)?.answers;
  if (!Array.isArray(list) || !list.length || list.length > MAX_SYNC) return { ok: false, reason: 'answers' };
  const out: LearnAnswer[] = [];
  for (const a of list as Record<string, unknown>[]) {
    if (!a || typeof a !== 'object') return { ok: false, reason: 'answer' };
    if (!poolId(a.id) || !SKILLS.includes(a.skill as Skill) || typeof a.ok !== 'boolean') return { ok: false, reason: 'country' };
    if (!int(a.at, now - 60 * DAY_MS, now + 5 * 60_000)) return { ok: false, reason: 'time' };
    if (!realDate(a.day) || !dayFits(a.day, a.at as number)) return { ok: false, reason: 'day' };
    if (!int(a.ms, 0, Number.MAX_SAFE_INTEGER) || !int(a.activeMs, 0, Number.MAX_SAFE_INTEGER)) return { ok: false, reason: 'ms' };
    out.push({
      id: a.id,
      skill: a.skill as Skill,
      ok: a.ok,
      ms: Math.min(a.ms as number, MS_CAP),
      at: a.at as number,
      day: a.day,
      activeMs: Math.min(a.activeMs as number, ACTIVE_CAP_MS),
    });
  }
  return { ok: true, value: out };
}

function checkRecord(r: unknown, now: number): r is LearnRecord {
  if (!r || typeof r !== 'object') return false;
  const x = r as Record<string, unknown>;
  return (
    int(x.seenAt, 0, now + 60_000) &&
    int(x.lastAt, x.seenAt as number, now + 60_000) &&
    int(x.attempts, 1, 1e6) &&
    int(x.correct, 0, x.attempts as number) &&
    int(x.streak, 0, x.attempts as number) &&
    int(x.recent, 0, 255) &&
    int(x.days, 0, 1e5) &&
    (x.lastDay === null || realDate(x.lastDay)) &&
    int(x.avgMs, 0, MS_CAP) &&
    (x.unlockedAt === null || int(x.unlockedAt, x.seenAt as number, now + 60_000))
  );
}

/** A guest's saved progress, merged into an account on sign-in. */
export function checkGuestState(body: unknown, now: number): Checked<{ state: LearnState; mergeId: string }> {
  const b = body as { records?: unknown; days?: unknown; mergeId?: unknown } | null;
  if (!b || typeof b.records !== 'object' || !b.records || typeof b.days !== 'object' || !b.days) return { ok: false, reason: 'shape' };
  if (typeof b.mergeId !== 'string' || !/^[\w-]{8,64}$/.test(b.mergeId)) return { ok: false, reason: 'mergeId' };
  const records: LearnRecords = {};
  const recs = Object.entries(b.records as Record<string, unknown>);
  if (recs.length > POOL.length * SKILLS.length) return { ok: false, reason: 'records' };
  for (const [k, r] of recs) {
    const [id, skill] = k.split(':');
    if (!poolId(id) || !SKILLS.includes(skill as Skill) || !checkRecord(r, now)) return { ok: false, reason: `record ${k}` };
    const { seenAt, lastAt, attempts, correct, streak, recent, days, lastDay, avgMs, unlockedAt } = r;
    records[recordKey(id, skill as Skill)] = { seenAt, lastAt, attempts, correct, streak, recent, days, lastDay, avgMs, unlockedAt };
  }
  const days: LearnDays = {};
  const list = Object.entries(b.days as Record<string, unknown>);
  if (list.length > 3660) return { ok: false, reason: 'days' };
  for (const [date, d] of list) {
    const x = d as Record<string, unknown> | null;
    if (!realDate(date) || !x || !int(x.rounds, 0, 1e6) || !int(x.correct, 0, x.rounds as number) || !int(x.newCountries, 0, POOL.length) || !int(x.activeMs, 0, 1e10))
      return { ok: false, reason: `day ${date}` };
    days[date] = { date, rounds: x.rounds as number, correct: x.correct as number, newCountries: x.newCountries as number, activeMs: x.activeMs as number };
  }
  return { ok: true, value: { state: { records, days }, mergeId: b.mergeId } };
}

// --- small things --------------------------------------------------------------------

/** "1 h 20 min", "14 min", "40 s". */
export function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}

/** The timer: 4:05, then 1:02:03. */
export function formatTimer(ms: number): string {
  const s = Math.floor(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return h ? `${h}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}` : `${Math.floor(s / 60)}:${pad(s % 60)}`;
}
