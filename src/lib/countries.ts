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

/**
 * Extra accepted answers, merged into the aliases from countries.json. Those come from
 * scripts/build-data.mjs (Natural Earth's name fields plus its own EXTRA_ALIASES list,
 * normalised the same way); this list fills gaps without regenerating the data.
 * Real alternative names and abbreviations only: never misspellings.
 */
const EXTRA_ALIASES: Record<string, string[]> = {
  BIH: ['bosnia herzegovina'],
  CIV: ['cote d ivoire'],
  COD: ['democratic republic of congo', 'congo drc'],
  CZE: ['czech'],
  IRL: ['republic of ireland', 'eire'],
  SAU: ['saudi', 'ksa'],
  VCT: ['st vincent and grenadines', 'saint vincent and grenadines'],
  VNM: ['viet nam'],
};

/**
 * Short forms that could mean two answers. A strict quiz doesn't accept them, so they
 * are dropped even if the data lists them: "korea" (North or South), "congo" (either
 * Congo) and "dr" (DR Congo or Dominican Republic).
 */
const AMBIGUOUS = new Set(['korea', 'congo', 'dr']);

/** Every accepted name, with and without a leading "the", mapped to its place. */
export function buildIndex(places: CountryMeta[], extra: Record<string, string[]> = {}): Map<string, CountryMeta> {
  const index = new Map<string, CountryMeta>();
  for (const c of places) {
    for (const raw of [c.name, ...c.aliases, ...(extra[c.id] ?? [])]) {
      const a = normalizeName(raw);
      for (const key of [a, a.replace(/^the /, '')]) {
        if (!key || AMBIGUOUS.has(key)) continue;
        const prev = index.get(key);
        if (prev && prev !== c) throw new Error(`"${key}" is an alias of both ${prev.id} and ${c.id}`);
        index.set(key, c);
      }
    }
  }
  return index;
}

/** Answers: the 195 pool countries. */
export const ALIAS_INDEX = buildIndex(POOL, EXTRA_ALIASES);
/** Places on the map that are never answers (Greenland, Puerto Rico...). */
const OTHER_INDEX = buildIndex(COUNTRIES.filter((c) => !c.inPool));

/** The lookup key for typed text: normalised, with a leading "the" dropped. */
export const answerKey = (input: string) => normalizeName(input).replace(/^the /, '');
const key = answerKey;

/** Resolve a typed answer to a puzzle country, or null if it is not an accepted name. */
export function resolveAnswer(input: string): CountryMeta | null {
  return ALIAS_INDEX.get(key(input)) ?? null;
}

export type AnswerCheck =
  /** An accepted name of a puzzle country. */
  | { kind: 'country'; country: CountryMeta }
  /** A real place on the map that is never an answer (e.g. Greenland). */
  | { kind: 'other'; country: CountryMeta }
  | { kind: 'none' };

/**
 * Quiz-style answer check: exact match against the accepted names after normalising
 * case, accents, punctuation and spacing, with "the" optional. No typo fixing.
 */
export function checkAnswer(input: string): AnswerCheck {
  const k = key(input);
  const country = ALIAS_INDEX.get(k);
  if (country) return { kind: 'country', country };
  const other = OTHER_INDEX.get(k);
  if (other) return { kind: 'other', country: other };
  return { kind: 'none' };
}
