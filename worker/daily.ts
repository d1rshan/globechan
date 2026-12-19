/** Signed-in players' finished daily games (the `daily` table, migrations/0003). */
import type { CheckedDay } from '../src/lib/daily-check';
import type { DayRecord } from '../src/lib/scoring';

/** The first save of a day wins: a second device (or a double submit) can't replace it. */
export const SAVE_DAY_SQL =
  'INSERT INTO daily (user_id, date, number, total, rounds, finished_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (user_id, date) DO NOTHING';
export const GET_DAY_SQL = 'SELECT date, number, total, rounds, finished_at FROM daily WHERE user_id = ? AND date = ?';
export const LIST_DAYS_SQL = 'SELECT date, number, total, rounds, finished_at FROM daily WHERE user_id = ? ORDER BY date';

export interface DayRow {
  date: string;
  number: number;
  total: number;
  rounds: string;
  finished_at: number;
}

export const toDay = (r: DayRow): DayRecord => ({
  date: r.date,
  number: r.number,
  total: r.total,
  rounds: JSON.parse(r.rounds),
  finishedAt: r.finished_at,
});

export async function listDays(db: D1Database, userId: string): Promise<DayRecord[]> {
  const { results } = await db.prepare(LIST_DAYS_SQL).bind(userId).all<DayRow>();
  return results.map(toDay);
}

/** Saves the day unless one is already stored, and returns whichever is stored. */
export async function saveDay(db: D1Database, userId: string, day: CheckedDay, now: number): Promise<DayRecord> {
  const [, got] = await db.batch<DayRow>([
    db.prepare(SAVE_DAY_SQL).bind(userId, day.date, day.number, day.total, JSON.stringify(day.rounds), now),
    db.prepare(GET_DAY_SQL).bind(userId, day.date),
  ]);
  const row = got.results[0];
  if (!row) throw new Error('Daily save went missing');
  return toDay(row);
}
