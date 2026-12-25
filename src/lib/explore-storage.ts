/** What a player has found in explore, per country: `globechan:explore` in localStorage. */
const KEY = 'globechan:explore';

interface ExploreSave {
  /** Exhibit ids found, by country id. */
  found: Record<string, string[]>;
}

function load(): ExploreSave {
  try {
    return { found: {}, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { found: {} };
  }
}

export const foundIn = (country: string): Set<string> => new Set(load().found[country] ?? []);

export function saveFound(country: string, found: ReadonlySet<string>): void {
  try {
    const s = load();
    s.found[country] = [...found];
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode: just don't remember */
  }
}
