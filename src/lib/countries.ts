import data from '../data/countries.json';

export interface CountryMeta {
  id: string;
  iso2: string | null;
  name: string;
  aliases: string[];
  continent: string;
  subregion: string;
  lat: number;
  lng: number;
  areaKm2: number;
  /** Small enough to need an enlarged tap target on the globe. */
  small: boolean;
  /** Can be a puzzle answer (UN members + observer states). */
  inPool: boolean;
  /** 1 = easy, 2 = medium, 3 = hard, 0 = not in pool. */
  tier: 0 | 1 | 2 | 3;
}

export const COUNTRIES = data as CountryMeta[];
export const BY_ID = new Map(COUNTRIES.map((c) => [c.id, c]));
export const POOL = COUNTRIES.filter((c) => c.inPool);

export function getCountry(id: string): CountryMeta {
  const c = BY_ID.get(id);
  if (!c) throw new Error(`Unknown country ${id}`);
  return c;
}

/** Same normalisation as scripts/build-data.mjs. */
export function normalizeName(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[.'’]/g, '')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const ALIAS_INDEX = new Map<string, CountryMeta>();
for (const c of POOL) {
  for (const a of c.aliases) if (!ALIAS_INDEX.has(a)) ALIAS_INDEX.set(a, c);
}
// Leading "the" is optional everywhere.
for (const [a, c] of [...ALIAS_INDEX]) {
  if (a.startsWith('the ') && !ALIAS_INDEX.has(a.slice(4))) ALIAS_INDEX.set(a.slice(4), c);
}

/** Resolve a typed answer to a puzzle country, or null if it is not a known name. */
export function resolveAnswer(input: string): CountryMeta | null {
  const n = normalizeName(input);
  if (!n) return null;
  return ALIAS_INDEX.get(n) ?? ALIAS_INDEX.get(n.replace(/^the /, '')) ?? null;
}

export type Correction =
  /** A puzzle country: typed exactly (`exact`) or fixed from a typo / unfinished name. */
  | { kind: 'country'; country: CountryMeta; exact: boolean }
  /** Close to two or more countries (e.g. "chi"): ask for a few more letters. */
  | { kind: 'ambiguous'; options: CountryMeta[] }
  /** A real place on the map that is never an answer (e.g. Greenland). */
  | { kind: 'other'; country: CountryMeta }
  | { kind: 'none' };

/** Optimal string alignment distance: edits, where swapping two neighbouring letters counts as one. */
export function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  let prev2 = new Array<number>(n + 1).fill(0);
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = new Array<number>(n + 1);
    cur[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
    }
    prev2 = prev;
    prev = cur;
  }
  return prev[n];
}

const ALL_ALIASES: { a: string; c: CountryMeta }[] = [];
for (const c of COUNTRIES) {
  for (const a of new Set([normalizeName(c.name), ...c.aliases])) {
    ALL_ALIASES.push({ a, c });
    if (a.startsWith('the ')) ALL_ALIASES.push({ a: a.slice(4), c });
  }
}

/** How many typos we forgive, by length of what was typed. */
const allowedTypos = (len: number) => (len <= 3 ? 0 : len <= 5 ? 1 : len <= 8 ? 2 : 3);

/**
 * Enter-to-autocorrect. Exact names and aliases win; otherwise an unfinished name
 * ("switz") or a small typo ("frnace") is corrected to the closest country.
 */
export function autocorrect(input: string): Correction {
  const exact = resolveAnswer(input);
  if (exact) return { kind: 'country', country: exact, exact: true };
  const n = normalizeName(input).replace(/^the /, '');
  if (n.length < 2) return { kind: 'none' };

  const best = new Map<CountryMeta, number>();
  const offer = (c: CountryMeta, cost: number) => {
    if (cost < (best.get(c) ?? Infinity)) best.set(c, cost);
  };
  const maxTypos = allowedTypos(n.length);
  for (const { a, c } of ALL_ALIASES) {
    if (a === n) offer(c, 0);
    // Unfinished name: "switz" -> Switzerland. Shorter completions win.
    if (n.length >= 3 && a.startsWith(n)) offer(c, 0.5 + 0.01 * (a.length - n.length));
    // Typo in the whole name. Dropped letters are commoner than extra ones, so a
    // correction that is shorter than the input costs a little more.
    const d = editDistance(n, a);
    if (d <= maxTypos) offer(c, d + (a.length < n.length ? 0.1 : 0));
    // Typo in an unfinished name: "germn" -> Germany.
    if (n.length >= 4 && a.length > n.length) {
      const dp = editDistance(n, a.slice(0, n.length));
      if (dp <= Math.min(1, maxTypos)) offer(c, 1.2 + dp + 0.01 * (a.length - n.length));
    }
  }
  if (!best.size) return { kind: 'none' };

  // Puzzle countries before other territories, then easier (better-known) ones.
  const ranked = [...best].sort(
    (x, y) => x[1] - y[1] || Number(y[0].inPool) - Number(x[0].inPool) || (x[0].tier || 9) - (y[0].tier || 9)
  );
  const [top, cost] = ranked[0];
  const close = ranked.filter(([c, k]) => c !== top && c.inPool && k - cost < 0.05);
  if (top.inPool && close.length) return { kind: 'ambiguous', options: [top, ...close.map(([c]) => c)].slice(0, 3) };
  if (!top.inPool) return { kind: 'other', country: top };
  return { kind: 'country', country: top, exact: false };
}
