import { getCountry, type CountryMeta } from '../lib/countries';

/** Shown in grey on /explore/, in this order. One that gets a world leaves the list by itself. */
export const COMING_SOON = [
  'USA', 'JPN', 'BRA', 'FRA', 'EGY', 'AUS', 'MEX', 'ITA', 'KEN', 'CHN',
  'GBR', 'ZAF', 'CAN', 'ESP', 'THA', 'ARG', 'GRC', 'MAR', 'KOR', 'PER',
  'DEU', 'TUR', 'NGA', 'NZL', 'IDN', 'PRT', 'COL', 'NOR', 'VNM', 'GHA',
  'ISL', 'CUB', 'ETH', 'NLD', 'CHL', 'SAU', 'FJI', 'IRL', 'JAM', 'TZA',
];

export function comingSoon(worlds: { id: string }[]): CountryMeta[] {
  const made = new Set(worlds.map((w) => w.id));
  return COMING_SOON.filter((id) => !made.has(id)).map(getCountry);
}
