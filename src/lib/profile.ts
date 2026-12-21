/**
 * Profile stats and chart data (docs/profiles.md). Pure functions, shared by the Worker
 * (spoiler window, skill line) and the profile page (tiles, charts). No DOM use here.
 */
import type { DailySkill, ProfileDay, ProfileRun } from './api-types';
import type { LearnDay, PassportEntry } from './learn';
import { ROUNDS, addDays } from './daily';
import { MAX_ROUND_POINTS, type RoundResult } from './scoring';
import { byDate, computeStats } from './stats';

export const DAY_MAX = MAX_ROUND_POINTS * ROUNDS.length;
const HOUR = 3_600_000;

const utcDate = (t: number) => new Date(t).toISOString().slice(0, 10);

/**
 * Whether a puzzle date may still be someone's today. The last place to finish a date is
 * UTC−12, at noon UTC the next day; until then its countries are spoilers.
 */
export function puzzleMayBeLive(date: string, now: number): boolean {
  const [y, m, d] = date.split('-').map(Number);
  return now < Date.UTC(y, m - 1, d + 1, 12);
}

/**
 * The date a profile's current streak is counted up to. Dates are the owner's local dates
 * and the server doesn't know their time zone, so the streak gets the benefit of the
 * doubt: it is alive while its last day could still be the owner's today or yesterday in
 * some time zone. The earliest local date anywhere is the UTC date 12 hours ago.
 */
export function streakToday(lastPlayed: string | null, now: number): string {
  const earliestToday = utcDate(now - 12 * HOUR);
  return lastPlayed && lastPlayed >= addDays(earliestToday, -1) ? lastPlayed : utcDate(now);
}

export interface DailyTiles {
  played: number;
  currentStreak: number;
  maxStreak: number;
  best: number;
  average: number;
}

export function dailyTiles(days: ProfileDay[], now: number): DailyTiles {
  const map = byDate(days);
  const last = days.length ? days.reduce((m, d) => (d.date > m ? d.date : m), days[0].date) : null;
  const s = computeStats(map, streakToday(last, now));
  const average = days.length ? Math.round(days.reduce((t, d) => t + d.total, 0) / days.length) : 0;
  return { played: s.played, currentStreak: s.currentStreak, maxStreak: s.maxStreak, best: s.best, average };
}

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const a = [...xs].sort((x, y) => x - y);
  const mid = a.length >> 1;
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
}

/** The skill line: first-try rate on name rounds, typical km off on find rounds, seconds per round. */
export function dailySkill(rounds: Pick<RoundResult, 'mode' | 'attempt' | 'distanceKm' | 'seconds'>[]): DailySkill {
  const names = rounds.filter((r) => r.mode === 'name');
  const finds = rounds.filter((r) => r.mode === 'find');
  return {
    firstTryRate: names.length ? names.filter((r) => r.attempt === 1).length / names.length : null,
    medianKm: median(finds.map((r) => r.distanceKm ?? 0)),
    avgSeconds: rounds.length ? rounds.reduce((t, r) => t + r.seconds, 0) / rounds.length : null,
  };
}

/** A day's colour on the chart, the same g / y / r as the share squares. */
export function scoreBucket(total: number): 'g' | 'y' | 'r' {
  const f = total / DAY_MAX;
  return f >= 0.65 ? 'g' : f >= 0.4 ? 'y' : 'r';
}

export type ChartRange = 30 | 90 | 'all';

export interface ChartSlot {
  date: string;
  /** Null on a day without a game: a gap in the chart. */
  total: number | null;
  /** Mean of the games played in the 7 days ending here; null when there were none. */
  avg: number | null;
}

/**
 * One slot per calendar day, ending at `today` (or the last game, if that's later: a player
 * ahead in time zones). "All" starts at the first game, but always shows at least 30 days.
 */
