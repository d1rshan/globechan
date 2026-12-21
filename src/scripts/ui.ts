import { icon } from '../lib/icons';

/** Small DOM helpers shared by the game modes: rendering the card, shakes, confetti, count-ups. */
export const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const fmt = (n: number) => n.toLocaleString('en-US');
export const isTouch = () => matchMedia('(pointer: coarse)').matches;
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const pick = <T>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

/**
 * Game buttons don't take focus from a click or tap: the answer box keeps it (and the phone
 * keyboard stays up), and no focus ring is left behind. Tab still reaches them. Enter presses
 * the card's main button (`[data-enter]`) whenever nothing else that takes keys is focused.
 */
export function gameButtons(root: HTMLElement): void {
  root.addEventListener('mousedown', (e) => {
    if ((e.target as HTMLElement).closest('button')) e.preventDefault();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.repeat || e.defaultPrevented) return;
    const active = document.activeElement;
    if (active && active !== document.body && active.matches('input, textarea, select, button, a, [contenteditable], dialog *')) return;
    const main = root.querySelector<HTMLButtonElement>('[data-enter]:not(:disabled)');
    if (!main) return;
    e.preventDefault();
    main.click();
  });
}

/** Swaps the card's content, with a soft springy pop unless `animate` is false. */
export function render(panel: HTMLElement, html: string, animate = true): void {
  panel.innerHTML = `<div class="panel-inner">${html}</div>`;
  if (!animate || reducedMotion()) return;
  panel.firstElementChild!.animate(
    [
      { opacity: 0, transform: 'translateY(10px) scale(0.97)' },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 380, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }
  );
}

/** Restarts a CSS class animation (shake, bump...) on an element. */
export function replay(el: HTMLElement, cls: string): void {
  el.classList.remove(cls);
  void el.offsetWidth; // restart the animation
  el.classList.add(cls);
}

export const shake = (el: HTMLElement) => replay(el, 'shake');

const CONFETTI = ['#3fbfae', '#7f93ff', '#3fcf8e', '#ffd66e', '#86c0e6', '#ff9a3d'];
/** Softer confetti for learn's moments: the palette's tints. */
export const PASTEL = ['#7fd8cb', '#aab6ff', '#9fdcb8', '#ffd66e', '#bfe0f5', '#ffc59a', '#c9c1ff'];

interface ConfettiOpts {
  /** Burst out in every direction from the middle of `from` (default: a fountain from its top). */
  burst?: boolean;
  colors?: string[];
}

/** A burst of confetti from `from`. Only transform and opacity animate; none with reduced motion. */
export function confetti(from: HTMLElement, count = 36, o: ConfettiOpts = {}): void {
  if (reducedMotion()) return;
  const layer = $('confetti');
  const r = from.getBoundingClientRect();
  const host = layer.getBoundingClientRect();
  const ox = r.left - host.left + r.width / 2;
  const oy = r.top - host.top + (o.burst ? r.height / 2 : 30);
  const colors = o.colors ?? CONFETTI;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    p.style.background = pick(colors);
    p.style.left = `${ox}px`;
    p.style.top = `${oy}px`;
    if (i % 3 === 0) p.style.borderRadius = '50%';
    else if (o.burst && i % 3 === 1) p.className = 'sq';
    layer.appendChild(p);
    const angle = o.burst ? (i / count) * Math.PI * 2 + Math.random() * 0.4 : -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const v = o.burst ? 110 + Math.random() * 150 : 160 + Math.random() * 220;
    // A burst starts at the card's edge, not under it.
    const start = o.burst ? Math.min(r.width, r.height) * 0.35 : 0;
    const sx = Math.cos(angle) * start;
    const sy = Math.sin(angle) * start;
    const dx = Math.cos(angle) * v;
    const dy = Math.sin(angle) * v;
    const spin = (Math.random() - 0.5) * 900;
    const fall = o.burst ? 140 : 260;
    p.animate(
      [
        { transform: `translate(${sx}px, ${sy}px) rotate(0) scale(0.6)`, opacity: 1 },
        { transform: `translate(${sx + dx * 0.7}px, ${sy + dy * 0.7}px) rotate(${spin / 2}deg) scale(1)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${sx + dx}px, ${sy + dy + fall}px) rotate(${spin}deg) scale(0.8)`, opacity: 0 },
      ],
      { duration: 1300 + Math.random() * 500, easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' }
    ).onfinish = () => p.remove();
  }
}

/** Rolls a number up smoothly. */
export function countUp(el: HTMLElement, from: number, to: number, ms = 700, suffix = ''): void {
  if (reducedMotion() || from === to) {
    el.textContent = fmt(to) + suffix;
    return;
  }
  const t0 = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - t0) / ms);
    const e = 1 - Math.pow(1 - t, 3);
    el.textContent = fmt(Math.round(from + (to - from) * e)) + suffix;
    if (t < 1 && el.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** A round's result line: badge, headline, detail and (optionally) the points won. */
export function verdict(kind: 'yay' | 'meh' | 'no', badge: string, title: string, sub: string, points?: number): string {
  return `<div class="verdict"><span class="badge ${kind === 'yay' ? '' : kind}">${badge}</span>
    <div><h2>${title}</h2><p class="muted" style="margin:2px 0 0">${sub}</p></div>
    ${points === undefined ? '' : `<span class="pts">+${fmt(points)}</span>`}</div>`;
}

/** Copies text, or shows it in a box to copy by hand when the clipboard is blocked. */
export async function copyText(text: string, btn: HTMLElement, toast: HTMLElement): Promise<void> {
  const label = btn.innerHTML;
  try {
    await navigator.clipboard.writeText(text);
    toast.textContent = '';
    btn.innerHTML = `${icon('check')} Copied`;
    setTimeout(() => (btn.innerHTML = label), 2000);
  } catch {
    toast.innerHTML = `<textarea readonly rows="6">${esc(text)}</textarea>`;
    toast.querySelector('textarea')?.select();
  }
}

/**
 * A player's picture or, without one, their initial in a circle.
 * account.ts swaps a picture that fails to load for the initial.
 */
export function avatar(username: string | null, url: string | null, cls = ''): string {
  const initial = esc((username?.[0] ?? '?').toUpperCase());
  return url
    ? `<img class="av ${cls}" src="${esc(url)}" alt="" referrerpolicy="no-referrer" loading="lazy" decoding="async" data-initial="${initial}" />`
    : `<span class="av av-letter ${cls}" aria-hidden="true">${initial}</span>`;
}

/** A player's profile page. */
export const profileUrl = (username: string) => `/u/${encodeURIComponent(username)}`;
