import { describe, expect, it } from 'vitest';
import HINTS from '../src/data/hints.json';
import { ALIAS_INDEX, POOL, normalizeName } from '../src/lib/countries';
import { RESUME_MS, guestMergeDone, nextGuestMerge, resumable, storeProgress, withProgress, type LearnAccount, type LearnSave } from '../src/lib/learn-storage';
import {
  answerEvents,
  applyAnswer,
  applyAnswers,
  checkAnswers,
  checkGuestState,
  confidence,
  emptyState,
  form,
  formatDuration,
  formatTimer,
  introOrder,
  learnSkill,
  learnTiles,
  level,
  memory,
  mergeRecord,
  mergeState,
  passportEntries,
  passportEntry,
  passportGrid,
  pickNext,
  recordKey,
  regionPool,
  regionProgress,
  speed,
  stability,
  type LearnAnswer,
  type LearnRecord,
  type LearnState,
  type Turn,
} from '../src/lib/learn';

const DAY = 86_400_000;
const T0 = Date.parse('2027-01-10T10:00:00Z');
const dayOf = (t: number) => new Date(t).toISOString().slice(0, 10);
const ans = (id: string, skill: 'name' | 'find', ok: boolean, at: number, ms = 4000): LearnAnswer => ({ id, skill, ok, ms, at, day: dayOf(at), activeMs: 5000 });

/** Plays answers for one pair, `at` spaced as given (ms after T0). */
function play(results: [boolean, number][], skill: 'name' | 'find' = 'find', id = 'PER', ms = 4000): LearnRecord {
  let r: LearnRecord | undefined;
  for (const [ok, t] of results) r = applyAnswer(r, ans(id, skill, ok, T0 + t, ms));
  return r!;
}

describe('learn maths', () => {
  it('updates a record after each answer', () => {
    const r = play([
      [true, 0],
      [false, 60_000],
      [true, 120_000],
    ]);
    expect(r).toMatchObject({ attempts: 3, correct: 2, streak: 1, recent: 0b101, seenAt: T0, lastAt: T0 + 120_000 });
    // Right on day one (1), the miss halves it (0), right again the same day doesn't count again.
    expect(r.days).toBe(0);
    expect(r.lastDay).toBe(dayOf(T0));
  });

  it('counts a right answer once per day, and keeps only the last 8 results', () => {
    const r = play(Array.from({ length: 10 }, (_, i) => [true, i * DAY] as [boolean, number]));
    expect(r.days).toBe(10);
    expect(r.recent).toBe(0xff);
    expect(r.streak).toBe(10);
  });

  it('weights recent form, newer answers more', () => {
    expect(form(play([[true, 0]]))).toBe(1);
    const missLast = play([
      [true, 0],
      [false, 1000],
    ]);
    const missFirst = play([
      [false, 0],
      [true, 1000],
    ]);
    expect(form(missLast)).toBeCloseTo(0.8 / 1.8);
    expect(form(missFirst)).toBeCloseTo(1 / 1.8);
  });

  it('scores speed from 3 s (full) to 15 s (none)', () => {
    expect(speed(play([[true, 0]], 'find', 'PER', 2000))).toBe(1);
    expect(speed(play([[true, 0]], 'find', 'PER', 9000))).toBeCloseTo(0.5);
    expect(speed(play([[true, 0]], 'find', 'PER', 60_000))).toBe(0);
  });

  it('forgets: memory halves every stability days', () => {
    const r = play([
      [true, 0],
      [true, DAY],
      [true, 2 * DAY],
      [true, 3 * DAY],
    ]);
    expect(stability(r)).toBe(8);
    expect(memory(r, r.lastAt)).toBe(1);
    expect(memory(r, r.lastAt + 8 * DAY)).toBeCloseTo(0.5);
    const missed = play([
      [true, 0],
      [false, DAY],
    ]);
    expect(stability(missed)).toBe(0.5);
  });

  it('works through the Peru example from the spec', () => {
    // Right on 4 days, 6 of the last 7 right, ~4 s each, last seen 3 days ago.
    const r = play([
      [true, 0],
      [true, DAY],
      [false, DAY + 1000],
      [true, 2 * DAY],
      [true, 3 * DAY],
      [true, 4 * DAY],
      [true, 5 * DAY],
    ]);
    // 6 right of 7, the miss third oldest.
    expect(form(r)).toBeGreaterThan(0.85);
    expect(level(r, r.lastAt)).toBe('mastered');
    expect(level(r, r.lastAt + 10 * DAY)).not.toBe('mastered');
  });

  it('gates Known and Mastered on days, so cramming tops out at Shaky', () => {
    const cram = play(Array.from({ length: 8 }, (_, i) => [true, i * 60_000] as [boolean, number]), 'find', 'PER', 2000);
    expect(confidence(cram, cram.lastAt)).toBe(1);
    expect(level(cram, cram.lastAt)).toBe('shaky');
    expect(level(undefined, T0)).toBe('new');
    expect(level(play([[false, 0]]), T0)).toBe('learning');
  });

  it('unlocks for good once Shaky', () => {
    const r = play([[true, 0]]);
    expect(r.unlockedAt).toBe(T0);
    const later = applyAnswer(r, ans('PER', 'find', false, T0 + DAY));
    expect(later.unlockedAt).toBe(T0);
    expect(play([[false, 0]]).unlockedAt).toBeNull();
  });
});

