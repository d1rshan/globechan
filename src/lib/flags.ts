/** Country flags (public/flags/, copied from flag-icons by scripts/build-flags.mjs): pool countries only. */
import { BY_ID } from './countries';

export function flagUrl(id: string): string {
  const iso2 = BY_ID.get(id)?.iso2;
  return iso2 ? `/flags/${iso2.toLowerCase()}.svg` : '';
}

/** A flag as an <img>, 4:3. Decorative: the country's name is always shown next to it. */
export function flagImg(id: string, cls = 'flag', lazy = true): string {
  const src = flagUrl(id);
  return src ? `<img class="${cls}" src="${src}" alt="" width="40" height="30"${lazy ? ' loading="lazy"' : ''} decoding="async" />` : '';
}
