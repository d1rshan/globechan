/**
 * Starts the globe for a game page: loads it, hooks up the globe tools, fades out the
 * loader, and keeps the globe centred in the space the header and the card leave free.
 *
 * Also keeps the page fitted to the visible screen on phones: when the keyboard opens,
 * the page shrinks above it (iOS doesn't resize the layout for the keyboard, so this uses
 * visualViewport), the header steps aside, and the globe slides into the space left.
 */
import type { GameGlobe, Insets } from '../lib/globe';
import { loadLand } from '../lib/globe-data';
import { attachGlobe } from './globe-controls';
import { $ } from './ui';

let globe: GameGlobe | null = null;
const WIDE = matchMedia('(min-width: 900px)');

export function bootGlobe(devHook: Record<string, unknown> = {}): Promise<GameGlobe | null> {
  // The map data and land mesh first, so they load and build while three.js downloads.
  void loadLand().catch(() => {});
  fitViewport();
  trackBand();
  foldable();
  return import('../lib/globe')
    .then(({ GameGlobe }) => GameGlobe.create($('globe')))
    .then((g) => {
      globe = g;
      attachGlobe(g);
      measure();
      // A long press on a phone would otherwise open the context menu / callout over the globe.
      $('globe').addEventListener('contextmenu', (e) => e.preventDefault());
      const loading = $('loading');
      // Pin it where it is while it fades, so a new card (results) can't nudge it.
      const r = loading.getBoundingClientRect();
      const host = $('game').getBoundingClientRect();
      Object.assign(loading.style, { top: `${r.top - host.top}px`, bottom: 'auto', height: `${r.height}px` });
      loading.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-out' }).onfinish = () =>
        loading.remove();
      // Dev-only hook for browser tests; stripped from production builds.
      if (import.meta.env.DEV) Object.assign(window, { __globechan: { globe: g, ...devHook } });
      return g;
    })
    .catch((err) => {
      console.error(err);
      $('loading').innerHTML =
        '<p class="fun">Oh no, the globe couldn’t start<br><span style="font-size:.9rem">It needs WebGL: try another browser or turn on hardware acceleration.</span></p>';
      return null;
    });
}

// --- the globe's free space ----------------------------------------------------------

// Measured straight away (not in a frame callback): called from a ResizeObserver, that
// lands between layout and paint, so the loader and countdown never show a frame late.
function measure(): void {
  const game = $('game');
  const g = game.getBoundingClientRect();
  const panel = $('panel');
  const p = panel.getBoundingClientRect();
  const header = document.querySelector<HTMLElement>('.site-header');
  const kb = document.body.classList.contains('kb');
  const headerH = header && !kb ? header.getBoundingClientRect().bottom - g.top : 0;
  const cardShown = p.height > 0;
  const insets: Insets = WIDE.matches
    ? // Desktop: card on the left, globe tools on the right.
      { top: headerH, bottom: 0, left: cardShown ? p.right - g.left + 16 : 0, right: 84 }
    : // Phones: card along the bottom.
      { top: headerH + 4, bottom: cardShown ? g.bottom - p.top + 8 : 0, left: 0, right: 0 };
  game.style.setProperty('--band-top', `${insets.top}px`);
  game.style.setProperty('--band-bottom', `${insets.bottom}px`);
  game.style.setProperty('--band-left', `${insets.left}px`);
  game.style.setProperty('--band-right', `${insets.right}px`);
  globe?.setInsets(insets);
}

function trackBand(): void {
  // The page's own first-paint watcher (GameShell.astro) hands over to this one.
  (window as { __bandWatch?: ResizeObserver }).__bandWatch?.disconnect();
  const ro = new ResizeObserver(measure);
  ro.observe($('panel'));
  ro.observe($('game'));
  WIDE.addEventListener('change', measure);
  measure();
}

// --- phones: keyboard and the visible viewport -----------------------------------------

/** Tallest the visible viewport has been at this width: the screen without a keyboard. */
let fullH = 0;
let fullW = 0;

function fitViewport(): void {
  const vv = window.visualViewport;
  const rootStyle = document.documentElement.style;
  const sync = () => {
    const h = vv ? vv.height : window.innerHeight;
    const w = vv ? vv.width : window.innerWidth;
    if (Math.abs(w - fullW) > 2) {
      fullW = w;
      fullH = 0;
    }
    fullH = Math.max(fullH, h);
    rootStyle.setProperty('--app-h', `${Math.round(h)}px`);
    // iOS pans the page up to show a focused field; follow it so nothing is cut off.
    rootStyle.setProperty('--app-top', `${Math.round(vv?.offsetTop ?? 0)}px`);
    const typing = document.activeElement instanceof HTMLInputElement;
    const kb = typing && fullH - h > 120;
    if (document.body.classList.contains('kb') !== kb) document.body.classList.toggle('kb', kb);
    measure();
  };
  vv?.addEventListener('resize', sync);
  vv?.addEventListener('scroll', sync);
  window.addEventListener('resize', sync);
  document.addEventListener('focusin', () => setTimeout(sync, 60));
  document.addEventListener('focusout', () => setTimeout(sync, 60));
  sync();
}

// --- phones: fold the card away to look around ------------------------------------------

function foldable(): void {
  const panel = $('panel');
  const grabber = $<HTMLButtonElement>('grabber');
  const set = (folded: boolean) => {
    panel.classList.toggle('folded', folded);
    grabber.setAttribute('aria-expanded', String(!folded));
    grabber.setAttribute('aria-label', folded ? 'Show the card' : 'Fold the card away');
  };
  // A tap toggles; a swipe up or down on the handle works too.
  let y0: number | null = null;
  let swiped = false;
  grabber.addEventListener('click', () => {
    if (swiped) swiped = false;
    else set(!panel.classList.contains('folded'));
  });
  grabber.addEventListener('pointerdown', (e) => (y0 = e.clientY));
  grabber.addEventListener('pointerup', (e) => {
    if (y0 === null) return;
    const dy = e.clientY - y0;
    y0 = null;
    if (Math.abs(dy) > 24) {
      swiped = true;
      set(dy > 0);
    }
  });
  // New content (next round, results) always unfolds the card.
  new MutationObserver(() => set(false)).observe($('panel-body'), { childList: true });
}
