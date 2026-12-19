import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { getPuzzle } from '../src/lib/daily';
import { checkDate, checkDay } from '../src/lib/daily-check';
import { MAX_ROUND_POINTS, type DayRecord, type RoundResult } from '../src/lib/scoring';
import { clearProgress, load, save, type KeyValueStore } from '../src/lib/storage';
import { byDate, computeStats } from '../src/lib/stats';
import { GET_DAY_SQL, SAVE_DAY_SQL, toDay, type DayRow } from '../worker/daily';

const NOW = Date.UTC(2027, 0, 10, 12); // 2027-01-10 noon UTC

/** A well-formed finished game for a date, as the browser builds it. */
function rounds(date: string, points = 1200): RoundResult[] {
  return getPuzzle(date).rounds.map((r) =>
    r.mode === 'name'
      ? { mode: 'name', countryId: r.country.id, attempt: 1, seconds: 4.2, points, base: 1000, speedBonus: points - 1000 }
      : { mode: 'find', countryId: r.country.id, guessId: r.country.id, distanceKm: 0, seconds: 6, points, base: 1000, speedBonus: points - 1000 }
  );
}

describe('daily save validation', () => {
  it('accepts a finished game and works out the number and total itself', () => {
    const r = checkDay({ date: '2027-01-10', rounds: rounds('2027-01-10'), total: 999999, number: 1 }, NOW);
    expect(r.ok && r.day).toMatchObject({ date: '2027-01-10', number: 27, total: 6000 });
  });

  it('only allows real dates from puzzle #1 to tomorrow in UTC', () => {
    expect(checkDate('2026-12-15', NOW)).toBe(true);
    expect(checkDate('2027-01-11', NOW)).toBe(true); // UTC+14 is already a day ahead
    expect(checkDate('2026-12-14', NOW)).toBe(false);
    expect(checkDate('2027-01-12', NOW)).toBe(false);
    expect(checkDate('2027-02-30', NOW)).toBe(false);
    expect(checkDate('2027-1-10', NOW)).toBe(false);
    expect(checkDate(20270110, NOW)).toBe(false);
  });

  it('rejects rounds that do not fit that day’s puzzle', () => {
    const good = rounds('2027-01-10');
    const bad = (i: number, patch: Partial<RoundResult> | null) =>
      checkDay({ date: '2027-01-10', rounds: good.map((r, j) => (j === i ? (patch && { ...r, ...patch }) : r)) }, NOW).ok;
    expect(checkDay({ date: '2027-01-10', rounds: good.slice(0, 4) }, NOW).ok).toBe(false);
    expect(checkDay({ date: '2027-01-10', rounds: 'nope' }, NOW).ok).toBe(false);
    expect(checkDay(null, NOW).ok).toBe(false);
    expect(bad(0, null)).toBe(false);
    expect(bad(0, { mode: 'find' })).toBe(false);
    expect(bad(0, { countryId: 'XXX' })).toBe(false);
    expect(bad(1, { points: MAX_ROUND_POINTS + 1, speedBonus: 501 })).toBe(false);
    expect(bad(1, { points: 1100.5 })).toBe(false);
    expect(bad(1, { points: -1 })).toBe(false);
    expect(bad(2, { points: 1300 })).toBe(false); // doesn't add up to base + bonus
    expect(bad(2, { attempt: 4 })).toBe(false);
    expect(bad(3, { distanceKm: -5 })).toBe(false);
    expect(bad(4, { guessId: 42 as never })).toBe(false);
    // A missed find (open sea) and a missed name are fine.
    expect(bad(4, { guessId: null, distanceKm: 3000, points: 0, base: 0, speedBonus: 0 })).toBe(true);
    expect(bad(0, { attempt: 0, points: 0, base: 0, speedBonus: 0 })).toBe(true);
  });

  it('stores only known round fields', () => {
    const r = checkDay({ date: '2027-01-10', rounds: rounds('2027-01-10').map((x) => ({ ...x, junk: 'x'.repeat(1000) })) }, NOW);
    expect(r.ok && JSON.stringify(r.day.rounds)).not.toContain('junk');
  });
});

describe('daily table', () => {
  const migrated = (upTo = Infinity) => {
    const db = new DatabaseSync(':memory:');
    readdirSync('migrations')
      .filter((f) => f.endsWith('.sql'))
      .sort()
      .filter((f) => Number(f.slice(0, 4)) <= upTo)
      .forEach((f) => db.exec(readFileSync(`migrations/${f}`, 'utf8')));
    return db;
  };
  const addUser = (db: DatabaseSync) =>
    db.prepare(`INSERT INTO users (id, name, email, username, created_at, updated_at) VALUES ('u1', '', 'a@x', 'kid', '', '')`).run();

  it('keeps blitz runs through the rename', () => {
    const db = migrated(2);
    addUser(db);
    db.prepare(`INSERT INTO runs (id, user_id, quiz, started_at, total) VALUES ('r1', 'u1', 'world', 1, 195)`).run();
    db.exec(readFileSync('migrations/0003_daily.sql', 'utf8'));
    expect(db.prepare('SELECT id FROM blitz').all()).toEqual([{ id: 'r1' }]);
    const idx = db.prepare(`SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'blitz' ORDER BY name`).all();
    expect(idx.map((i) => i.name)).toEqual(['blitz_board', 'blitz_started', 'blitz_user', 'sqlite_autoindex_blitz_1']);
  });

  it('keeps the first save of a day', () => {
    const db = migrated();
    addUser(db);
    const save = (total: number, at: number) =>
      db.prepare(SAVE_DAY_SQL).run('u1', '2027-01-10', 27, total, JSON.stringify(rounds('2027-01-10')), at);
    save(6000, 1);
    save(7500, 2);
    const row = db.prepare(GET_DAY_SQL).get('u1', '2027-01-10') as unknown as DayRow;
    expect(toDay(row)).toMatchObject({ total: 6000, finishedAt: 1, number: 27 });
  });
});

describe('stats from server days', () => {
  it('reads a list of days the same as localStorage history', () => {
    const day = (date: string, total: number): DayRecord => ({ date, number: 1, total, rounds: [], finishedAt: 0 });
    const days = byDate([day('2027-01-08', 4000), day('2027-01-09', 6500), day('2027-01-10', 5000), day('2027-01-05', 7000)]);
    expect(computeStats(days, '2027-01-10')).toMatchObject({ played: 4, currentStreak: 3, maxStreak: 3, best: 7000, lastPlayed: '2027-01-10' });
    expect(computeStats({}, '2027-01-10')).toMatchObject({ played: 0, currentStreak: 0, best: 0 });
  });
});

describe('clearProgress', () => {
  const mem = (): KeyValueStore => {
    const m = new Map<string, string>();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
  };

  it("clears only that player's game, never a guest's or another player's", () => {
    const s = mem();
    save({ version: 1, days: {}, inProgress: { date: '2027-01-10', rounds: [] } }, s);
    clearProgress('2027-01-10', 'ana', s);
    expect(load(s).inProgress).toBeDefined();

    save({ version: 1, days: {}, inProgress: { date: '2027-01-10', rounds: [], player: 'bo' } }, s);
    clearProgress('2027-01-10', 'ana', s);
    expect(load(s).inProgress).toBeDefined();
    clearProgress('2027-01-10', 'bo', s);
    expect(load(s).inProgress).toBeUndefined();
  });
});
