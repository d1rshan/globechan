/**
 * The header's settings menu (sound, tiny-country indicators, borders, idle spin, reset view)
 * and, on wide screens, the floating zoom / reset buttons.
 */
import type { GameGlobe } from '../lib/globe';
import { loadSettings, saveSettings, type Settings } from '../lib/settings';
import { isMuted, setMuted, sfx } from '../lib/sound';

const TOGGLES: { key: keyof Settings; label: string; hint: string }[] = [
  { key: 'dots', label: 'Tiny-country dots', hint: 'Mark very small countries with a dot' },
  { key: 'borders', label: 'Borders', hint: 'White lines between countries' },
  { key: 'spin', label: 'Idle spin', hint: 'Slowly turn the globe when you’re not playing' },
];

/** Simple rounded line icons, drawn in the current text colour. */
const svg = (d: string) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  sound: svg('<path d="M4 9h3.5L12 5v14l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>'),
  // A ringed dot, like the marker on a tiny country.
  dots: svg('<circle cx="12" cy="12" r="3" fill="currentColor"/><circle cx="12" cy="12" r="8.5"/>'),
  borders: svg('<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14m6-12v14"/>'),
  spin: svg('<circle cx="12" cy="12" r="6"/><path d="M3 15c-2 3 4 3 10 .5S23 8 21 7"/>'),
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
  const menu = document.getElementById('settings');
  if (!root || !menu) return;
  const settings = loadSettings();
  const apply = () => {
    globe.setDotsVisible(settings.dots);
    globe.setBordersVisible(settings.borders);
    globe.setSpinAllowed(settings.spin);
  };
  apply();

  // Zoom and reset float over the globe on wide screens only: phones pinch to zoom,
  // and have reset in the menu.
  root.innerHTML = `
    <button class="gc-btn" data-act="in" type="button" aria-label="Zoom in" title="Zoom in">${ICON.plus}</button>
    <button class="gc-btn" data-act="out" type="button" aria-label="Zoom out" title="Zoom out">${ICON.minus}</button>
    <button class="gc-btn" data-act="home" type="button" aria-label="Reset view" title="Reset view">${ICON.reset}</button>`;

  const tile = (icon: keyof typeof ICON) => `<span class="gc-icon ${icon}">${ICON[icon]}</span>`;
  const row = (key: keyof Settings | 'sound', label: string, hint: string) =>
    `<label class="gc-row" title="${hint}">
      ${tile(key)}
      <span>${label}</span>
      <input type="checkbox" role="switch" data-key="${key}" />
      <i class="switch" aria-hidden="true"></i>
    </label>`;
  menu.innerHTML = `
    <button class="settings-toggle" type="button" aria-label="Settings" title="Settings"
      aria-expanded="false" aria-controls="gc-panel">${ICON.gear}</button>
    <div class="gc-panel" id="gc-panel" role="dialog" aria-label="Settings" hidden>
      ${row('sound', 'Sounds', 'Sound effects')}
      ${TOGGLES.map((t) => row(t.key, t.label, t.hint)).join('')}
      <button class="gc-row gc-reset" data-act="home" type="button">${tile('reset')} Reset view</button>
    </div>`;

  const panel = menu.querySelector<HTMLElement>('.gc-panel')!;
  const gear = menu.querySelector<HTMLButtonElement>('.settings-toggle')!;
  const boxes = [...menu.querySelectorAll<HTMLInputElement>('input[data-key]')];
  for (const b of boxes) {
    const key = b.dataset.key as keyof Settings | 'sound';
    b.checked = key === 'sound' ? !isMuted() : settings[key];
    b.addEventListener('change', () => {
      if (key === 'sound') setMuted(!b.checked);
      else {
        settings[key] = b.checked;
        saveSettings(settings);
        apply();
      }
      sfx.tap();
    });
  }

  const open = (on: boolean) => {
    panel.hidden = !on;
    gear.setAttribute('aria-expanded', String(on));
    gear.classList.toggle('on', on);
  };
  gear.addEventListener('click', () => {
    sfx.tap();
    open(gear.getAttribute('aria-expanded') !== 'true');
  });

  const act = (e: Event) => {
    const name = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]')?.dataset.act;
    if (!name) return;
    sfx.tap();
    if (name === 'in') globe.zoomBy(0.72);
    else if (name === 'out') globe.zoomBy(1.38);
    else {
      globe.recenter();
      open(false);
    }
  };
  root.addEventListener('click', act);
  panel.addEventListener('click', act);

  // Close the popover on outside click or Escape.
  document.addEventListener('pointerdown', (e) => {
    if (!panel.hidden && !menu.contains(e.target as Node)) open(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) {
      open(false);
      gear.focus();
    }
  });

  root.hidden = false;
}
