/** An exhibit's story card and list row, drawn at build time and in the game. No DOM. */
import type { Exhibit, ExhibitKind, Photo } from '../explore/types';
import { icon, type IconName } from '../lib/icons';
import { commonsLink, photoReference } from './exhibit-photo';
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
export function photoFigure(p: Photo, kind: ExhibitKind): string {
  return `<figure class="xp-photo k-${kind}">
      <div><img src="${esc(p.src)}" alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" style="--ratio:${p.width / p.height}" loading="lazy" decoding="async" referrerpolicy="no-referrer" /></div>
      <figcaption>Photo: <a href="${esc(p.source)}" target="_blank" rel="noopener">${esc(p.author)}</a> via Wikimedia Commons, <a href="${esc(p.licence.url)}" target="_blank" rel="noopener">${esc(p.licence.name)}</a></figcaption>
    </figure>`;
}

export function exhibitCard(e: Exhibit, isNew: boolean, country = ''): string {
  const k = KINDS[e.kind];
  const reference = !e.photo && photoReference(country, e.id);
  const image = e.photo ? photoFigure(e.photo, e.kind) : reference ? `<div data-photo-reference="${esc(e.id)}" data-photo-kind="${e.kind}" hidden></div>` : '';
  const gallery = reference ? `<p class="xp-source"><a href="${esc(commonsLink(reference))}" target="_blank" rel="noopener noreferrer">See image on Wikimedia Commons</a></p>` : '';
  return `${image}<p class="xp-kind k-${e.kind}">${icon(k.icon, 16)} ${k.label}${isNew ? '<b>New</b>' : ''}</p>
    <h2>${e.title}</h2>
    <p class="xp-place">${icon('pin', 15)} ${e.place}</p>
    <p>${e.text}</p>
    <p class="xp-source">Source: <a href="${e.source.url}" target="_blank" rel="noopener">${e.source.name}</a></p>${gallery}`;
}
