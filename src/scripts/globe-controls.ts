/**
 * The globe tools (GameShell.astro): sound, the globe settings popover (borders, tiny-country
 * dots, idle spin, reset view) and, on wide screens, zoom and reset buttons.
 *
 * The buttons are in the page from the first paint and work while the globe is still
 * loading: settings are saved straight away and applied once `attachGlobe` is called.
 */
import type { GameGlobe } from '../lib/globe';
import { loadSettings, saveSettings, type Settings } from '../lib/settings';
import { isMuted, setMuted, sfx } from '../lib/sound';

let globe: GameGlobe | null = null;
const settings = loadSettings();

function apply(): void {
  if (!globe) return;
  globe.setDotsVisible(settings.dots);
  globe.setBordersVisible(settings.borders);
  globe.setSpinAllowed(settings.spin);
}

export function attachGlobe(g: GameGlobe): void {
  globe = g;
  apply();
}

function init(): void {
  const root = document.getElementById('globe-tools');
  if (!root) return;
  const panel = root.querySelector<HTMLElement>('.gt-panel')!;
  const gear = root.querySelector<HTMLButtonElement>('[data-act=settings]')!;
  const sound = root.querySelector<HTMLButtonElement>('[data-act=sound]')!;

  const showSound = () => {
    const on = !isMuted();
    sound.setAttribute('aria-pressed', String(on));
    sound.title = on ? 'Sound on' : 'Sound off';
  };
  showSound();

  for (const b of root.querySelectorAll<HTMLInputElement>('input[data-key]')) {
    const key = b.dataset.key as keyof Settings;
    b.checked = settings[key];
    b.addEventListener('change', () => {
      settings[key] = b.checked;
      saveSettings(settings);
      apply();
      sfx.tap();
    });
  }

  const open = (on: boolean) => {
    panel.hidden = !on;
    gear.setAttribute('aria-expanded', String(on));
  };

  root.addEventListener('click', (e) => {
    const name = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]')?.dataset.act;
    if (!name) return;
    if (name === 'sound') {
      setMuted(!isMuted());
      showSound();
      sfx.tap();
      return;
    }
    sfx.tap();
    if (name === 'settings') return open(Boolean(panel.hidden));
    if (!globe) return;
    if (name === 'in') globe.zoomBy(0.72);
    else if (name === 'out') globe.zoomBy(1.38);
    else if (name === 'home') {
      globe.recenter();
      open(false);
    }
  });

  // Close the popover on outside click or Escape.
  document.addEventListener('pointerdown', (e) => {
    if (!panel.hidden && !gear.parentElement!.contains(e.target as Node)) open(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) {
      open(false);
      gear.focus();
    }
  });
}

init();
