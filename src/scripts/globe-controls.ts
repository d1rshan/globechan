/**
 * Floating globe buttons (zoom in / out, reset view) and the settings popover
 * (tiny-country indicators, borders, idle spin). Sound has its own button in the header.
 */
import type { GameGlobe } from '../lib/globe';
import { loadSettings, saveSettings, type Settings } from '../lib/settings';
import { sfx } from '../lib/sound';

const TOGGLES: { key: keyof Settings; label: string; hint: string }[] = [
  { key: 'dots', label: 'Tiny-country indicators', hint: 'Mark very small countries with a dot' },
  { key: 'borders', label: 'Borders', hint: 'White lines between countries' },
  { key: 'spin', label: 'Idle spin', hint: 'Slowly turn the globe when you’re not playing' },
];

/** Simple rounded line icons, drawn in the current text colour. */
const svg = (d: string) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  minus: svg('<path d="M5 12h14"/>'),
  // Counter-clockwise arrow: "reset the view".
  reset: svg('<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4v4.5H8"/>'),
  gear: svg(
    '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'
  ),
};

export function initGlobeControls(globe: GameGlobe): void {
  const root = document.getElementById('globe-controls');
  if (!root) return;
  const settings = loadSettings();
  const apply = () => {
    globe.setDotsVisible(settings.dots);
    globe.setBordersVisible(settings.borders);
    globe.setSpinAllowed(settings.spin);
  };
  apply();

  // Zoom and reset: their own buttons on wide screens; on phones they live inside the
  // settings menu, so only one button sits on the globe.
  const viewButtons = `
    <button class="gc-btn" data-act="in" type="button" aria-label="Zoom in" title="Zoom in">${ICON.plus}</button>
    <button class="gc-btn" data-act="out" type="button" aria-label="Zoom out" title="Zoom out">${ICON.minus}</button>
    <button class="gc-btn" data-act="home" type="button" aria-label="Reset view" title="Reset view">${ICON.reset}</button>`;

  root.innerHTML = `
    <div class="gc-view-btns">${viewButtons}</div>
    <button class="gc-btn" data-act="settings" type="button" aria-label="Globe settings" title="Settings"
      aria-expanded="false" aria-controls="gc-panel">${ICON.gear}</button>
    <div class="gc-panel" id="gc-panel" role="dialog" aria-label="Globe settings" hidden>
      <div class="gc-panel-view">${viewButtons}</div>
      <h3>Globe settings</h3>
      ${TOGGLES.map(
        (t) => `<label class="gc-row" title="${t.hint}">
          <span><b>${t.label}</b><small>${t.hint}</small></span>
          <input type="checkbox" role="switch" data-key="${t.key}" />
          <i class="switch" aria-hidden="true"></i>
        </label>`
      ).join('')}
    </div>`;

  const panel = root.querySelector<HTMLElement>('.gc-panel')!;
  const gear = root.querySelector<HTMLButtonElement>('[data-act="settings"]')!;
  const boxes = [...root.querySelectorAll<HTMLInputElement>('input[data-key]')];
  const paint = () => {
    for (const b of boxes) b.checked = settings[b.dataset.key as keyof Settings];
  };
  paint();

  const open = (on: boolean) => {
    panel.hidden = !on;
    gear.setAttribute('aria-expanded', String(on));
    gear.classList.toggle('on', on);
  };

  root.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]');
    if (!btn) return;
    sfx.tap();
    const act = btn.dataset.act;
    if (act === 'in') globe.zoomBy(0.72);
    else if (act === 'out') globe.zoomBy(1.38);
    else if (act === 'home') globe.recenter();
    else if (act === 'settings') open(gear.getAttribute('aria-expanded') !== 'true');
  });

  for (const b of boxes) {
    b.addEventListener('change', () => {
      settings[b.dataset.key as keyof Settings] = b.checked;
      saveSettings(settings);
      apply();
      sfx.tap();
    });
  }

  // Close the popover on outside click or Escape.
  document.addEventListener('pointerdown', (e) => {
    if (!panel.hidden && !root.contains(e.target as Node)) open(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) {
      open(false);
      gear.focus();
    }
  });

  root.hidden = false;
}
