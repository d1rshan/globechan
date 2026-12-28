import { Mesh, OrthographicCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { lightUp, modelMaterial } from '../explore/engine/light';
import { stand } from '../explore/engine/movement';
import { MoverView } from '../explore/engine/mover';
import { TRAVELLER } from '../explore/kit/traveller';
import type { CountryMeta } from '../lib/countries';
import type { GameGlobe } from '../lib/globe';
import { FlagModel } from './flag-model';
import { $, reducedMotion, replay } from './ui';

function promptUrl(country: CountryMeta): string {
  return `/flag-it/flags/${country.iso2?.toLowerCase()}.webp`;
}

export function flagStageHtml(): string {
  return `<div class="fi-stage" id="fi-stage">
    <h2>Name this flag</h2>
    <div class="fi-scene" role="img" aria-label="Flag to identify"></div>
    <span class="fi-loading" hidden></span>
  </div>`;
}

interface Flight {
  node: HTMLCanvasElement;
  model: FlagModel;
  image: HTMLImageElement;
  country: CountryMeta;
  start: number;
  x: number;
  y: number;
  size: number;
}

export class FlagStage {
  private readonly host = new MoverView(TRAVELLER, stand(), modelMaterial(), true);
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 30);
  private readonly renderer = new WebGLRenderer({ alpha: true, antialias: true });
  private readonly flights = new Set<Flight>();
  private readonly sceneBox: HTMLElement;
  private readonly status: HTMLElement;
  private readonly resize: ResizeObserver;
  private image?: HTMLImageElement;
  private first?: HTMLImageElement;
  private reachAt = Infinity;
  private liftAt = Infinity;
  private model?: FlagModel;
  private celebrate = -1000;
  private frame = 0;
  private last = -Infinity;
  private disposed = false;
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)');
  private refresh = () => this.draw(performance.now());

  constructor(private stage: HTMLElement, private globe: GameGlobe) {
    this.status = stage.querySelector('.fi-loading')!;
    this.sceneBox = stage.querySelector('.fi-scene')!;
    this.sceneBox.append(this.renderer.domElement);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    lightUp(this.scene, this.renderer, true, 3);
    this.renderer.shadowMap.enabled = false;
    this.host.part('stick').visible = false;
    this.scene.add(this.host.group);
    this.camera.position.z = 8;
    this.resize = new ResizeObserver(() => {
      this.renderer.setSize(this.sceneBox.clientWidth, this.sceneBox.clientHeight, false);
      this.draw(performance.now());
    });
    this.resize.observe(this.sceneBox);
    this.motion.addEventListener('change', this.refresh);
  }

  get ready(): boolean { return !!this.model; }

  // Warm the first texture during the lights, but leave it out of the scene until Go.
  prepare(country: CountryMeta): void {
    this.first = new Image();
    this.first.src = promptUrl(country);
  }

  reach(): void {
    this.reachAt = performance.now();
  }

  show(country?: CountryMeta, next?: CountryMeta): void {
    if (!country) return;
    this.model?.removeFromParent();
    this.model?.dispose();
    this.model = undefined;
    const first = this.first;
    this.first = undefined;
    this.status.hidden = true;
    const image = this.image = first ?? new Image();
    if (!first) image.src = promptUrl(country);
    const current = () => this.image === image && !this.disposed;
    void image.decode().then(() => {
      if (!current()) return;
      if (this.liftAt === Infinity) this.liftAt = performance.now();
      this.model = new FlagModel(image);
      this.scene.add(this.model);
      this.status.hidden = true;
      this.draw(performance.now());
    }, () => {
      if (!current()) return;
      this.status.textContent = 'Flag unavailable';
      this.status.hidden = false;
    });
    if (next) new Image().src = promptUrl(next);
  }

  private animate = (now: number): void => {
    if (now - this.last < 30 && !this.flights.size) {
      this.frame = requestAnimationFrame(this.animate);
      return;
    }
    this.draw(now);
  };

  private draw = (now: number): void => {
    cancelAnimationFrame(this.frame);
    if (this.disposed) return;
    const still = reducedMotion();
    if (!still || this.flights.size) this.frame = requestAnimationFrame(this.animate);
    const { clientWidth: w, clientHeight: h } = this.sceneBox;
    if (!w || !h) return;
    const t = still ? 0 : now / 1000;
    this.last = now;
    const jump = still ? 0 : Math.sin(Math.PI * Math.min(1, (now - this.celebrate) / 490));
    // Wave from centre stage, step aside on "1", then swing the staff
    // around the mitten on Go. The clock and input never wait for the lift.
    const step = still ? Number(!!this.image) : Math.max(0, Math.min(1, (now - this.reachAt) / 730));
    const reach = step * step * (3 - 2 * step);
    const lift = still ? Number(!!this.image) : 1 - Math.pow(1 - Math.max(0, Math.min(1, (now - this.liftAt) / 320)), 3);
    const host = this.host;
    // Drive only the joints we need. Explore's idle routine would turn
    // around and launch a toy plane in the middle of a question.
    host.part('torso').scale.y = 1 + 0.025 * Math.sin(t * 3);
    host.inner.position.y = 0.12 + jump * 0.33 + Math.sin(step * Math.PI) * 0.2;
    host.part('foot1').rotation.x = Math.sin(step * Math.PI) * 0.55;
    host.inner.rotation.z = 0.036 * Math.sin(t * 2.7) + jump * 0.09;
    host.part('head').rotation.set(-0.11, 0.16 + 0.19 * Math.sin(t * 1.7), 0.08 * Math.sin(t * 2.7));
    host.part('sprout').rotation.z = 0.24 * Math.sin(t * 3.5) - jump * 0.42;
    host.part('arm-1').rotation.z = -0.48 - 0.25 * Math.sin(t * 3.7) - jump * 1.8
      - (1 - reach) * (1.68 + 0.45 * Math.sin(t * 8));
    const arm = host.part('arm1');
    arm.rotation.set(-0.4, 0, 0.32 + 0.13 * Math.sin(t * 3.2) + lift * 1.05);
    for (const side of [-1, 1]) {
      host.part(`eye${side}`).scale.y = Math.min(1, 0.08 + 12 * Math.abs(t % 3.1 - 2.6));
      host.part(`eye${side}`).visible = jump < 0.12;
      host.part(`glad${side}`).scale.setScalar(jump >= 0.12 ? 1 : 0.001);
    }
    const width = 2.8 + lift * ((this.model?.width ?? 2.8) - 2.8);
    const span = Math.max(width + 1.47, 2.87 * w / h);
    const cx = reach * (width - 0.1) / 2;
    if (this.model) {
      const grip = arm.localToWorld(new Vector3(0, -0.245, 0));
      this.model.rotation.z = 0.018 * Math.sin(t * 2.7) - (1 - lift) * 1.32;
      this.model.position.copy(grip);
      this.model.translateY(-0.5 - jump * 0.25);
      this.model.wave(t);
    }
    for (const flight of this.flights) this.fly(flight, now);
    this.frameCamera(cx, 1.38, span, span * h / w);
    this.renderer.render(this.scene, this.camera);
  };

  private frameCamera(x: number, y: number, width: number, height: number): void {
    Object.assign(this.camera, { left: x - width / 2, right: x + width / 2, top: y + height / 2, bottom: y - height / 2 });
    this.camera.updateProjectionMatrix();
  }

  wrong(): void { replay(this.stage, 'fi-wrong'); }

  correct(country: CountryMeta): void {
    const still = reducedMotion();
    const pov = this.globe.pointOfView();
    // A radial post viewed straight down its axis disappears. Land just above centre.
    const tilt = Math.min(31, pov.altitude * 14);
    const angle = this.globe.angleFromView(country.lat, country.lng);
    if (angle > tilt + 3 || angle < tilt * 0.8) {
      this.globe.flyTo(country.lat < -50 ? country.lat + tilt : country.lat - tilt, country.lng, pov.altitude, still ? 1 : 540, false, 'out');
    }
    if (still) return this.plant(country, this.image!);
    this.celebrate = performance.now();
    if (this.flights.size >= 3) this.land(this.flights.values().next().value!);
    const model = this.model!;
    model.removeFromParent();
    this.model = undefined;
    const rect = this.sceneBox.getBoundingClientRect();
    const game = $('game');
    const box = game.getBoundingClientRect();
    const size = this.camera.right - this.camera.left;
    const scale = rect.width / size;
    const node = document.createElement('canvas');
    node.className = 'fi-flight';
    node.width = this.renderer.domElement.width;
    node.height = this.renderer.domElement.height;
    node.style.width = rect.width + 'px';
    game.appendChild(node);
    this.flights.add({
      node, model, image: this.image!, country, start: this.celebrate, size,
      x: rect.left - box.left + (model.position.x - this.camera.left) * scale,
      y: rect.top - box.top + (this.camera.top - model.position.y) * scale,
    });
    model.position.set(0, 0, 0);
  }

  // Share the small stage's GL context across simultaneous flights.
  private fly(flight: Flight, now: number): void {
    const { country, node, model, x, y, size } = flight;
    const t = Math.min(1, (now - flight.start) / 630);
    if (t >= 1 || reducedMotion()) return this.land(flight);
    const ease = t * t * (3 - 2 * t);
    const target = this.globe.flagPoint(country.lat, country.lng);
    const dest = target ?? { x: $('game').clientWidth / 2, y: $('game').clientHeight * 0.4 };
    const arc = Math.sin(Math.PI * t);
    const scale = 1 - 0.82 * ease;
    const h = size * node.height / node.width;
    const cx = model.width / 2;
    this.frameCamera(cx, 1.32, size, h);
    model.wave(now / 1000);
    model.rotation.y = 0.65 * arc;
    this.renderer.render(model, this.camera);
    const ctx = node.getContext('2d')!;
    ctx.clearRect(0, 0, node.width, node.height);
    ctx.drawImage(this.renderer.domElement, 0, 0);
    node.style.transform = `translate(${x + (dest.x - x) * ease}px, ${y + (dest.y - y) * ease - arc * 54}px)
      scale(${scale}) translate(${100 * (cx / size - 0.5)}%, ${-100 * (0.5 + 1.32 / h)}%)`;
  }

  private plant(country: CountryMeta, image: HTMLImageElement): void {
    this.globe.addFlagPost(country.lat, country.lng, new FlagModel(image, true));
  }

  private land(flight: Flight): void {
    this.plant(flight.country, flight.image);
    flight.model.dispose();
    flight.node.remove();
    this.flights.delete(flight);
  }

  landAll(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.resize.disconnect();
    this.motion.removeEventListener('change', this.refresh);
    cancelAnimationFrame(this.frame);
    for (const flight of this.flights) this.land(flight);
    this.model?.dispose();
    this.host.group.traverse(child => {
      if (child instanceof Mesh) {
        child.geometry.dispose();
        child.material.dispose();
      }
    });
    this.renderer.dispose();
  }

  reset(): void {
    this.landAll();
    this.globe.clearFlagPosts();
  }
}
