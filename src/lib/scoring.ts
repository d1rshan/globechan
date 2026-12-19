/** Points available per round: 1000 base + up to 500 speed bonus. */
export const BASE_POINTS = 1000;
export const SPEED_BONUS_MAX = 500;
/** The speed bonus falls linearly to zero over this many seconds. */
export const SPEED_WINDOW_S = 30;
export const MAX_ROUND_POINTS = BASE_POINTS + SPEED_BONUS_MAX;
export const NAME_ATTEMPTS = 3;
/** Base points for a correct name on the 1st, 2nd and 3rd attempt. */
const NAME_BASE = [1000, 600, 300];
/** Find rounds: points halve roughly every ~1000 km from the border. */
const FIND_FALLOFF_KM = 1500;

export interface RoundResult {
  mode: 'name' | 'find';
  countryId: string;
  points: number;
  base: number;
  speedBonus: number;
  seconds: number;
  /** name rounds: attempt that succeeded (1-3), or 0 if missed. */
  attempt?: number;
  /** find rounds: km from the target's border, 0 = inside. */
  distanceKm?: number;
  /** find rounds: the country the player picked, if any. */
  guessId?: string | null;
}

/** A finished day: kept in localStorage for guests, in the `daily` table for signed-in players. */
export interface DayRecord {
  /** The player's local date, YYYY-MM-DD. */
  date: string;
  number: number;
  total: number;
  rounds: RoundResult[];
  /** ms since epoch (server time for signed-in players). */
  finishedAt: number;
}

export function speedFactor(seconds: number): number {
  return Math.max(0, Math.min(1, 1 - seconds / SPEED_WINDOW_S));
}

export function scoreName(attempt: number, seconds: number): Pick<RoundResult, 'points' | 'base' | 'speedBonus'> {
  if (attempt < 1 || attempt > NAME_ATTEMPTS) return { points: 0, base: 0, speedBonus: 0 };
  const base = NAME_BASE[attempt - 1];
  const speedBonus = Math.round(SPEED_BONUS_MAX * speedFactor(seconds) * (base / BASE_POINTS));
  return { points: base + speedBonus, base, speedBonus };
}

export function findBase(distanceKm: number): number {
  if (distanceKm <= 0) return BASE_POINTS;
  return Math.round(BASE_POINTS * Math.exp(-distanceKm / FIND_FALLOFF_KM));
}

export function scoreFind(distanceKm: number, seconds: number): Pick<RoundResult, 'points' | 'base' | 'speedBonus'> {
  const base = findBase(distanceKm);
  const speedBonus = Math.round(SPEED_BONUS_MAX * speedFactor(seconds) * (base / BASE_POINTS));
  return { points: base + speedBonus, base, speedBonus };
}

/** A round's grade: green, yellow or red. Name: first try / later try / missed. Find: base ≥ 900 / ≥ 400 / below. */
export function roundGrade(r: Pick<RoundResult, 'mode' | 'attempt' | 'base'>): 'g' | 'y' | 'r' {
  if (r.mode === 'name') return r.attempt === 1 ? 'g' : r.attempt ? 'y' : 'r';
  if (r.base >= 900) return 'g';
  if (r.base >= 400) return 'y';
  return 'r';
}

const EMOJI = { g: '🟩', y: '🟨', r: '🟥' };

/** Emoji tile for the share grid. */
export function roundEmoji(r: RoundResult): string {
  return EMOJI[roundGrade(r)];
}
