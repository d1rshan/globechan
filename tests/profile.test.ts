import { describe, expect, it } from 'vitest';
import type { ProfileDay } from '../src/lib/api-types';
import { getPuzzle } from '../src/lib/daily';
import {
  chartSlots,
  dailySkill,
  dailyTiles,
  monthYear,
  niceRange,
  puzzleMayBeLive,
  runSeries,
  scoreBucket,
  shortDate,
  streakToday,
} from '../src/lib/profile';
import type { RoundResult } from '../src/lib/scoring';
import { PROFILE_RUNS, profile, profileDay } from '../worker/profile';
import { addRun, addUser, d1, migratedDb } from './helpers/d1';

const at = (date: string, hourUtc: number) => Date.parse(`${date}T00:00:00Z`) + hourUtc * 3_600_000;
const day = (date: string, total: number): ProfileDay => ({ date, number: 1, total });

describe('spoiler window', () => {
  it('keeps a date live until noon UTC the next day (when UTC−12 finishes it)', () => {
    expect(puzzleMayBeLive('2027-01-10', at('2027-01-10', 0))).toBe(true);
    expect(puzzleMayBeLive('2027-01-10', at('2027-01-11', 11.99))).toBe(true);
    expect(puzzleMayBeLive('2027-01-10', at('2027-01-11', 12))).toBe(false);
    expect(puzzleMayBeLive('2027-01-11', at('2027-01-10', 12))).toBe(true); // UTC+14's tomorrow
  });
});

describe('profile streaks', () => {
  it('counts to the last game while it could still be the owner’s today or yesterday', () => {
    // 13:00 UTC on the 10th: every time zone is on the 10th or later, so the 9th is the earliest "yesterday".
    expect(streakToday('2027-01-09', at('2027-01-10', 13))).toBe('2027-01-09');
    expect(streakToday('2027-01-08', at('2027-01-10', 13))).toBe('2027-01-10');
    // 02:00 UTC on the 10th: UTC−12 is still on the 9th, so the 8th can be someone's yesterday.
    expect(streakToday('2027-01-08', at('2027-01-10', 2))).toBe('2027-01-08');
    expect(streakToday('2027-01-11', at('2027-01-10', 13))).toBe('2027-01-11');
    expect(streakToday(null, at('2027-01-10', 13))).toBe('2027-01-10');
  });

  it('works out the tiles', () => {
    const days = [day('2027-01-01', 3000), day('2027-01-02', 5000), day('2027-01-03', 7000), day('2027-01-08', 4000), day('2027-01-09', 6000)];
    expect(dailyTiles(days, at('2027-01-10', 13))).toEqual({ played: 5, currentStreak: 2, maxStreak: 3, best: 7000, average: 5000 });
    expect(dailyTiles(days, at('2027-01-12', 13)).currentStreak).toBe(0);
    expect(dailyTiles([], at('2027-01-12', 13))).toEqual({ played: 0, currentStreak: 0, maxStreak: 0, best: 0, average: 0 });
  });
});

describe('skill line', () => {
  it('reads first tries, the typical miss and seconds per round', () => {
    const r = (mode: 'name' | 'find', x: number, seconds: number) =>
      (mode === 'name' ? { mode, attempt: x, seconds } : { mode, distanceKm: x, seconds }) as RoundResult;
    expect(dailySkill([r('name', 1, 4), r('name', 2, 6), r('name', 0, 10), r('name', 1, 4), r('find', 0, 8), r('find', 300, 8), r('find', 900, 2)])).toEqual({
      firstTryRate: 0.5,
      medianKm: 300,
      avgSeconds: 6,
    });
    expect(dailySkill([r('find', 100, 1), r('find', 200, 1)]).medianKm).toBe(150);
    expect(dailySkill([])).toEqual({ firstTryRate: null, medianKm: null, avgSeconds: null });
  });
});

