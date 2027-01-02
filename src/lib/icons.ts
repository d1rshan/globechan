/**
 * The site's icons, as SVG strings: rounded line icons drawn in the current text colour,
 * and filled region silhouettes for quizzes (drawn from the real map by
 * scripts/build-icons.mjs). Used instead of emoji, which look different on every device.
 */
import REGION_PATHS from '../data/region-icons.json';
import type { RegionQuizId } from './quiz';

const PATHS = {
  keyboard: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8"/>',
  home: '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9.5v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-9M10 20.5v-6h4v6"/>',
  games: '<path d="M8 5h8q4 0 5 6l1 6c.4 3-3 4-5 1l-2-2H9l-2 2c-2 3-5.4 2-5-1l1-6q1-6 5-6Z"/><path d="M6 11h4m-2-2v4m7-1h.1m2-2h.1"/>',
  ranked: '<path d="M7 4h10v5c0 3.5-2.2 5.5-5 5.5S7 12.5 7 9z" fill="#ffe5a6" stroke="#b48b56" stroke-width="1.6"/><path d="M7 6H4.5c0 3 1 4.5 3.2 4.5M17 6h2.5c0 3-1 4.5-3.2 4.5M12 14.5v3M8.5 20h7M9 20c0-1.6 1-2.5 3-2.5s3 .9 3 2.5" stroke="#b48b56" stroke-width="1.6"/><path d="m12 6 .7 1.5 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2z" fill="#fff8df" stroke="none"/>',
  casual: '<circle cx="12" cy="12" r="8.5" fill="#c9eee2" stroke="#619c8d" stroke-width="1.6"/><path d="M8 11h.1m7.8 0h.1M9 14c1.7 1.8 4.3 1.8 6 0" stroke="#619c8d" stroke-width="1.7"/><circle cx="7.6" cy="13.3" r="1" fill="#f5b9bc" stroke="none"/><circle cx="16.4" cy="13.3" r="1" fill="#f5b9bc" stroke="none"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  bolt: '<path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11H12z"/>',
  trophy:
    '<path d="M8 3.5h8v6a4 4 0 0 1-8 0z"/><path d="M8 5.5H4.5a3 3 0 0 0 3.6 4.4M16 5.5h3.5a3 3 0 0 1-3.6 4.4M12 13.5v3.5M8.5 20.5h7M9.5 20.5c0-2 1-3.5 2.5-3.5s2.5 1.5 2.5 3.5"/>',
  user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.5c.9-4 3.9-6 7.5-6s6.6 2 7.5 6"/>',
  users:
    '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M15.5 5.2a3.5 3.5 0 0 1 0 6.6M18 14.8c1.8.7 3 2.4 3.5 5.2"/>',
  'user-plus': '<circle cx="10" cy="8.5" r="3.8"/><path d="M3 20.5c.9-4 3.8-6 7-6 1.6 0 3.1.5 4.3 1.4M18.5 13v6M15.5 16h6"/>',
  'user-check': '<circle cx="10" cy="8.5" r="3.8"/><path d="M3 20.5c.9-4 3.8-6 7-6 1.6 0 3.1.5 4.3 1.4M15 17l2.2 2.2 4.3-4.7"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  more: '<circle cx="5.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor"/>',
  'chevron-left': '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  'chevron-right': '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
  'chevron-down': '<path d="M5.5 9.5 12 16l6.5-6.5"/>',
  logout: '<path d="M14 4.5h3.5a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H14"/><path d="M10 16.5 5.5 12 10 7.5M5.5 12H15"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  hop: '<path d="M4.5 18C6 8 12.3 4.7 19 10.4" fill="none" stroke="#487884" stroke-width="2.4"/><path d="M15.7 10 19.8 10.9 19.1 6.6" fill="none" stroke="#487884" stroke-width="2.2"/><ellipse cx="7.4" cy="20.4" rx="4.1" ry="1.3" fill="#bce5db" stroke="none"/><path d="M6.9 13.3c1.7-4.9 5.5-7.5 8.8-5.8" fill="none" stroke="#bce5db" stroke-width="1.4"/>',
  horn: '<path d="M3 10.4h3.5V9h7l6.5-3.3v12.6L13.5 15h-7v-1.4H3z" fill="#ffe3a6" stroke="#a58447" stroke-width="1.7"/><path d="M9 9V6m3 3V6M7.6 6H10.4m.2 0h2.8" stroke="#a58447" stroke-width="1.5"/><path d="M17 8.2v7.6" stroke="#fff5db" stroke-width="1.5"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  reset: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4v4.5H8"/>',
  replay: '<path d="M20.5 12a8.5 8.5 0 1 1-2.6-6.1"/><path d="M20.5 4v4.5H16"/>',
  sound: '<path d="M4 9h3.5L12 5v14l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>',
  mute: '<path d="M4 9h3.5L12 5v14l-4.5-4H4z" fill="currentColor"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
  dots: '<circle cx="12" cy="12" r="3" fill="currentColor"/><circle cx="12" cy="12" r="8.5"/>',
  borders: '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14m6-12v14"/>',
  spin: '<circle cx="12" cy="12" r="6"/><path d="M3 15c-2 3 4 3 10 .5S23 8 21 7"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.5 3.8 5.5 3.8 9s-1.2 6.5-3.8 9c-2.6-2.5-3.8-5.5-3.8-9S9.4 5.5 12 3z"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.4 5.6L8 16l2.4-5.6z" fill="currentColor" stroke-width="1.4"/>',
  settings:
    '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  trash: '<path d="M4.5 6.5h15M9.5 6.5V4.5h5v2M6.5 6.5l.9 12.6a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12.6M10 10.5v6M14 10.5v6"/>',
  alert: '<path d="M10.3 4.2 2.9 17.5A2 2 0 0 0 4.6 20.5h14.8a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4.5"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.3a2.6 2.6 0 0 1 5 .9c0 1.8-2.5 2.2-2.5 3.8"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/>',
  share: '<path d="M12 15V3.5M7.5 8 12 3.5 16.5 8"/><path d="M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  bulb: '<path d="M9 17.5h6M10 20.5h4M12 3.5a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V17h5v-.6c0-.8.4-1.5 1-2A6 6 0 0 0 12 3.5z"/>',
  star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="currentColor"/>',
  sparkle: '<path d="M12 3.5c.6 4.4 2.1 5.9 6.5 6.5-4.4.6-5.9 2.1-6.5 6.5-.6-4.4-2.1-5.9-6.5-6.5 4.4-.6 5.9-2.1 6.5-6.5z" fill="currentColor"/><path d="M19 15.5c.3 1.9.9 2.5 2.8 2.8-1.9.3-2.5.9-2.8 2.8-.3-1.9-.9-2.5-2.8-2.8 1.9-.3 2.5-.9 2.8-2.8z" fill="currentColor" stroke="none"/>',
  flame:
    '<path d="M12 21.5c-3.8 0-6.5-2.6-6.5-6.2 0-3.3 2.3-5.4 3.6-7.6.5 1.6 1.4 2.6 2.4 3.1C11.6 7.4 12.6 5 15 2.5c.4 3.5 3.5 6.2 3.5 11.2 0 4.6-2.8 7.8-6.5 7.8z" fill="currentColor"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4.2l2.6 1.6M10 2.5h4"/>',
  flag: '<path d="M5.5 21V4M5.5 4.5c4-2 6.5 2 11 0v8c-4.5 2-7-2-11 0"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.2 7.5 9.5 4.4-1.3 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  medal: '<circle cx="12" cy="15" r="5.5"/><path d="M8.5 10.5 5.5 3h4l2.5 5M15.5 10.5l3-7.5h-4L12 8"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  book: '<path d="M12 6.5c-2-1.6-4.8-2-8-1.5v13c3.2-.5 6 0 8 1.5 2-1.5 4.8-2 8-1.5V5c-3.2-.5-6-.1-8 1.5zM12 6.5v13"/>',
  notes: '<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M9 8h6m-6 4h6m-6 4h3"/>',
  coffee: '<path d="M3.5 9h13v4.5a4 4 0 0 1-4 4h-5a4 4 0 0 1-4-4zM16.5 10H18a2.5 2.5 0 0 1 0 5h-1.8M3.5 20.5h14M8 3.5v2m4-2v2"/>',
  passport:
    '<rect x="5" y="3" width="14" height="18" rx="2.5"/><circle cx="12" cy="10.5" r="3.5"/><path d="M8.5 10.5h7M12 7c1 1 1.4 2.2 1.4 3.5S13 13 12 14M12 7c-1 1-1.4 2.2-1.4 3.5S11 13 12 14M9 17.5h6"/>',
  moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
  stamp: '<path d="M9.5 10.5V7a2.5 2.5 0 0 1 5 0v3.5l1.5 2.5h3v4h-14v-4h3zM6 20.5h12"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r=".6" fill="currentColor"/>',
  landmark: '<path d="M4 20.5h16M5.5 17.5h13M7 17.5v-7M12 17.5v-7M17 17.5v-7M4.5 10.5h15L12 4z"/>',
  food: '<path d="M7.5 3.5v17M4.5 3.5v4.5a3 3 0 0 0 6 0V3.5M17 20.5v-7M17 13.5c-2 0-3-1.8-3-5s1.3-5 3-5z"/>',
  leaf: '<path d="M5 19C4 10 9 4.5 19.5 4.5 20 15 14 20 7 17.5M5 20.5c1-5 4-8.5 8.5-10.5"/>',
  car: '<path d="M4 16.5v-4l2-6h12l2 6v4zM4 12.5h16"/><circle cx="8" cy="17.5" r="2"/><circle cx="16" cy="17.5" r="2"/>',
} as const;

