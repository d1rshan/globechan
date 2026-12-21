/**
 * Learn's big moments (docs/learn.md#passport): a country unlocked, stamped or gone gold shows
 * as a flag card in the middle of the globe's space, with pastel confetti and a sound, then
 * flies into the passport button. One at a time; a tap (or the next round) sends it on its way
 * at once, so it never holds up play. Styles: `.lr-moment` in LearnGame.astro.
 *
 * Only transform and opacity animate (Web Animations), so a moment never costs a layout.
 */
import { BY_ID } from '../lib/countries';
import { flagCell, flagImg } from '../lib/flags';
import { icon } from '../lib/icons';
import { sfx } from '../lib/sound';
import { $, PASTEL, confetti, esc, reducedMotion, replay } from './ui';

export interface Moment {
  kind: 'unlock' | 'stamp' | 'gold';
  id: string;
  /** The line under the name, e.g. "12 / 195 in your passport". */
  sub: string;
}

const TITLE = { unlock: 'Unlocked!', stamp: 'Stamped!', gold: 'Gold!' } as const;
/** How long a moment stays before flying off by itself. */
const HOLD_MS = { unlock: 1700, stamp: 2000, gold: 2300 } as const;
/** When the stamp lands (or the flag colours in), after the card starts popping in. */
const HIT_MS = 330;
const SPRING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

const queue: Moment[] = [];
let current: { el: HTMLElement; leave: (fast: boolean) => void } | null = null;

export function showMoment(m: Moment): void {
  queue.push(m);
  if (!current) next();
}

/** The next round is starting: the moment on screen goes now and any waiting are dropped (the summary lists them). */
export function hurryMoments(): void {
  queue.length = 0;
  current?.leave(true);
}

function next(): void {
  const m = queue.shift();
  if (!m) return;
  const layer = $('lr-moments');
  const calm = reducedMotion();
  const name = BY_ID.get(m.id)?.name ?? m.id;
  const el = document.createElement('div');
  el.className = `lr-moment k-${m.kind}`;
  el.setAttribute('role', 'status');
  el.innerHTML = `<div class="mo-glow" aria-hidden="true"></div>
    <button type="button" class="mo-card" aria-label="${esc(name)}: ${TITLE[m.kind]} Tap to close">
      <span class="mo-flag">${flagImg(m.id, 'flag', false)}${m.kind === 'unlock' && !calm ? flagCell(m.id, true, 'mo-grey') : ''}${
        m.kind === 'unlock' ? '' : `<span class="pp-stamp big${m.kind === 'gold' ? ' gold' : ''}">${icon(m.kind === 'gold' ? 'star' : 'check', 20)}</span>`
      }${m.kind === 'gold' ? '<i class="mo-shine"></i>' : ''}</span>
      <b class="mo-title">${TITLE[m.kind]}</b>
      <span class="mo-name">${esc(name)}</span>
      <span class="mo-sub">${esc(m.sub)}</span>
    </button>`;
  layer.appendChild(el);
  const card = el.querySelector<HTMLElement>('.mo-card')!;
  const anims: Animation[] = [];
  const timers: number[] = [];
  const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));

  if (calm) {
    anims.push(el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'both' }));
  } else {
    anims.push(
      card.animate(
        [
          { transform: 'scale(0.3) rotate(-8deg)', opacity: 0 },
          { transform: 'scale(1.08) rotate(2deg)', opacity: 1, offset: 0.6 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 480, easing: SPRING, fill: 'both' }
      ),
      el.querySelector('.mo-glow')!.animate([{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'scale(1)' }], {
        duration: 500,
        easing: 'ease-out',
        fill: 'both',
      })
    );
  }
  sfx.swell();
  later(calm ? 0 : HIT_MS, () => {
    if (m.kind === 'unlock') sfx.unlock();
    else if (m.kind === 'stamp') sfx.stamp();
    else sfx.gold();
    if (calm) return;
    // The hit: the flag colours in, or the stamp thumps down and the card gives a little.
    const grey = el.querySelector<HTMLElement>('.mo-grey');
    grey?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: 'ease-out', fill: 'forwards' });
    const stamp = el.querySelector<HTMLElement>('.pp-stamp');
    stamp?.animate(
      [
        { transform: 'scale(2.6) rotate(-30deg)', opacity: 0 },
        { transform: 'scale(0.9) rotate(-8deg)', opacity: 1, offset: 0.7 },
        { transform: 'rotate(-12deg)', opacity: 1 },
      ],
      { duration: 320, easing: 'cubic-bezier(0.5, 0, 0.75, 0)', fill: 'backwards' }
    );
    if (stamp) card.animate([{ transform: 'none' }, { transform: 'scale(0.95, 0.92)', offset: 0.3 }, { transform: 'none' }], { duration: 320, delay: 220, easing: SPRING });
    el.querySelector('.mo-shine')?.animate([{ transform: 'translateX(-130%) skewX(-20deg)' }, { transform: 'translateX(230%) skewX(-20deg)' }], {
      duration: 900,
      delay: 250,
      easing: 'ease-in-out',
      iterations: 2,
    });
    const colors = m.kind === 'gold' ? ['#ffd66e', '#f2c04a', '#ffe9a8', '#fff3cf', '#aab6ff'] : PASTEL;
    confetti(card, m.kind === 'unlock' ? 26 : 34, { burst: true, colors });
  });

  let gone = false;
  const leave = (fast: boolean) => {
    if (gone) return;
    gone = true;
    timers.forEach(clearTimeout);
    const done = () => {
      el.remove();
      current = null;
      next();
    };
    const pass = document.getElementById('lr-pass');
    const target = pass?.getBoundingClientRect();
    if (calm || !target || !target.width) {
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fast ? 120 : 250, fill: 'forwards' }).onfinish = done;
      return;
    }
    // Into the passport button: the card shrinks onto it, then the button bumps.
    const from = card.getBoundingClientRect();
    const dx = target.left + target.width / 2 - (from.left + from.width / 2);
    const dy = target.top + target.height / 2 - (from.top + from.height / 2);
    anims.forEach((a) => a.cancel());
    el.querySelector<HTMLElement>('.mo-glow')!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
    card.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: `translate(${dx * 0.1}px, ${dy * 0.1 - 16}px) scale(0.9)`, opacity: 1, offset: 0.25 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.12)`, opacity: 0.4 },
      ],
      { duration: fast ? 320 : 560, easing: 'cubic-bezier(0.55, 0, 0.75, 0.2)', fill: 'forwards' }
    ).onfinish = () => {
      if (pass) replay(pass, 'bump');
      sfx.collect();
      done();
    };
  };
  card.addEventListener('click', () => leave(false));
  later(HOLD_MS[m.kind] + (calm ? 0 : HIT_MS), () => leave(false));
  current = { el, leave };
}