describe('chart data', () => {
  it('buckets scores like the share squares', () => {
    expect(scoreBucket(7500)).toBe('g');
    expect(scoreBucket(4875)).toBe('g');
    expect(scoreBucket(4874)).toBe('y');
    expect(scoreBucket(3000)).toBe('y');
    expect(scoreBucket(2999)).toBe('r');
  });

  it('has a slot per day with gaps, and a trailing 7-day average', () => {
    const days = [day('2027-01-01', 1000), day('2027-01-05', 3000), day('2027-01-10', 5000)];
    const s = chartSlots(days, 30, '2027-01-10');
    expect(s).toHaveLength(30);
    expect(s.at(-1)).toEqual({ date: '2027-01-10', total: 5000, avg: 4000 }); // the 5th and 10th
    expect(s.find((x) => x.date === '2027-01-07')).toEqual({ date: '2027-01-07', total: null, avg: 2000 });
    expect(s.find((x) => x.date === '2026-12-30')?.avg).toBeNull();
    expect(chartSlots(days, 90, '2027-01-10')).toHaveLength(90);
  });

  it('looks back past the window for the average, and ends on a later game', () => {
    const s = chartSlots([day('2027-01-01', 6000), day('2027-02-05', 2000)], 30, '2027-02-04');
    expect(s.at(-1)?.date).toBe('2027-02-05');
    const early = chartSlots([day('2027-01-01', 6000)], 30, '2027-01-31');
    expect(early[0]).toMatchObject({ date: '2027-01-02', total: null, avg: 6000 });
  });

  it('"All" starts at the first game, showing at least 30 days', () => {
    expect(chartSlots([day('2026-12-20', 1)], 'all', '2027-01-10')[0].date).toBe('2026-12-12');
    const long = chartSlots([day('2026-10-01', 1)], 'all', '2027-01-10');
    expect(long[0].date).toBe('2026-10-01');
    expect(long.at(-1)?.date).toBe('2027-01-10');
  });

  it('marks personal bests along the runs', () => {
    const run = (at: number, score: number) => ({ at, score, found: 1, total: 1, durationMs: 1 });
    expect(runSeries([run(3, 500), run(1, 300), run(2, 200), run(4, 900)]).map((p) => [p.score, p.pb, p.isPb])).toEqual([
      [300, 300, true],
      [200, 300, false],
      [500, 500, true],
      [900, 900, true],
    ]);
    // An older, omitted run scored 600: the line starts there and 500 is no PB.
    expect(runSeries([run(1, 500), run(2, 700)], 600).map((p) => [p.score, p.pb, p.isPb])).toEqual([
      [500, 600, false],
      [700, 700, true],
    ]);
  });

  it('fits the y-axis to the scores, on round numbers', () => {
    const r = niceRange([4200, 5100, 4800]);
    expect(r.min).toBeLessThanOrEqual(4200 - 100);
    expect(r.max).toBeGreaterThanOrEqual(5100 + 100);
    expect(r.min).toBeGreaterThan(0);
    expect(r.ticks[0]).toBe(r.min);
    expect(r.ticks.at(-1)).toBe(r.max);
    expect(r.ticks.length).toBeGreaterThanOrEqual(2);
    expect(r.ticks.length).toBeLessThanOrEqual(5);
    expect(niceRange([300, 20000]).min).toBe(0);
    const one = niceRange([1000]);
    expect(one.min).toBeLessThan(1000);
    expect(one.max).toBeGreaterThan(1000);
  });

  it('formats dates', () => {
    expect(monthYear(Date.UTC(2026, 11, 16))).toBe('Dec 2026');
    expect(shortDate('2027-01-09', 2027)).toBe('Jan 9');
    expect(shortDate('2026-12-31', 2027)).toBe('Dec 31, 2026');
  });
});