export type IconName = keyof typeof PATHS;

/** A line icon. `size` is in px; the stroke scales with it. */
export function icon(name: IconName, size = 20, cls = ''): string {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor"
    stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
}

/** Each quiz's colour: a soft tile background and a deeper silhouette colour. */
export const REGION_COLORS: Record<RegionQuizId, { bg: string; fg: string }> = {
  world: { bg: '#dff1fb', fg: '#4aa3d8' },
  europe: { bg: '#e6e9ff', fg: '#6f82ec' },
  asia: { bg: '#ffeedd', fg: '#ec8a3a' },
  africa: { bg: '#fdf3cf', fg: '#d9a520' },
  'north-america': { bg: '#dcf4e6', fg: '#3fb37a' },
  'south-america': { bg: '#d8f3ef', fg: '#2fae9e' },
  oceania: { bg: '#ffe6e3', fg: '#ec7a6e' },
};

/** A quiz's picture: the region's silhouette; for World, the land on a little globe. */
export function regionIcon(id: RegionQuizId, size = 28): string {
  const { fg } = REGION_COLORS[id];
  const land = `<path d="${(REGION_PATHS as Record<string, string>)[id]}" fill="${fg}"/>`;
  // World's land is clipped to a disc of radius 21 (scripts/build-icons.mjs): the sea goes behind.
  const body = id === 'world' ? `<circle cx="24" cy="24" r="21" fill="${fg}" opacity=".3"/>${land}` : land;
  return `<svg class="region-ic" viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">${body}</svg>`;
}