export function chartSlots(days: ProfileDay[], range: ChartRange, today: string): ChartSlot[] {
  const map = byDate(days);
  const dates = days.map((d) => d.date).sort();
  const end = dates.length && dates[dates.length - 1] > today ? dates[dates.length - 1] : today;
  const min30 = addDays(end, -29);
  const start = range === 'all' ? (dates.length && dates[0] < min30 ? dates[0] : min30) : addDays(end, -(range - 1));
  const slots: ChartSlot[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) slots.push({ date: d, total: map[d]?.total ?? null, avg: null });
  slots.forEach((s, i) => {
    let sum = 0;
    let n = 0;
    // Look back over the whole week, including days before the window.
    for (let k = 0; k < 7; k++) {
      const t = i - k >= 0 ? slots[i - k].total : (map[addDays(s.date, -k)]?.total ?? null);
      if (t !== null) {
        sum += t;
        n++;
      }
    }
    s.avg = n ? sum / n : null;
  });
  return slots;
}

export interface LearnSlot {
  date: string;
  /** Null on a day without learning: a gap. */
  minutes: number | null;
  rounds: number;
  correct: number;
  newCountries: number;
  /** Countries unlocked by the end of this day (UTC dates: the server doesn't know the time zone). */
  unlocked: number;
}

/** The Learn chart: minutes per day, and the unlocked count climbing. Same windows as the daily chart. */
export function learnSlots(days: LearnDay[], countries: PassportEntry[], range: ChartRange, today: string): LearnSlot[] {
  const map = byDate(days);
  const dates = days.map((d) => d.date).sort();
  const end = dates.length && dates[dates.length - 1] > today ? dates[dates.length - 1] : today;
  const min30 = addDays(end, -29);
  const start = range === 'all' ? (dates.length && dates[0] < min30 ? dates[0] : min30) : addDays(end, -(range - 1));
  const unlocks = countries
    .filter((c) => c.unlockedAt !== null)
    .map((c) => utcDate(c.unlockedAt!))
    .sort();
  let u = unlocks.filter((d) => d < start).length;
  let i = u;
  const slots: LearnSlot[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    while (i < unlocks.length && unlocks[i] <= d) {
      i++;
      u++;
    }
    const day = map[d];
    slots.push({
      date: d,
      minutes: day && day.rounds ? day.activeMs / 60_000 : null,
      rounds: day?.rounds ?? 0,
      correct: day?.correct ?? 0,
      newCountries: day?.newCountries ?? 0,
      unlocked: u,
    });
  }
  return slots;
}

export interface RunPoint extends ProfileRun {
  /** The best score so far, this run included: the PB step line. */
  pb: number;
  /** This run set a new personal best. */
  isPb: boolean;
}

/** `startPb`: the best of any earlier runs not in `runs`, so the first of these isn't a PB by default. */
export function runSeries(runs: ProfileRun[], startPb: number | null = null): RunPoint[] {
  let pb = startPb ?? -1;
  return [...runs]
    .sort((a, b) => a.at - b.at)
    .map((r) => {
      const isPb = r.score > pb;
      if (isPb) pb = r.score;
      return { ...r, pb, isPb };
    });
}

/**
 * A y-axis that fits the data with some room above and below, on round numbers, so
 * improvement shows instead of a line squashed at the top of a 0-based axis.
 * Never below 0. `ticks` are 3 or 4 evenly spaced labelled values, min and max included.
 */
export function niceRange(values: number[]): { min: number; max: number; ticks: number[] } {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = Math.max((hi - lo) * 0.15, hi * 0.05, 10);
  const span = hi - lo + pad * 2;
  const mag = 10 ** Math.floor(Math.log10(span / 3));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((m) => span / m <= 3)!;
  const min = Math.max(0, Math.floor((lo - pad) / step) * step);
  const max = Math.ceil((hi + pad) / step) * step;
  const ticks: number[] = [];
  for (let t = min; t <= max + step / 2; t += step) ticks.push(Math.round(t * 100) / 100);
  return { min, max, ticks };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Dec 2026". */
export function monthYear(t: number): string {
  const d = new Date(t);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** "Dec 19" for a YYYY-MM-DD date, adding the year when it isn't `thisYear`. */
export function shortDate(date: string, thisYear?: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}${thisYear !== undefined && y !== thisYear ? `, ${y}` : ''}`;
}