describe('applying answers', () => {
  it('updates records and day rows, and skips answers it has already applied', () => {
    const s = emptyState();
    const list = [ans('PER', 'find', true, T0), ans('PER', 'name', false, T0 + 1000), ans('CHL', 'find', true, T0 + 2000)];
    const applied = applyAnswers(s, list);
    expect(applied.map((a) => a.isNew)).toEqual([true, false, true]);
    expect(s.days[dayOf(T0)]).toEqual({ date: dayOf(T0), rounds: 3, correct: 2, newCountries: 2, activeMs: 15000 });
    // Sent again (a retried sync): nothing changes.
    const before = JSON.stringify(s);
    expect(applyAnswers(s, list)).toEqual([]);
    expect(JSON.stringify(s)).toBe(before);
  });

  it('applies in time order and caps active time', () => {
    const s = emptyState();
    applyAnswers(s, [{ ...ans('PER', 'find', true, T0 + 1000), activeMs: 1e9 }, ans('PER', 'find', false, T0)]);
    expect(s.records['PER:find'].recent).toBe(0b01);
    expect(s.days[dayOf(T0)].activeMs).toBe(5000 + 5 * 60_000);
  });
});

describe('picking the next round', () => {
  const europe = regionPool('europe');
  const rng = () => 0.5;

  it('starts with the easiest country of the region, as new', () => {
    const p = pickNext(europe, ['name', 'find'], {}, [], T0, rng)!;
    expect(p.isNew).toBe(true);
    expect(p.country.id).toBe(introOrder(europe)[0].id);
    expect(p.country.tier).toBe(1);
  });

  it('never asks the same country twice in a row, nor a pair from the last 3 rounds', () => {
    const s: LearnState = emptyState();
    const history: Turn[] = [];
    for (let i = 0; i < 60; i++) {
      const p = pickNext(europe, ['name', 'find'], s.records, history, T0 + i * 10_000, Math.random)!;
      const last = history[history.length - 1];
      expect(p.country.id).not.toBe(last?.id);
      const recent = history.slice(-3).map((t) => recordKey(t.id, t.skill));
      if (!p.isNew) expect(recent).not.toContain(recordKey(p.country.id, p.skill));
      const ok = Math.random() < 0.7;
      applyAnswers(s, [ans(p.country.id, p.skill, ok, T0 + i * 10_000)]);
      history.push({ id: p.country.id, skill: p.skill, ok });
    }
  });

  it('only asks the chosen skill, and stays in the region', () => {
    const s = emptyState();
    const history: Turn[] = [];
    for (let i = 0; i < 30; i++) {
      const p = pickNext(europe, ['find'], s.records, history, T0 + i * 1000)!;
      expect(p.skill).toBe('find');
      expect(europe.some((c) => c.id === p.country.id)).toBe(true);
      applyAnswers(s, [ans(p.country.id, 'find', true, T0 + i * 1000)]);
      history.push({ id: p.country.id, skill: 'find', ok: true });
    }
  });

  it('holds new countries back while struggling', () => {
    const s = emptyState();
    const ids = introOrder(europe).slice(0, 5).map((c) => c.id);
    ids.forEach((id, i) => applyAnswers(s, [ans(id, 'find', false, T0 + i)]));
    const history: Turn[] = ids.map((id) => ({ id, skill: 'find', ok: false }));
    const p = pickNext(europe, ['find'], s.records, history, T0 + 10_000, rng)!;
    expect(p.isNew).toBe(false);
  });

  it('brings in a new country when doing well with few unsettled', () => {
    const s = emptyState();
    const ids = introOrder(europe).slice(0, 5).map((c) => c.id);
    // Right twice each: settled.
    ids.forEach((id, i) => applyAnswers(s, [ans(id, 'find', true, T0 + i), ans(id, 'find', true, T0 + 100 + i)]));
    const history: Turn[] = ids.map((id) => ({ id, skill: 'find', ok: true }));
    const p = pickNext(europe, ['find'], s.records, history, T0 + 10_000, rng)!;
    expect(p.isNew).toBe(true);
    expect(p.country.id).toBe(introOrder(europe)[5].id);
  });

  it('brings a country met once back before moving on, even on a roll', () => {
    const s = emptyState();
    const history: Turn[] = [];
    const seen: string[] = [];
    for (let i = 0; i < 30; i++) {
      const p = pickNext(europe, ['name'], s.records, history, T0 + i * 1000, rng)!;
      seen.push(p.country.id);
      applyAnswers(s, [ans(p.country.id, 'name', true, T0 + i * 1000)]);
      history.push({ id: p.country.id, skill: 'name', ok: true });
    }
    // Every country but the last few has been asked at least twice.
    const counts = new Map<string, number>();
    seen.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1));
    expect(counts.size).toBeLessThan(20);
    expect([...counts.values()].filter((n) => n === 1).length).toBeLessThanOrEqual(5);
  });

  it('asks the weakest pair', () => {
    const s = emptyState();
    const [a, b, c, d] = introOrder(europe).map((x) => x.id);
    applyAnswers(s, [ans(a, 'find', true, T0), ans(b, 'find', false, T0 + 1), ans(c, 'find', true, T0 + 2), ans(d, 'find', true, T0 + 3)]);
    // Struggling (so no new country), last round was d.
    const history: Turn[] = [
      { id: a, skill: 'find', ok: false },
      { id: c, skill: 'find', ok: false },
      { id: d, skill: 'find', ok: false },
    ];
    expect(pickNext(europe, ['find'], s.records, history, T0 + 10, rng)!.country.id).toBe(b);
  });
});

