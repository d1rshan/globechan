import { POOL, type CountryMeta } from './countries';

/** Puzzle #1 is the launch day. Never change this: it would renumber every puzzle. */
export const EPOCH = { y: 2026, m: 12, d: 15 };

export type RoundMode = 'name' | 'find';
export interface RoundSpec {
  mode: RoundMode;
  tier: 1 | 2 | 3;
}

/** Rounds 1-3: name the highlighted country (easy → hard). Rounds 4-5: find it on the globe. */
export const ROUNDS: RoundSpec[] = [
  { mode: 'name', tier: 1 },
  { mode: 'name', tier: 2 },
  { mode: 'name', tier: 3 },
  { mode: 'find', tier: 2 },
  { mode: 'find', tier: 3 },
];

export interface Round extends RoundSpec {
  index: number;
  country: CountryMeta;
}

export interface Puzzle {
  number: number;
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  rounds: Round[];
}

/** YYYY-MM-DD in the player's local time zone: everyone on the same calendar date gets the same puzzle. */
export function localDateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dayIndex(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(EPOCH.y, EPOCH.m - 1, EPOCH.d)) / 86_400_000);
}

export function puzzleNumber(dateKey: string): number {
  return dayIndex(dateKey) + 1;
}

export function addDays(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

// --- deterministic randomness ------------------------------------------------

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: T[], seed: string): T[] {
  const rand = mulberry32(hashString(seed));
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const TIER_LISTS: Record<1 | 2 | 3, CountryMeta[]> = {
  1: POOL.filter((c) => c.tier === 1).sort((a, b) => a.id.localeCompare(b.id)),
  2: POOL.filter((c) => c.tier === 2).sort((a, b) => a.id.localeCompare(b.id)),
  3: POOL.filter((c) => c.tier === 3).sort((a, b) => a.id.localeCompare(b.id)),
};

/**
 * Each tier is walked through a shuffled order, a fresh shuffle per full pass, so a
 * country does not come back in the same tier until every other one has been used.
 */
function pickFromTier(tier: 1 | 2 | 3, slot: number): CountryMeta {
  const list = TIER_LISTS[tier];
  const pass = Math.floor(slot / list.length);
  // The seed keeps the old project name on purpose: changing it would change every puzzle.
  const order = shuffled(list, `geo-game:tier${tier}:pass${pass}`);
  return order[((slot % list.length) + list.length) % list.length];
}

export function getPuzzle(dateKey: string): Puzzle {
  const day = dayIndex(dateKey);
  const perDay: Record<number, number> = {};
  for (const r of ROUNDS) perDay[r.tier] = (perDay[r.tier] ?? 0) + 1;
  const used: Record<number, number> = {};

  const rounds = ROUNDS.map((spec, index) => {
    const k = used[spec.tier] ?? 0;
    used[spec.tier] = k + 1;
    const country = pickFromTier(spec.tier, day * perDay[spec.tier] + k);
    return { ...spec, index, country };
  });
  return { number: day + 1, date: dateKey, rounds };
}
