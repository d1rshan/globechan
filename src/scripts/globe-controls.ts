/**
 * Floating globe buttons (zoom in / out, re-center) and the settings popover
 * (small-country dots, borders, idle spin, sound).
 */
import type { GameGlobe } from '../lib/globe';
import { loadSettings, saveSettings, type Settings } from '../lib/settings';
import { isMuted, setMuted, sfx } from '../lib/sound';

const TOGGLES: { key: keyof Settings | 'sound'; label: string; hint: string }[] = [
  { key: 'dots', label: 'Tiny-country dots', hint: 'Mark very small countries with a dot' },
  { key: 'borders', label: 'Borders', hint: 'White lines between countries' },
  { key: 'spin', label: 'Idle spin', hint: 'Slowly turn the globe when you’re not playing' },
  { key: 'sound', label: 'Sound effects', hint: 'Little clicks and chimes' },
];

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

  root.innerHTML = `
    <button class="gc-btn" data-act="in" type="button" aria-label="Zoom in" title="Zoom in">+</button>
    <button class="gc-btn" data-act="out" type="button" aria-label="Zoom out" title="Zoom out">−</button>
    <button class="gc-btn" data-act="home" type="button" aria-label="Re-center the globe" title="Re-center">◎</button>
    <button class="gc-btn" data-act="settings" type="button" aria-label="Globe settings" title="Settings"
      aria-expanded="false" aria-controls="gc-panel">⚙</button>
    <div class="gc-panel" id="gc-panel" role="dialog" aria-label="Globe settings" hidden>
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
    for (const b of boxes) {
      const k = b.dataset.key as keyof Settings | 'sound';
      b.checked = k === 'sound' ? !isMuted() : settings[k];
    }
  };
  paint();
  window.addEventListener('geo-sound', paint);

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
      const k = b.dataset.key as keyof Settings | 'sound';
      if (k === 'sound') setMuted(!b.checked);
      else {
        settings[k] = b.checked;
        saveSettings(settings);
        apply();
      }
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
