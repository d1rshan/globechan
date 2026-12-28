/**
 * Name It and Find It: name or find every country in a region (or the world) against the clock.
 *
 * Shared by the browser and the API worker: the worker recomputes the score from the
 * timestamped answers with these same functions, so the client can't just send a number.
 * Nothing here touches the DOM.
 */
import { ALIAS_INDEX, POOL, answerKey, checkAnswer, type CountryMeta } from './countries';

export type RegionQuizId = 'world' | 'africa' | 'asia' | 'europe' | 'north-america' | 'south-america' | 'oceania';
export type QuizMode = 'name' | 'find' | 'flag';
export type QuizId = RegionQuizId | `find-${RegionQuizId}` | `flag-${RegionQuizId}`;
export type RegionId = Exclude<RegionQuizId, 'world'>;

interface RegionQuiz {
  id: RegionQuizId;
  name: string;
  /** Time limit in seconds. Part of what makes leaderboard scores comparable: never change it. */
  limitS: number;
  countries: CountryMeta[];
  /** Where the camera looks while this quiz is played (altitude in globe radii). NaN = whole-globe overview. */
  view: { lat: number; lng: number; altitude: number };
}

/**
 * The region a country counts for. Natural Earth's continents, with two fixes so the
 * quizzes match what players expect: the "Seven seas" island nations go to the continent
 * of their subregion (Seychelles, Mauritius → Africa; Maldives → Asia), and Cyprus is in
 * Europe, as in most quizzes.
 */
export function regionOf(c: CountryMeta): RegionId {
  if (c.id === 'CYP') return 'europe';
  const continent = c.continent.startsWith('Seven seas')
    ? c.subregion.endsWith('Africa')
      ? 'Africa'
      : 'Asia'
    : c.continent;
  const map: Record<string, RegionId> = {
    Africa: 'africa',
    Asia: 'asia',
    Europe: 'europe',
    'North America': 'north-america',
    'South America': 'south-america',
    Oceania: 'oceania',
  };
  const r = map[continent];
  if (!r) throw new Error(`No region for ${c.id} (${c.continent})`);
  return r;
}

const byName = (a: CountryMeta, b: CountryMeta) => a.name.localeCompare(b.name);
const inRegion = (r: RegionId) => POOL.filter((c) => regionOf(c) === r).sort(byName);

const regions: RegionQuiz[] = [
  { id: 'world', name: 'World', limitS: 15 * 60, countries: [...POOL].sort(byName), view: { lat: 20, lng: 10, altitude: NaN } },
  { id: 'europe', name: 'Europe', limitS: 6 * 60, countries: inRegion('europe'), view: { lat: 53, lng: 18, altitude: 1.15 } },
  { id: 'asia', name: 'Asia', limitS: 6 * 60, countries: inRegion('asia'), view: { lat: 30, lng: 85, altitude: 1.75 } },
  { id: 'africa', name: 'Africa', limitS: 7 * 60, countries: inRegion('africa'), view: { lat: 2, lng: 18, altitude: 1.6 } },
  { id: 'north-america', name: 'North America', limitS: 3 * 60, countries: inRegion('north-america'), view: { lat: 30, lng: -88, altitude: 1.6 } },
  { id: 'south-america', name: 'South America', limitS: 90, countries: inRegion('south-america'), view: { lat: -20, lng: -62, altitude: 1.4 } },
  { id: 'oceania', name: 'Oceania', limitS: 2 * 60, countries: inRegion('oceania'), view: { lat: -15, lng: 162, altitude: 1.7 } },
];

// Original ids remain the Name It boards, preserving past scores and links.
export const QUIZZES = regions.map((q) => ({ ...q, mode: 'name' as const, region: q.id }));
export const FIND_QUIZZES = regions.map((q) => ({ ...q, mode: 'find' as const, region: q.id, id: `find-${q.id}` as const }));
export const FLAG_QUIZZES = regions.map((q) => ({
  ...q, mode: 'flag' as const, region: q.id, id: `flag-${q.id}` as const,
  view: { ...q.view, altitude: NaN },
}));
export const QUIZZES_BY_MODE = { name: QUIZZES, find: FIND_QUIZZES, flag: FLAG_QUIZZES };
export type Quiz = (typeof QUIZZES_BY_MODE)[QuizMode][number];
export const ALL_QUIZZES: Quiz[] = [...QUIZZES, ...FIND_QUIZZES, ...FLAG_QUIZZES];
export const QUIZ_BY_ID = new Map(ALL_QUIZZES.map((q) => [q.id, q]));

export function getQuiz(id: string): Quiz | null {
  return QUIZ_BY_ID.get(id as QuizId) ?? null;
}

// --- Find It -------------------------------------------------------------------------

/** Shuffled once per run. Skips go to the back so the player can still clear the quiz. */
export class FindQueue {
  private readonly remaining: CountryMeta[];
  private readonly found = new Set<string>();
  private readonly misses = new Map<string, number>();
  mistakes = 0;

