import borders from '../data/neighbours-borders.json';
import { ALIAS_INDEX, POOL, answerKey, checkAnswer, getCountry } from './countries';

const graph: Readonly<Record<string, readonly string[]>> = borders;
export const STARTER_COUNTRY = getCountry('FRA');
export const NEIGHBOURS_COUNTRIES = [...POOL].sort((a, b) => a.name.localeCompare(b.name, 'en'));

export function neighboursOf(id: string): readonly string[] {
  return graph[id] ?? [];
}

/** Autocomplete searches the entire answer pool, independent of the current round. */
export function countrySuggestions(input: string) {
  const key = answerKey(input);
  if (!key) return [];
  const matches = new Set<string>();
  for (const [alias, country] of ALIAS_INDEX) {
    if (alias.startsWith(key)) matches.add(country.id);
  }
  const exact = ALIAS_INDEX.get(key);
  return [
    ...(exact ? [exact] : []),
    ...NEIGHBOURS_COUNTRIES.filter((country) => country !== exact && matches.has(country.id)),
  ].slice(0, 4);
}

export function checkNeighbour(answers: readonly string[], found: ReadonlySet<string>, input: string) {
  const answer = checkAnswer(input);
  if (answer.kind !== 'country') return answer;
  const { country } = answer;
  if (found.has(country.id)) return { kind: 'duplicate', country } as const;
  if (!answers.includes(country.id)) return { kind: 'wrong', country } as const;
  return { kind: 'correct', country } as const;
}

export function nextNeighbourCountry(current: string, random = Math.random) {
  const candidates = NEIGHBOURS_COUNTRIES.filter((country) => country.id !== current && neighboursOf(country.id).length > 0);
  return candidates[Math.floor(random() * candidates.length)]!;
}
