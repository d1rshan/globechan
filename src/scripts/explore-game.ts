/**
 * Explore's page: loads the country, then shows what's in reach, the story cards, the list of
 * things to find and the minimap. The world itself is src/explore/engine/world.ts.
 */
import { loadCountry } from '../explore/countries';
import type { ExploreWorld, InReach } from '../explore/engine/world';
import type { Mover } from '../explore/kit/mover';
import type { Exhibit, ExhibitKind } from '../explore/types';
import { foundIn, saveFound } from '../lib/explore-storage';
import { icon } from '../lib/icons';
import { isMuted, setMuted, sfx } from '../lib/sound';
import { exhibitCard, photoFigure } from './exhibit-card';
import { exhibitPhoto, photoReference } from './exhibit-photo';
import { $, confetti, isTouch, reducedMotion, render, replay } from './ui';

const root = $('explore');
const card = $('xp-card');
const list = $<HTMLDialogElement>('xp-list');
const action = $<HTMLButtonElement>('xp-action');
const hop = $<HTMLButtonElement>('xp-hop');
const start = $<HTMLButtonElement>('xp-start');
const startLabel = $('xp-start-label');
const count = $('xp-count');
const minimap = $<HTMLCanvasElement>('xp-map');
const sound = $('xp-sound');
let game: ExploreWorld | null = null;
let found = new Set<string>();

const showSound = () => {
  sound.innerHTML = icon(isMuted() ? 'mute' : 'sound', 21);
  sound.setAttribute('aria-pressed', String(!isMuted()));
};
showSound();
sound.addEventListener('click', () => {
  setMuted(!isMuted());
  sfx.tap();
});
window.addEventListener('globechan-sound', showSound);

function refresh(): void {
  const rows = [...list.querySelectorAll<HTMLElement>('[data-exhibit]')];
  let n = 0;
  for (const row of rows) {
    const has = found.has(row.dataset.exhibit!);
    row.classList.toggle('found', has);
    if (has) n++;
  }
  count.textContent = `${n}/${rows.length}`;
}

/** The world waits while something is open over it. */
function pause(on: boolean): void {
  if (!game) return;
  game.controls.enabled = !on;
  if (on) {
    game.controls.release();
    game.controls.free();
  } else game.controls.capture();
  root.classList.toggle('busy', on);
}

/** Exhibits that have already chimed as they came in reach. */
const greeted = new Set<string>();

function showReach(r: InReach): void {
  action.hidden = !r;
  if (r?.kind === 'look' && !found.has(r.exhibit.id) && !greeted.has(r.exhibit.id)) {
    greeted.add(r.exhibit.id);
    if (game?.controls.enabled) sfx.near();
  }
  if (!r) return;
  const [ic, text] =
    r.kind === 'look' ? (['eye', r.exhibit.title] as const) : r.kind === 'ride' ? (['car', `Ride the ${r.mover.name}`] as const) : (['back', 'Hop off'] as const);
  action.classList.toggle('secondary', r.kind === 'leave');
  action.innerHTML = `${icon(ic, 20)} <span></span>${isTouch() ? '' : '<kbd>E</kbd>'}`;
  action.querySelector('span')!.textContent = text;
  if (!reducedMotion() && r.kind !== 'leave') replay(action, 'pop');
}

function open(e: Exhibit): void {
  const isNew = !found.has(e.id);
  pause(true);
  card.hidden = false;
  render(card, `${exhibitCard(e, isNew, root.dataset.country)}<div class="xp-foot"><button class="btn" type="button" data-close>${isNew ? 'Keep exploring' : 'Close'}</button></div>`);
  showPhoto(card);
  card.scrollTop = 0;
  // The card itself, not its button: no stray focus ring.
  card.focus({ preventScroll: true });
  if (!isNew) return sfx.cardOpen();
  found.add(e.id);
  saveFound(game!.world.id, found);
  game!.markFound(e.id);
  refresh();
  replay($('xp-found'), 'pop');
  if (found.size >= game!.world.exhibits.length) {
    sfx.allFound();
    confetti(card, 70);
  } else {
    sfx.unlock();
    confetti(card, 22);
  }
}

function close(): void {
  if (card.hidden) return;
  card.hidden = true;
  pause(false);
  sfx.cardClose();
}

function act(): void {
  const r = game?.inReach;
  if (!r || !card.hidden) return;
  if (r.kind === 'look') return open(r.exhibit);
  // The world plays getting on and off, in the ride's own voice.
  game!.toggleRide();
}

/** Phones: the hop button is a horn on a ride. */
function showHop(ride: Mover | null): void {
  hop.innerHTML = icon(ride ? 'horn' : 'hop', 36);
  hop.setAttribute('aria-label', ride ? 'Horn' : 'Hop');
}
showHop(null);
// On the way down, not on release: a hop is all about timing.
hop.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  game?.controls.hop();
});