  get targetMistakes(): number {
    return this.target ? this.misses.get(this.target.id) ?? 0 : 0;
  }

  constructor(quiz: Quiz, random = Math.random) {
    const a = [...quiz.countries];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    this.remaining = a;
  }

  get target(): CountryMeta | undefined {
    return this.remaining[0];
  }

  get canSkip(): boolean {
    return this.remaining.length > 1;
  }

  skip(): void {
    if (this.canSkip) this.remaining.push(this.remaining.shift()!);
  }

  pick(id: string | null): CountryMeta | undefined {
    if (!id || !this.target || this.found.has(id)) return;
    if (id === this.target.id) {
      this.found.add(id);
      return this.remaining.shift();
    }
    this.misses.set(this.target.id, this.targetMistakes + 1);
    this.mistakes++;
  }
}

// --- scoring -------------------------------------------------------------------------
//
// Each answer earns its remaining base and a pace bonus. Find It mistakes reduce
// only the current target’s base. Clearing the quiz adds a time-dependent bonus.

export const POINTS_PER_COUNTRY = 100;
/** Pace bonus for an answer given instantly after the previous one. */
export const PACE_MAX = 50;
/** The pace bonus falls to ~37% after this many seconds without an answer. */
export const PACE_TAU_S = 8;
/** Clear bonus per country: half of it for clearing at all, the other half scaled by time left. */
export const CLEAR_PER_COUNTRY = 50;

export const MISS_COST = 20;

export function findPenalty(mistakes: number): number {
  return Math.min(POINTS_PER_COUNTRY, mistakes * MISS_COST);
}

export interface RunAnswer {
  /** Wrong country taps for this target, including before skips. */
  mistakes?: number;
  /** Country id. */
  id: string;
  /** Milliseconds since the run started. */
  t: number;
}

export interface RunScore {
  found: number;
  total: number;
  base: number;
  penalty: number;
  pace: number;
  clear: number;
  score: number;
}

export function paceBonus(gapMs: number): number {
  return Math.round(PACE_MAX * Math.exp(-Math.max(0, gapMs) / 1000 / PACE_TAU_S));
}

/** Points for one answer, given the time of the answer before it (0 for the first). */
export function answerPoints(t: number, prevT: number, mistakes = 0): number {
  return POINTS_PER_COUNTRY - findPenalty(mistakes) + paceBonus(t - prevT);
}

export function clearBonus(total: number, lastT: number, limitS: number): number {
  const left = Math.max(0, Math.min(1, 1 - lastT / (limitS * 1000)));
  return Math.round(total * CLEAR_PER_COUNTRY * (0.5 + 0.5 * left));
}

/** Answers must already be validated (unique, in order, all in the quiz). */
export function scoreRun(quiz: Quiz, answers: RunAnswer[]): RunScore {
  let pace = 0;
  let penalty = 0;
  let prev = 0;
  for (const a of answers) {
    if (quiz.mode !== 'name') penalty += findPenalty(a.mistakes ?? 0);
    pace += paceBonus(a.t - prev);
    prev = a.t;
  }
  const total = quiz.countries.length;
  const found = answers.length;
  const base = found * POINTS_PER_COUNTRY;
  const clear = found === total ? clearBonus(total, prev, quiz.limitS) : 0;
  return { found, total, base, penalty, pace, clear, score: base - penalty + pace + clear };
}

// --- validation (used by the API) ------------------------------------------------------

/** Nobody answers a prompt faster than this. */
export const MIN_GAP_MS = 200;
/** Typing speed no human reaches (about 260 words a minute), applied to the shortest accepted name. */
export const MIN_MS_PER_CHAR = 45;

/**
 * The least time a human needs to type this country's shortest accepted name after the
 * previous answer. Stops a script from posting every country a fraction of a second apart.
 */
export function minGapMs(id: string, mode: QuizMode = 'name'): number {
  if (mode === 'find') return MIN_GAP_MS;
  const keys = KEYS_BY_ID.get(id) ?? [];
  const shortest = keys.length ? Math.min(...keys.map((k) => k.length)) : 0;
  return Math.max(MIN_GAP_MS, shortest * MIN_MS_PER_CHAR);
}
/** Slack for the client's clock vs the server's when a run ends. */
export const CLOCK_SLACK_MS = 2500;

export type RunCheck = { ok: true; answers: RunAnswer[]; durationMs: number; score: RunScore } | { ok: false; reason: string };

/**
 * Checks a finished run as sent by the client. The client can't be fully trusted, so this
 * only accepts what a human could have answered: known countries of this quiz, each once,
 * in time order, not inhumanly fast, within the time limit, and no longer than the run
 * has really been going on the server.
 */
