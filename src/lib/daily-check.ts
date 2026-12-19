/**
 * Checks a finished daily game sent by a signed-in player (POST /api/daily) before the
 * Worker stores it. Light on purpose: the daily game has no anti-cheat, so this only makes
 * sure the record is well formed, is for a real puzzle, and can be shown on any device.
 */
import { addDays, getPuzzle, puzzleNumber } from './daily';
import { BASE_POINTS, MAX_ROUND_POINTS, NAME_ATTEMPTS, SPEED_BONUS_MAX, type RoundResult } from './scoring';
import type { DayRecord } from './scoring';

export type CheckedDay = Omit<DayRecord, 'finishedAt'>;
export type DayCheck = { ok: true; day: CheckedDay } | { ok: false; reason: string };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const isInt = (v: unknown, min: number, max: number): v is number =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** A real calendar date from puzzle #1 up to tomorrow in UTC (the furthest-ahead time zone is a day ahead). */
export function checkDate(date: unknown, now = Date.now()): date is string {
  if (typeof date !== 'string' || !DATE_RE.test(date) || addDays(date, 0) !== date) return false;
  const tomorrow = addDays(new Date(now).toISOString().slice(0, 10), 1);
  return puzzleNumber(date) >= 1 && date <= tomorrow;
}

/** Rebuilds each round from known fields only, so nothing else ends up in the database. */
function checkRound(r: unknown, mode: RoundResult['mode'], countryId: string): RoundResult | null {
  if (!r || typeof r !== 'object') return null;
  const o = r as Record<string, unknown>;
  if (o.mode !== mode || o.countryId !== countryId) return null;
  if (!isInt(o.points, 0, MAX_ROUND_POINTS) || !isInt(o.base, 0, BASE_POINTS) || !isInt(o.speedBonus, 0, SPEED_BONUS_MAX)) return null;
  if (o.base + o.speedBonus !== o.points || !isNum(o.seconds)) return null;
  const base = { mode, countryId, points: o.points, base: o.base, speedBonus: o.speedBonus, seconds: o.seconds };
  if (mode === 'name') return isInt(o.attempt, 0, NAME_ATTEMPTS) ? { ...base, attempt: o.attempt } : null;
  if (!isNum(o.distanceKm)) return null;
  const guessId = o.guessId ?? null;
  if (guessId !== null && (typeof guessId !== 'string' || guessId.length > 16)) return null;
  return { ...base, distanceKm: o.distanceKm, guessId };
}

/** The puzzle number and total are worked out here; the client only sends the date and rounds. */
export function checkDay(input: unknown, now = Date.now()): DayCheck {
  const { date, rounds } = (input ?? {}) as { date?: unknown; rounds?: unknown };
  if (!checkDate(date, now)) return { ok: false, reason: 'bad date' };
  const puzzle = getPuzzle(date);
  if (!Array.isArray(rounds) || rounds.length !== puzzle.rounds.length) return { ok: false, reason: 'bad rounds' };
  const checked: RoundResult[] = [];
  for (const [i, spec] of puzzle.rounds.entries()) {
    const r = checkRound(rounds[i], spec.mode, spec.country.id);
    if (!r) return { ok: false, reason: `bad round ${i + 1}` };
    checked.push(r);
  }
  const total = checked.reduce((s, r) => s + r.points, 0);
  return { ok: true, day: { date, number: puzzle.number, total, rounds: checked } };
}
