import borders from '../data/neighbours-borders.json';
import { ALIAS_INDEX, POOL, answerKey, checkAnswer, getCountry } from './countries';

const graph: Readonly<Record<string, readonly string[]>> = borders;
const countries = [...POOL].sort((a, b) => a.name.localeCompare(b.name, 'en'));

export const NEIGHBOUR_LEVELS = {
  easy: { label: 'Easy', range: '1–2 borders', min: 1, max: 2 },
  medium: { label: 'Medium', range: '3–4 borders', min: 3, max: 4 },
  hard: { label: 'Hard', range: '5+ borders', min: 5, max: Infinity },
} as const;
export type NeighbourLevel = keyof typeof NEIGHBOUR_LEVELS;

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
    ...countries.filter((country) => country !== exact && matches.has(country.id)),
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

export function nextNeighbourCountry(level: NeighbourLevel, current?: string, random = Math.random) {
  const { min, max } = NEIGHBOUR_LEVELS[level];
  const candidates = countries.filter(({ id }) => {
    const count = neighboursOf(id).length;
    return id !== current && count >= min && count <= max;
  });
  return candidates[Math.floor(random() * candidates.length)];
}
