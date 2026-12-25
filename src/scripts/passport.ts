/**
 * The passport (docs/learn.md#passport): every country as a flag card, strongest first, with
 * region chips that filter it and a detail card for one country. HTML strings, shared by the
 * learn page's passport dialog and the profile's Learn section. Styles: `.pp-*` in global.css.
 */
import { QUIZZES, type RegionQuizId } from '../lib/quiz';
import { BY_ID } from '../lib/countries';
import { flagCell, flagImg } from '../lib/flags';
import { REGION_COLORS, icon, regionIcon } from '../lib/icons';
import {
  LEVEL_NAMES,
  hintFor,
  isUnlocked,
  passportGrid,
  regionPool,
  regionProgress,
  type PassportEntry,
  type SkillView,
  type Stamp,
} from '../lib/learn';
import { shortDate } from '../lib/profile';
import { esc } from './ui';

const STAMP_LABEL: Record<Stamp, string> = {
  none: 'Not met yet',
  met: 'Learning',
  unlocked: 'Unlocked',
  stamped: 'Stamped',
  gold: 'Gold',
};

const name = (id: string) => BY_ID.get(id)?.name ?? id;

/** A skill's level as a small dot (on the card) or a labelled bar (in the detail). */
const dot = (v: SkillView | null, what: string) =>
  `<i class="lv lv-${v?.level ?? 'new'}" title="${what}: ${v ? LEVEL_NAMES[v.level] : 'not tried'}"></i>`;

export function levelBar(v: SkillView | null): string {
  const pct = Math.round((v?.confidence ?? 0) * 100);
  return `<span class="lv-bar lv-${v?.level ?? 'new'}" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"
    aria-label="Confidence"><i style="--p:${pct}%"></i></span>`;
}

function card(e: PassportEntry, hidden: boolean): string {
  const n = name(e.id);
  const stamped = e.stamp === 'stamped' || e.stamp === 'gold';
  return `<button type="button" class="pp-card s-${e.stamp}" data-country="${e.id}" aria-label="${esc(n)}: ${STAMP_LABEL[e.stamp]}"${hidden ? ' hidden' : ''}>
    <span class="pp-flag">${flagCell(e.id, !isUnlocked(e))}${stamped ? `<span class="pp-stamp" aria-hidden="true">${icon(e.stamp === 'gold' ? 'star' : 'check', 13)}</span>` : ''}</span>
    <span class="pp-name">${esc(n)}</span>
    ${e.stamp === 'none' ? '' : `<span class="pp-dots" aria-hidden="true">${dot(e.name, 'Name it')}${dot(e.find, 'Find it')}</span>`}
  </button>`;
}

/**
 * The whole world's grid, built once: switching region only hides cards (`showRegion`), so
 * no card or image is made twice. Each region's order is the world's order filtered (see
 * `passportGrid`). With `limit`, only that many cards show (the strongest), with a button to
 * show the rest (`data-act="pp-all"`): 195 flags would make a profile very long.
 */
export function passportHtml(entries: PassportEntry[], region: RegionQuizId, limit = Infinity): string {
  const all = passportGrid(entries, 'world');
  const inside = regionIds(region);
  let shown = 0;
  const cards = all.map((e) => card(e, !inside.has(e.id) || shown++ >= limit)).join('');
  return `<div class="pp-grid">${cards}</div>${moreButton(inside.size, limit)}`;
}

const regionIds = (region: RegionQuizId) => new Set(regionPool(region).map((c) => c.id));
const moreButton = (total: number, limit: number) =>
  `<p class="pp-more"${total > limit ? '' : ' hidden'}><button type="button" class="btn secondary small" data-act="pp-all">Show all ${total}</button></p>`;

