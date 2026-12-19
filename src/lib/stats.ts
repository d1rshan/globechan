/** Daily stats from a list of finished days: used by the daily results card and profiles. */
import { addDays } from './daily';
import type { DayRecord } from './scoring';

export interface Stats {
  played: number;
  currentStreak: number;
  maxStreak: number;
  best: number;
  lastPlayed: string | null;
}

/**
 * Streak = consecutive calendar days with a finished puzzle, ending today or
 * yesterday (so it is not shown as broken before today's puzzle is played).
 * `days` is a guest's localStorage history, a signed-in player's from the server, or a
 * profile's (src/lib/profile.ts); only `total` is read.
 */
export function computeStats(days: Record<string, Pick<DayRecord, 'total'>>, today: string): Stats {
  const dates = Object.keys(days).sort();
  const set = new Set(dates);
  let maxStreak = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of dates) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    maxStreak = Math.max(maxStreak, run);
    prev = d;
  }
  let currentStreak = 0;
  let cursor = set.has(today) ? today : addDays(today, -1);
  while (set.has(cursor)) {
    currentStreak++;
    cursor = addDays(cursor, -1);
  }
  const best = dates.reduce((m, d) => Math.max(m, days[d].total), 0);
  return { played: dates.length, currentStreak, maxStreak, best, lastPlayed: dates.at(-1) ?? null };
}

/** Days keyed by date, the shape computeStats and the game use. */
export function byDate<T extends { date: string }>(list: T[]): Record<string, T> {
  return Object.fromEntries(list.map((d) => [d.date, d]));
}
