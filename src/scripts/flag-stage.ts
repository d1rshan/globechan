import type { CountryMeta } from '../lib/countries';
import { flagCell, flagUrl, preloadFlag } from '../lib/flags';
import type { GameGlobe } from '../lib/globe';
import { $, reducedMotion, replay } from './ui';

function promptUrl(country: CountryMeta): string {
  const code = country.iso2?.toLowerCase();
  return code === 'ch' || code === 'np' ? `/flag-it/${code}.svg` : flagUrl(country.id);
}

export function flagStageHtml(): string {
  return `<div class="fi-stage" id="fi-stage">
    <div class="fi-heading"><h2>Name this flag</h2></div>
    <div class="fi-scene">
      <img class="fi-host" src="/flag-it/host.webp" alt="" width="320" height="320" />
      <div class="fi-pennant" hidden>
        <img class="fi-cloth" alt="Flag to identify" draggable="false" />
      </div>
    </div>
    <span class="fi-loading">Get ready…</span>
  </div>`;
}

interface Flight {
  node: HTMLImageElement;
  frame: number;
  country: CountryMeta;
}

export class FlagStage {
  private readonly cloth: HTMLImageElement;
  private readonly host: HTMLImageElement;
  private readonly pennant: HTMLElement;
  private readonly status: HTMLElement;
  private readonly flights = new Set<Flight>();
  private celebrate = 0;

  constructor(private stage: HTMLElement, private globe: GameGlobe) {
    this.cloth = stage.querySelector('.fi-cloth')!;
    this.host = stage.querySelector('.fi-host')!;
    this.pennant = stage.querySelector('.fi-pennant')!;
    this.status = stage.querySelector('.fi-loading')!;
  }

  get ready(): boolean { return !this.pennant.hidden; }

  show(country?: CountryMeta, next?: CountryMeta): void {
    if (!country) return;
    const src = promptUrl(country);
    this.pennant.hidden = true;
    this.status.hidden = false;
    this.status.textContent = 'Loading flag…';
    this.cloth.src = src;
    const current = () => this.cloth.getAttribute('src') === src && this.stage.isConnected;
    void this.cloth.decode().then(() => {
      if (!current()) return;
      this.pennant.hidden = false;
      this.status.hidden = true;
    }, () => {
      if (current()) this.status.textContent = 'Flag unavailable';
    });
    if (next) {
      if (next.iso2 === 'CH' || next.iso2 === 'NP') new Image().src = promptUrl(next);
      else preloadFlag(next.id);
    }
  }

  wrong(): void { replay(this.stage, 'fi-wrong'); }

  correct(country: CountryMeta): void {
    const still = reducedMotion();
    const pov = this.globe.pointOfView();
    if (this.globe.angleFromView(country.lat, country.lng) > 28) {
      this.globe.flyTo(country.lat, country.lng, pov.altitude, still ? 1 : 570, false, 'out');
    }
    if (still) {
      this.plant(country);
      return;
    }
    replay(this.stage, 'fi-happy');
    clearTimeout(this.celebrate);
    this.host.src = '/flag-it/host-happy.webp';
    this.celebrate = window.setTimeout(() => (this.host.src = '/flag-it/host.webp'), 470);

    if (this.flights.size >= 3) this.land(this.flights.values().next().value!);
    const rect = this.cloth.getBoundingClientRect();
    const game = $('game');
    const box = game.getBoundingClientRect();
    const from = { x: rect.left + rect.width / 2 - box.left, y: rect.top + rect.height / 2 - box.top };
    const node = document.createElement('img');
    node.src = promptUrl(country);
    node.alt = '';
    node.className = 'fi-flight';
    node.style.width = `${Math.max(rect.width, rect.height, 28)}px`;
    game.appendChild(node);
    const flight = { node, frame: 0, country };
    this.flights.add(flight);
    const start = performance.now();
    let last = from;
    const step = (now: number) => {
      const elapsed = now - start;
      const point = this.globe.flagPoint(country.lat, country.lng);
      if (point) last = { x: point.x + 10, y: point.y - 22 };
      if (elapsed >= 650) return this.land(flight);
      const time = elapsed / 650;
      const ease = time * time * (3 - 2 * time);
      const x = from.x + (last.x - from.x) * ease;
      const y = from.y + (last.y - from.y) * ease - Math.sin(Math.PI * time) * 45;
      node.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${1 - 0.83 * ease})`;
      flight.frame = requestAnimationFrame(step);
    };
    step(start);
  }

  private plant(country: CountryMeta): void {
    const node = document.createElement('div');
    node.className = 'fi-post';
    node.hidden = true;
    node.setAttribute('aria-hidden', 'true');
    node.title = country.name;
    node.innerHTML = `<span class="fi-pin">${flagCell(country.id)}</span>`;
    this.globe.addFlagPost(country.lat, country.lng, node);
  }

  private land(flight: Flight): void {
    this.clear(flight);
    this.plant(flight.country);
  }

  private clear(flight: Flight): void {
    cancelAnimationFrame(flight.frame);
    flight.node.remove();
    this.flights.delete(flight);
  }

  landAll(): void {
    for (const flight of this.flights) this.land(flight);
    clearTimeout(this.celebrate);
  }

  reset(): void {
    for (const flight of this.flights) this.clear(flight);
    clearTimeout(this.celebrate);
    this.globe.clearFlagPosts();
  }
}