action.addEventListener('click', () => {
  // Keep the keys going to the world, not the button.
  action.blur();
  act();
});
card.addEventListener('click', (e) => (e.target as HTMLElement).closest('[data-close]') && close());
window.addEventListener('keydown', (e) => {
  if (card.hidden || list.open || e.repeat || (e.key !== 'Escape' && e.key !== 'Enter' && e.code !== 'KeyE')) return;
  if (e.key === 'Enter' && (e.target as HTMLElement).closest('a, button')) return;
  e.preventDefault();
  // Or the same press would open the card again.
  e.stopImmediatePropagation();
  close();
});

// A photo that can't load goes, credit and all, and leaves a card without one. (Errors don't bubble: caught on the way down.)
root.addEventListener('error', (e) => (e.target as HTMLElement).closest('.xp-photo')?.remove(), true);

function showPhoto(story: HTMLElement): void {
  const slot = story.querySelector<HTMLElement>('[data-photo-reference]');
  if (!slot || slot.dataset.requested) return;
  const reference = photoReference(root.dataset.country!, slot.dataset.photoReference!);
  if (!reference) return;
  slot.dataset.requested = 'yes';
  void exhibitPhoto(reference).then((photo) => {
    if (!photo) {
      delete slot.dataset.requested;
      return;
    }
    if (!slot.isConnected) return;
    render(slot, photoFigure(photo, slot.dataset.photoKind as ExhibitKind));
    slot.hidden = false;
  });
}

$('xp-found').addEventListener('click', () => {
  close();
  pause(true);
  list.showModal();
  for (const row of list.querySelectorAll<HTMLElement>('details[open]')) showPhoto(row);
  list.querySelector<HTMLElement>('.xp-list-in')!.focus({ preventScroll: true });
  sfx.tap();
});
list.addEventListener('toggle', ({ target }) => {
  if (list.open && target instanceof HTMLDetailsElement && target.open) showPhoto(target);
}, true);
list.addEventListener('click', (e) => (e.target === list || (e.target as HTMLElement).closest('[data-close]')) && list.close());
// CSS keeps the mouse off a story that isn't found yet; this is for the keyboard.
list.addEventListener('click', (e) => {
  const row = (e.target as HTMLElement).closest('details');
  if (row && !row.classList.contains('found') && !list.classList.contains('all')) e.preventDefault();
});
list.addEventListener('close', () => {
  sfx.cardClose();
  if (root.classList.contains('started')) pause(false);
});

function drawMap(): void {
  const ctx = minimap.getContext('2d')!;
  const s = minimap.width;
  const dot = (x: number, y: number, r: number, color: string) => {
    ctx.beginPath();
    ctx.arc(x * s, y * s, r * s, 0, 7);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = s * 0.012;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  };
  const draw = () => {
    ctx.clearRect(0, 0, s, s);
    ctx.drawImage(game!.map.image, 0, 0, s, s);
    for (const e of game!.world.exhibits) dot(...game!.map.spot(e.at), 0.026, found.has(e.id) ? '#3fcf8e' : '#ff9a3d');
    const p = game!.position;
    const [x, y] = game!.map.spot([p.x, p.z]);
    ctx.save();
    ctx.translate(x * s, y * s);
    ctx.rotate(Math.PI - p.yaw);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(0, -0.062);
    ctx.lineTo(0.044, 0.045);
    ctx.lineTo(0, 0.022);
    ctx.lineTo(-0.044, 0.045);
    ctx.closePath();
    ctx.fillStyle = '#34405a';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 0.016;
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  };
  draw();
  setInterval(() => !document.hidden && draw(), 120);
}

start.addEventListener('click', () => {
  $('xp-intro').hidden = true;
  root.classList.add('started');
  sfx.swoosh();
  pause(false);
});

async function boot(): Promise<void> {
  try {
    const [{ world, own }, { ExploreWorld }] = await Promise.all([loadCountry(root.dataset.country!), import('../explore/engine/world')]);
    found = foundIn(world.id);
    refresh();
    game = new ExploreWorld(
      world,
      own,
      { onReach: showReach, onAction: act, onRide: showHop },
      { view: $('xp-view'), pad: $('xp-pad'), found, light: isTouch(), still: reducedMotion() }
    );
    if (import.meta.env.DEV) Object.assign(window, { __explore: game });
    drawMap();
    start.disabled = false;
    startLabel.textContent = 'Start exploring';
  } catch (err) {
    console.error(err);
    // No WebGL, or a failed download: the stories are still worth a read.
    startLabel.textContent = 'The 3D world couldn’t load';
    list.classList.add('all');
  }
}
void boot();