/** Shows one region's cards in a grid made by `passportHtml` (and its "Show all" button, if limited). */
export function showRegion(root: HTMLElement, region: RegionQuizId, limit = Infinity): void {
  const inside = regionIds(region);
  let shown = 0;
  root.querySelectorAll<HTMLElement>('.pp-card').forEach((c) => {
    c.hidden = !inside.has(c.dataset.country!) || shown++ >= limit;
  });
  const more = root.querySelector<HTMLElement>('.pp-more');
  if (more) {
    more.hidden = inside.size <= limit;
    more.querySelector('button')!.textContent = `Show all ${inside.size}`;
  }
  root.closest('dialog, section')?.querySelectorAll('[data-region]').forEach((b) => b.setAttribute('aria-checked', String((b as HTMLElement).dataset.region === region)));
}

/** Region chips with a ring for the share unlocked; a region fully unlocked goes gold. */
export function regionChips(entries: PassportEntry[], selected: RegionQuizId): string {
  return QUIZZES.map((q) => {
    const { unlocked, total } = regionProgress(entries, q.id);
    const done = unlocked === total;
    return `<button type="button" role="radio" class="quiz-chip pp-chip${done ? ' done' : ''}" data-region="${q.id}" aria-checked="${q.id === selected}"
      title="${q.name}: ${unlocked}/${total} unlocked" style="--tile-bg:${REGION_COLORS[q.id].bg};--ring:${REGION_COLORS[q.id].fg};--p:${(unlocked / total) * 100}%">
      <span class="quiz-chip-art">${regionIcon(q.id, 26)}</span><span class="quiz-chip-name">${q.name} <small>${unlocked}/${total}</small></span>
    </button>`;
  }).join('');
}

function skillRow(v: SkillView | null, label: string, ic: 'eye' | 'pin'): string {
  return `<li>
    <span class="pp-skill-ic">${icon(ic, 18)}</span>
    <span class="pp-skill-main"><b>${label}</b><span>${v ? `${LEVEL_NAMES[v.level]} · ${v.correct}/${v.attempts} right` : 'Not tried yet'}</span></span>
    ${levelBar(v)}
  </li>`;
}

/** One country, opened from the grid. */
export function passportDetail(e: PassportEntry): string {
  const c = BY_ID.get(e.id);
  const thisYear = new Date().getFullYear();
  const when = e.unlockedAt ? `Unlocked ${shortDate(new Date(e.unlockedAt).toISOString().slice(0, 10), thisYear)}` : STAMP_LABEL[e.stamp];
  return `<div class="pp-detail s-${e.stamp}">
    <span class="pp-big-flag">${flagImg(e.id, 'flag', false)}${
      e.stamp === 'stamped' || e.stamp === 'gold' ? `<span class="pp-stamp big" aria-hidden="true">${icon(e.stamp === 'gold' ? 'star' : 'check', 20)}</span>` : ''
    }</span>
    <h2>${esc(name(e.id))}</h2>
    <p class="muted pp-when">${esc(c?.subregion ?? '')} · ${when}</p>
    ${e.stamp === 'none' ? '' : `<p class="pp-hint">${icon('bulb', 18)}<span>${esc(hintFor(e.id))}</span></p>`}
    <ul class="pp-skills">${skillRow(e.name, 'Name it', 'eye')}${skillRow(e.find, 'Find it', 'pin')}</ul>
  </div>`;
}

/** Opens a country's detail in a small dialog (the sign-in dialog's look). */
export function openPassportDetail(e: PassportEntry): void {
  document.querySelector('dialog.pp-dlg')?.remove();
  const d = document.createElement('dialog');
  d.className = 'auth pp-dlg';
  d.setAttribute('aria-label', name(e.id));
  d.innerHTML = `<div class="auth-card" tabindex="-1">
    <button class="icon-btn auth-x" type="button" data-act="close" aria-label="Close">${icon('close', 22)}</button>
    ${passportDetail(e)}
  </div>`;
  document.body.appendChild(d);
  d.addEventListener('click', (ev) => {
    if (ev.target === d || (ev.target as HTMLElement).closest('[data-act=close]')) d.close();
  });
  d.addEventListener('close', () => d.remove());
  d.showModal();
  // Focus the card itself, not its close button: no stray focus ring after a tap.
  d.querySelector<HTMLElement>('.auth-card')!.focus({ preventScroll: true });
}