describe('passport', () => {
  it('moves from met to unlocked, stamped and gold', () => {
    const s = emptyState();
    expect(passportEntry(s.records, 'PER', T0).stamp).toBe('none');
    applyAnswers(s, [ans('PER', 'name', false, T0)]);
    expect(passportEntry(s.records, 'PER', T0).stamp).toBe('met');
    applyAnswers(s, [ans('PER', 'find', true, T0 + 1000)]);
    expect(passportEntry(s.records, 'PER', T0 + 1000).stamp).toBe('unlocked');
    for (let d = 1; d <= 5; d++) applyAnswers(s, [ans('PER', 'name', true, T0 + d * DAY, 2000), ans('PER', 'find', true, T0 + d * DAY + 1000, 2000)]);
    expect(passportEntry(s.records, 'PER', T0 + 5 * DAY + 1000).stamp).toBe('gold');
    expect(passportEntry(s.records, 'PER', T0 + 60 * DAY).stamp).toBe('unlocked');
  });

  it('sorts strongest first, then unmet countries in intro order', () => {
    const s = emptyState();
    applyAnswers(s, [ans('PER', 'find', false, T0), ans('CHL', 'find', true, T0 + 1)]);
    const grid = passportGrid(passportEntries(s.records, T0 + 2), 'south-america');
    expect(grid.length).toBe(12);
    expect(grid.slice(0, 2).map((e) => [e.id, e.stamp])).toEqual([
      ['CHL', 'unlocked'],
      ['PER', 'met'],
    ]);
    expect(grid[2].stamp).toBe('none');
    expect(regionProgress(passportEntries(s.records, T0), 'south-america')).toEqual({ unlocked: 1, total: 12 });
  });

  it('tells what an answer changed', () => {
    const s = emptyState();
    const before = passportEntry(s.records, 'PER', T0);
    applyAnswers(s, [ans('PER', 'find', true, T0)]);
    const after = passportEntry(s.records, 'PER', T0);
    expect(answerEvents(before, after, 'find')).toEqual([
      { kind: 'level', id: 'PER', skill: 'find', from: 'new', to: 'shaky' },
      { kind: 'unlock', id: 'PER' },
    ]);
  });

  it('works out the tiles and the skill line', () => {
    const s = emptyState();
    applyAnswers(s, [ans('PER', 'find', true, T0, 2000), ans('PER', 'name', false, T0 + 1, 6000), ans('CHL', 'name', true, T0 + DAY, 4000)]);
    const t = learnTiles(passportEntries(s.records, T0 + DAY), Object.values(s.days), dayOf(T0 + DAY));
    expect(t).toEqual({ unlocked: 2, stamped: 0, gold: 0, streak: 2, bestStreak: 2, activeMs: 15000 });
    expect(learnTiles([], Object.values(s.days), dayOf(T0 + 3 * DAY)).streak).toBe(0);
    const sk = learnSkill(s.records);
    expect(sk.find).toEqual({ accuracy: 1, avgMs: 2000 });
    expect(sk.name).toEqual({ accuracy: 0.5, avgMs: 5000 });
  });
});

