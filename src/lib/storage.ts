import type { DayRecord, RoundResult } from './scoring';

const KEY = 'globechan:v1';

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

/**
 * After "Delete my game data" (/settings): forgets this browser's games too, so nothing comes
 * back from here. Learn (`globechan:learn`), daily (`globechan:v1`) and timed games (`globechan:blitz`)
 * history and a run waiting to be claimed go; globe settings and mute are preferences and stay.
 */
export function clearLocalGameData(): void {
  for (const [area, key] of [
    ['localStorage', KEY],
    ['localStorage', 'globechan:blitz'],
    ['localStorage', 'globechan:learn'],
    ['sessionStorage', 'globechan:claim'],
  ] as const) {
    try {
      window[area].removeItem(key);
    } catch {
      /* blocked storage: nothing was saved there */
    }
  }
}
