/**
 * Country flags (public/flags/, from flag-icons by scripts/build-flags.mjs): pool countries only.
 * Two ways to show one:
 * - `flagImg`: the flag's own SVG, sharp at any size. For one or two big flags at a time.
 * - `flagCell`: a cell of the sprite sheet (156×117). For many small flags at once (the passport
 *   grid, the summary): every SVG <img> is a whole SVG document on the main thread, and 195 of
 *   them made the passport lag; the sheet is one image, decoded once.
 */
import sprite from '../data/flag-sprite.json';
import { BY_ID } from './countries';

const iso = (id: string) => BY_ID.get(id)?.iso2?.toLowerCase() ?? '';
const cellOf = new Map(sprite.codes.map((c, i) => [c, i]));

export function flagUrl(id: string): string {
  const code = iso(id);
  return code ? `/flags/${code}.svg` : '';
}

/** A flag as an <img>, 4:3. Decorative: the country's name is always shown next to it. */
export function flagImg(id: string, cls = 'flag', lazy = true): string {
  const src = flagUrl(id);
  return src ? `<img class="${cls}" src="${src}" alt="" width="40" height="30"${lazy ? ' loading="lazy"' : ''} decoding="async" />` : '';
}

/** A flag from the sprite sheet, as a span sized by CSS (`.fl`); `grey` for one not unlocked yet. Decorative. */
export function flagCell(id: string, grey = false, cls = ''): string {
  const i = cellOf.get(iso(id));
  if (i === undefined) return `<span class="fl ${cls}"></span>`;
  const x = ((i % sprite.cols) / (sprite.cols - 1)) * 100;
  const y = (Math.floor(i / sprite.cols) / (sprite.rows - 1)) * 100;
  return `<span class="fl ${cls}" style="background:url(${grey ? sprite.grey : sprite.colour}) ${+x.toFixed(3)}% ${+y.toFixed(3)}%/${sprite.cols * 100}% ${sprite.rows * 100}%"></span>`;
}

/** Fetches and decodes a big flag ahead of time, so showing it later doesn't stall a frame. */
export function preloadFlag(id: string): void {
  const src = flagUrl(id);
  if (!src) return;
  const img = new Image();
  img.src = src;
  void img.decode().catch(() => {});
}