describe('merging a guest into an account', () => {
  it('adds up counts and keeps the newer form', () => {
    const a = play([[true, 0]]);
    const b = play([
      [false, DAY],
      [false, DAY + 1],
    ]);
    const m = mergeRecord(a, b);
    expect(m).toMatchObject({ seenAt: T0, lastAt: b.lastAt, attempts: 3, correct: 1, streak: 0, recent: 0b100, unlockedAt: T0 });
    const into = emptyState();
    applyAnswers(into, [ans('PER', 'find', true, T0)]);
    const guest = emptyState();
    applyAnswers(guest, [ans('PER', 'find', true, T0 + 5), ans('CHL', 'name', true, T0 + 6)]);
    mergeState(into, guest);
    expect(into.records['PER:find'].attempts).toBe(2);
    expect(into.records['CHL:name']).toBeTruthy();
    expect(into.days[dayOf(T0)].rounds).toBe(3);
  });
});

describe('merging histories', () => {
  it('joins recent results and streaks as if played in order', () => {
    // Eight right on the account, then one right as a guest: nine in a row, not a miss-filled history.
    const acct = play(Array.from({ length: 8 }, (_, i) => [true, i] as [boolean, number]));
    const guest = play([[true, 100]]);
    const m = mergeRecord(acct, guest);
    const all = play(Array.from({ length: 9 }, (_, i) => [true, i === 8 ? 100 : i] as [boolean, number]));
    expect(m).toMatchObject({ attempts: 9, correct: 9, streak: 9, recent: 0xff });
    expect(form(m)).toBe(1);
    expect(confidence(m, T0 + 100)).toBeCloseTo(confidence(all, T0 + 100));
    // Mixed: older right, wrong; newer right, right → bits newest first: 1, 1, 0, 1.
    const m2 = mergeRecord(play([[true, 0], [false, 1]]), play([[true, 10], [true, 11]]));
    expect(m2).toMatchObject({ recent: 0b1011, streak: 2 });
  });
});

describe('checking what the browser sends', () => {
  const now = T0;
  it('accepts sane answers and clamps times', () => {
    const r = checkAnswers({ answers: [{ ...ans('PER', 'find', true, now), ms: 99_999, activeMs: 1e9 }] }, now);
    expect(r.ok && r.value[0]).toMatchObject({ ms: 30000, activeMs: 300000 });
  });
  it('rejects bad ones', () => {
    const bad = (a: Partial<LearnAnswer> & Record<string, unknown>) => checkAnswers({ answers: [{ ...ans('PER', 'find', true, now), ...a }] }, now).ok;
    expect(bad({ id: 'GRL' })).toBe(false); // never an answer
    expect(bad({ skill: 'spell' as never })).toBe(false);
    expect(bad({ ok: 1 as never })).toBe(false);
    expect(bad({ at: now + DAY })).toBe(false);
    expect(bad({ at: now - 90 * DAY })).toBe(false);
    expect(bad({ day: '2027-02-30' })).toBe(false);
    expect(bad({ day: '2026-12-01' })).toBe(false);
    expect(bad({ ms: -1 })).toBe(false);
    expect(checkAnswers({ answers: [] }, now).ok).toBe(false);
    expect(checkAnswers(null, now).ok).toBe(false);
  });
  it('checks a guest state', () => {
    const s = emptyState();
    applyAnswers(s, [ans('PER', 'find', true, now - 1000)]);
    const ok = checkGuestState({ ...JSON.parse(JSON.stringify(s)), mergeId: 'merge-0001' }, now);
    expect(ok.ok && ok.value).toEqual({ state: s, mergeId: 'merge-0001' });
    expect(checkGuestState(JSON.parse(JSON.stringify(s)), now).ok).toBe(false);
    expect(checkGuestState({ records: { 'XXX:find': s.records['PER:find'] }, days: {}, mergeId: 'merge-0001' }, now).ok).toBe(false);
    expect(checkGuestState({ records: { 'PER:find': { ...s.records['PER:find'], correct: 5 } }, days: {}, mergeId: 'merge-0001' }, now).ok).toBe(false);
    expect(checkGuestState({ records: {}, days: { nope: {} }, mergeId: 'merge-0001' }, now).ok).toBe(false);
  });
});