export function checkRun(quiz: Quiz, raw: unknown, durationRaw: unknown, serverElapsedMs: number): RunCheck {
  if (!Array.isArray(raw)) return { ok: false, reason: 'answers must be a list' };
  if (raw.length > quiz.countries.length) return { ok: false, reason: 'too many answers' };
  const ids = new Set(quiz.countries.map((c) => c.id));
  const seen = new Set<string>();
  const limitMs = quiz.limitS * 1000;
  const answers: RunAnswer[] = [];
  let prev = 0;
  for (const a of raw) {
    const id = (a as RunAnswer)?.id;
    const t = (a as RunAnswer)?.t;
    if (typeof id !== 'string' || !ids.has(id)) return { ok: false, reason: 'unknown country' };
    if (seen.has(id)) return { ok: false, reason: 'duplicate answer' };
    if (typeof t !== 'number' || !Number.isFinite(t) || t < 0) return { ok: false, reason: 'bad time' };
    if (t - prev < minGapMs(id, quiz.mode)) return { ok: false, reason: 'too fast' };
    if (t > limitMs + CLOCK_SLACK_MS) return { ok: false, reason: 'after the time limit' };
    seen.add(id);
    const mistakes = (a as RunAnswer).mistakes;
    if (mistakes !== undefined && (quiz.mode === 'name' || !Number.isSafeInteger(mistakes) || mistakes < 0)) {
      return { ok: false, reason: 'bad mistake count' };
    }
    answers.push(mistakes ? { id, t: Math.round(t), mistakes } : { id, t: Math.round(t) });
    prev = t;
  }
  const d = typeof durationRaw === 'number' && Number.isFinite(durationRaw) ? durationRaw : prev;
  const durationMs = Math.round(Math.min(limitMs, Math.max(prev, d)));
  if (durationMs > serverElapsedMs + CLOCK_SLACK_MS) return { ok: false, reason: 'run is longer than it has been running' };
  return { ok: true, answers, durationMs, score: scoreRun(quiz, answers) };
}

export function formatClock(ms: number, tenths = false): string {
  // Floor to the shown precision first, so 59.96 s never reads as "0:60.0".
  const s = tenths ? Math.floor(Math.max(0, ms) / 100) / 10 : Math.floor(Math.max(0, ms) / 1000);
  const m = Math.floor(s / 60);
  const sec = tenths ? (s % 60).toFixed(1).padStart(4, '0') : String(Math.floor(s % 60)).padStart(2, '0');
  return `${m}:${sec}`;
}

// --- auto-enter ----------------------------------------------------------------------

export type TypedMatch =
  | { kind: 'none' }
  /** A real place that is never an answer (Greenland...). */
  | { kind: 'other'; country: CountryMeta }
  /** A country of this quiz not named yet. */
  | { kind: 'hit'; country: CountryMeta; wait: boolean }
  /** Already named in this run. */
  | { kind: 'already'; country: CountryMeta; wait: boolean }
  /** A real answer, but not part of this quiz (Japan in Europe). */
  | { kind: 'outside'; country: CountryMeta; wait: boolean };

/** Every accepted answer key, by country id. */
export const KEYS_BY_ID = new Map<string, string[]>();
for (const [k, c] of ALIAS_INDEX) KEYS_BY_ID.set(c.id, [...(KEYS_BY_ID.get(c.id) ?? []), k]);

/**
 * What the text in the box means right now. There is no Enter key in Name It: a name is
 * accepted the moment it matches. The catch is names that start another country's name
 * ("niger" / "nigeria", "uk" / "ukraine", "guinea" / "guinea-bissau", "dominica" /
 * "dominican republic"): then `wait` is true, and the game gives the player a moment to
 * keep typing before it accepts the shorter one. Only countries still to be named count,
 * so once Nigeria is done, "niger" goes in instantly.
 */
export function matchTyped(typed: string, quizIds: Set<string>, named: Set<string>): TypedMatch {
  const k = answerKey(typed);
  if (!k) return { kind: 'none' };
  const r = checkAnswer(typed);
  if (r.kind === 'none') return { kind: 'none' };
  if (r.kind === 'other') return { kind: 'other', country: r.country };
  const c = r.country;
  let wait = false;
  for (const id of quizIds) {
    if (id === c.id || named.has(id)) continue;
    if (KEYS_BY_ID.get(id)?.some((x) => x.length > k.length && x.startsWith(k))) {
      wait = true;
      break;
    }
  }
  if (!quizIds.has(c.id)) return { kind: 'outside', country: c, wait };
  if (named.has(c.id)) return { kind: 'already', country: c, wait };
  return { kind: 'hit', country: c, wait };
}

/**
 * After a name is accepted, a fast typist often keeps typing a longer form of it ("united
 * states" → "… of america"). True while the new text still continues that country's name,
 * so the game can quietly swallow it instead of leaving junk in the box.
 */
export function continuesName(acceptedTyped: string, next: string, countryId: string): boolean {
  if (!next.trim()) return true;
  const k = answerKey(acceptedTyped + next);
  return KEYS_BY_ID.get(countryId)?.some((x) => x.startsWith(k) && x.length >= k.length) ?? false;
}

/** True if the text is the start of any accepted country name. */
export function startsAnyName(text: string): boolean {
  const k = answerKey(text);
  if (!k) return false;
  for (const key of ALIAS_INDEX.keys()) if (key.startsWith(k)) return true;
  return false;
}
