/** An exhibit's story card and list row, drawn at build time and in the game. No DOM. */
import type { Exhibit, ExhibitKind } from '../explore/types';
import { icon, type IconName } from '../lib/icons';
import { esc } from './ui';

export const KINDS: Record<ExhibitKind, { label: string; icon: IconName }> = {
  place: { label: 'Place', icon: 'landmark' },
  food: { label: 'Food', icon: 'food' },
  person: { label: 'Person', icon: 'user' },
  nature: { label: 'Nature', icon: 'leaf' },
  culture: { label: 'Culture', icon: 'star' },
};

/**
 * The credit is a legal attribution: always in sight. Lazy, so Wikimedia hears of a player only once a
 * card or row is open, and then not from which page.
 */
function photo(e: Exhibit): string {
  const p = e.photo;
  if (!p) return '';
  return `<figure class="xp-photo k-${e.kind}">
      <div><img src="${esc(p.src)}" alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" style="--ratio:${p.width / p.height}" loading="lazy" decoding="async" referrerpolicy="no-referrer" /></div>
      <figcaption>Photo: <a href="${esc(p.source)}" target="_blank" rel="noopener">${esc(p.author)}</a> via Wikimedia Commons, <a href="${esc(p.licence.url)}" target="_blank" rel="noopener">${esc(p.licence.name)}</a></figcaption>
    </figure>`;
}

export function exhibitCard(e: Exhibit, isNew: boolean): string {
  const k = KINDS[e.kind];
  return `${photo(e)}<p class="xp-kind k-${e.kind}">${icon(k.icon, 16)} ${k.label}${isNew ? '<b>New</b>' : ''}</p>
    <h2>${e.title}</h2>
    <p class="xp-place">${icon('pin', 15)} ${e.place}</p>
    <p>${e.text}</p>
    <p class="xp-source">Source: <a href="${e.source.url}" target="_blank" rel="noopener">${e.source.name}</a></p>`;
}