describe('hints', () => {
  it('has one for every pool country, short, never naming the country', () => {
    const hints = HINTS as Record<string, string>;
    expect(Object.keys(hints).sort()).toEqual(POOL.map((c) => c.id).sort());
    const naming: string[] = [];
    for (const c of POOL) {
      const h = hints[c.id];
      expect(h.length, c.id).toBeLessThanOrEqual(95);
      const text = ` ${normalizeName(h)} `;
      const names = [...ALIAS_INDEX.entries()].filter(([, place]) => place.id === c.id).map(([n]) => n);
      for (const n of names) if (n.length > 3 && text.includes(` ${n} `)) naming.push(`${c.id}: ${n}`);
    }
    // The hint shows in a Name round: it mustn't give the answer away.
    expect(naming).toEqual([]);
  });
});

describe('formatting', () => {
  it('formats durations and the timer', () => {
    expect(formatDuration(40_000)).toBe('40 s');
    expect(formatDuration(14 * 60_000)).toBe('14 min');
    expect(formatDuration(80 * 60_000)).toBe('1 h 20 min');
    expect(formatTimer(245_000)).toBe('4:05');
    expect(formatTimer(3_723_000)).toBe('1:02:03');
  });
});

describe('resumable', () => {
  const session = (player: string | null, lastAt: number) =>
    ({ player, lastAt, current: null }) as unknown as NonNullable<LearnSave['session']>;
  const save = (s: LearnSave['session']) => ({ session: s }) as LearnSave;

  it('resumes the same player within 30 minutes', () => {
    expect(resumable(save(session('ana', T0)), 'ana', T0 + RESUME_MS - 1)).not.toBeNull();
    expect(resumable(save(session('ana', T0)), 'ana', T0 + RESUME_MS)).toBeNull();
  });

  it("carries a guest's session into an account, never another player's", () => {
    expect(resumable(save(session(null, T0)), 'ana', T0 + 1000)).not.toBeNull();
    expect(resumable(save(session('ana', T0)), 'bo', T0 + 1000)).toBeNull();
    expect(resumable(save(session('ana', T0)), null, T0 + 1000)).toBeNull();
  });
});

describe('guest merges', () => {
  const fresh = (): LearnSave => ({ version: 1, guest: emptyState(), guestMerge: null, account: null, session: null, prefs: { region: 'world', mode: 'mix', hideTimer: false } });
  let n = 0;
  const id = () => `merge-${++n}`;

  it('retries an unanswered merge as sent, and merges later guest play under a new id', () => {
    const d = fresh();
    expect(nextGuestMerge(d, id)).toBeNull();
    applyAnswers(d.guest, [ans('PER', 'find', true, T0)]);
    const first = nextGuestMerge(d, id)!;
    expect(Object.keys(first.state.records)).toEqual(['PER:find']);
    expect(d.guest.records).toEqual({});
    // Its answer never came; the player plays on as a guest.
    applyAnswers(d.guest, [ans('CHL', 'name', true, T0 + 1)]);
    const retry = nextGuestMerge(d, id)!;
    expect(retry).toBe(first);
    expect(Object.keys(retry.state.records)).toEqual(['PER:find']);
    guestMergeDone(d, first.id);
    const second = nextGuestMerge(d, id)!;
    expect(second.id).not.toBe(first.id);
    expect(Object.keys(second.state.records)).toEqual(['CHL:name']);
    guestMergeDone(d, second.id);
    expect(nextGuestMerge(d, id)).toBeNull();
  });

  it('keeps the account’s own pending queue when saving progress', () => {
    const acc: LearnAccount = { player: 'ana', ...emptyState(), pending: [] };
    const inPlay = { ...acc, pending: [ans('PER', 'find', true, T0)] }; // a stale copy, as the game holds it
    acc.pending = [ans('CHL', 'name', true, T0 + 1)]; // a sync swapped the array since
    applyAnswers(inPlay, [ans('BRA', 'find', true, T0 + 2)]);
    const saved = withProgress(acc, inPlay, 'ana');
    expect(saved.pending).toBe(acc.pending);
    expect(saved.records).toBe(inPlay.records);
  });

  it('saves nothing as the guest’s before a load has picked whose progress is in play', () => {
    const d = fresh();
    applyAnswers(d.guest, [ans('PER', 'find', true, T0)]);
    const kept = d.guest;
    // The page is hidden before the account lookup answers: the game only has its placeholder.
    storeProgress(d, undefined, emptyState());
    expect(d.guest).toBe(kept);
    storeProgress(d, null, kept);
    expect(Object.keys(d.guest.records)).toEqual(['PER:find']);
  });
});