describe('profile api', () => {
  const rounds = (date: string): RoundResult[] =>
    getPuzzle(date).rounds.map((r) =>
      r.mode === 'name'
        ? { mode: 'name', countryId: r.country.id, attempt: 1, seconds: 4, points: 1300, base: 1000, speedBonus: 300 }
        : { mode: 'find', countryId: r.country.id, guessId: 'FRA', distanceKm: 120, seconds: 6, points: 900, base: 900, speedBonus: 0 }
    );
  const setup = () => {
    const raw = migratedDb();
    const db = d1(raw);
    const ana = addUser(raw, 'ana');
    const bo = addUser(raw, 'bo');
    const save = (user: string, date: string) =>
      raw
        .prepare('INSERT INTO daily (user_id, date, number, total, rounds, finished_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(user, date, getPuzzle(date).number, 5700, JSON.stringify(rounds(date)), 1);
    return { raw, db, ana, bo, save };
  };

  it('sums up a player for everyone', async () => {
    const { raw, db, ana, bo, save } = setup();
    save(ana, '2027-01-09');
    save(ana, '2027-01-10');
    addRun(raw, ana, 'europe', 1000, 90_000, 10);
    addRun(raw, ana, 'europe', 3000, 120_000, 20);
    addRun(raw, ana, 'asia', 500, 60_000, 30);
    addRun(raw, bo, 'europe', 5000, 60_000, 40);

    addRun(raw, ana, 'find-europe', 6000, 90_000, 50);
    const p = await profile(db, 'ANA', null);
    expect(p.quizzes.find((b) => b.quiz === 'find-europe')).toMatchObject({ rank: 1, players: 1, runCount: 1, best: { score: 6000 } });
    expect(p).toMatchObject({ username: 'ana', since: Date.parse('2026-12-16T10:00:00.000Z'), relation: null });
    expect(p.daily.days).toEqual([
      { date: '2027-01-09', number: 26, total: 5700 },
      { date: '2027-01-10', number: 27, total: 5700 },
    ]);
    expect(p.daily.skill).toEqual({ firstTryRate: 1, medianKm: 120, avgSeconds: 4.8 });
    const europe = p.quizzes.find((b) => b.quiz === 'europe')!;
    expect(europe).toMatchObject({ rank: 2, players: 2, runCount: 2, best: { score: 3000, at: 20 } });
    expect(europe.runs.map((r) => r.score)).toEqual([1000, 3000]);
    expect(europe.pbBefore).toBeNull();
    expect(p.quizzes.find((b) => b.quiz === 'asia')).toMatchObject({ rank: 1, players: 1 });

    expect((await profile(db, 'ana', ana)).relation).toBe('self');
    expect((await profile(db, 'ana', bo)).relation).toBe('none');
    await expect(profile(db, 'nobody', null)).rejects.toThrow(/No player/);
  });

  it('sends the best of the runs it leaves out', async () => {
    const { raw, db, ana } = setup();
    addRun(raw, ana, 'europe', 4000, 90_000, 1);
    addRun(raw, ana, 'europe', 4500, 90_000, 2);
    for (let i = 0; i < PROFILE_RUNS; i++) addRun(raw, ana, 'europe', 1000, 90_000, 10 + i);
    const europe = (await profile(db, 'ana', null)).quizzes[0];
    expect(europe).toMatchObject({ runCount: PROFILE_RUNS + 2, pbBefore: 4500, best: { score: 4500 } });
    expect(europe.runs).toHaveLength(PROFILE_RUNS);
  });

  it('hides a live day’s countries unless you played it too', async () => {
    const { db, ana, bo, save } = setup();
    save(ana, '2027-01-10');
    const live = at('2027-01-11', 6);
    const hidden = await profileDay(db, 'ana', '2027-01-10', null, live);
    expect(hidden.hidden).toBe(true);
    expect(hidden.rounds.every((r) => r.countryId === null && (r.guessId ?? null) === null)).toBe(true);
    expect(hidden.rounds[0]).toMatchObject({ mode: 'name', attempt: 1, points: 1300 });
    expect((await profileDay(db, 'ana', '2027-01-10', bo, live)).hidden).toBe(true);
    expect((await profileDay(db, 'ana', '2027-01-10', ana, live)).hidden).toBe(false);
    save(bo, '2027-01-10');
    const shown = await profileDay(db, 'ana', '2027-01-10', bo, live);
    expect(shown.hidden).toBe(false);
    expect(shown.rounds[0].countryId).toBe(getPuzzle('2027-01-10').rounds[0].country.id);
    // Once it's over everywhere, everyone sees it.
    expect((await profileDay(db, 'ana', '2027-01-10', null, at('2027-01-11', 12))).hidden).toBe(false);
    await expect(profileDay(db, 'ana', '2027-01-09', null, live)).rejects.toThrow(/No game/);
  });
});
