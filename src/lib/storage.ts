import { addDays } from './daily';
import type { DayRecord, RoundResult } from './scoring';

const KEY = 'globechan:v1';

export interface Stats {
  played: number;
  currentStreak: number;
  maxStreak: number;
  best: number;
  lastPlayed: string | null;
}

export interface SaveData {
  version: 1;
  days: Record<string, DayRecord>;
  /**
   * A game in progress for today, so a reload resumes it instead of restarting. `player` is
   * the signed-in username it belongs to (absent = a guest's), so on a shared browser nobody
   * resumes, or gets credited with, someone else's game.
   */
  inProgress?: { date: string; rounds: RoundResult[]; player?: string };
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function store(): KeyValueStore | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null; // blocked storage (privacy mode, iframe sandbox)
  }
}

export function load(s: KeyValueStore | null = store()): SaveData {
  try {
    const raw = s?.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d?.version === 1 && d.days) return d as SaveData;
    }
  } catch {
    /* corrupt data: start over */
  }
  return { version: 1, days: {} };
}

export function save(data: SaveData, s: KeyValueStore | null = store()): void {
  try {
    s?.setItem(KEY, JSON.stringify(data));
  } catch {
    /* quota or blocked: the game still works, it just won't remember */
  }
}

/**
 * Streak = consecutive calendar days with a finished puzzle, ending today or
 * yesterday (so it is not shown as broken before today's puzzle is played).
 * `days` is a guest's localStorage history or a signed-in player's from the server.
 */
export function computeStats(days: Record<string, DayRecord>, today: string): Stats {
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
export function byDate(list: DayRecord[]): Record<string, DayRecord> {
  return Object.fromEntries(list.map((d) => [d.date, d]));
}

/** Drops today's in-progress game once it's finished somewhere else (the server, for signed-in players). */
export function clearProgress(date: string, player: string, s: KeyValueStore | null = store()): void {
  const data = load(s);
  if (data.inProgress?.date !== date || data.inProgress.player !== player) return;
  delete data.inProgress;
  save(data, s);
}

export function recordDay(data: SaveData, rec: DayRecord): SaveData {
  const next: SaveData = { ...data, days: { ...data.days, [rec.date]: rec } };
  if (next.inProgress?.date === rec.date) delete next.inProgress;
  return next;
}
