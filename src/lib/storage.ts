import { addDays } from './daily';
import type { RoundResult } from './scoring';

const KEY = 'globechan:v1';

export interface DayRecord {
  date: string;
  number: number;
  total: number;
  rounds: RoundResult[];
  finishedAt: number;
}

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
  /** A game in progress for today, so a reload resumes it instead of restarting. */
  inProgress?: { date: string; rounds: RoundResult[] };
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
 */
export function computeStats(data: SaveData, today: string): Stats {
  const dates = Object.keys(data.days).sort();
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
  const best = dates.reduce((m, d) => Math.max(m, data.days[d].total), 0);
  return { played: dates.length, currentStreak, maxStreak, best, lastPlayed: dates.at(-1) ?? null };
}

export function recordDay(data: SaveData, rec: DayRecord): SaveData {
  const next: SaveData = { ...data, days: { ...data.days, [rec.date]: rec } };
  if (next.inProgress?.date === rec.date) delete next.inProgress;
  return next;
}
