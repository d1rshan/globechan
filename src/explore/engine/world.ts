/**
 * A country's world, running: builds the scene from a CountryWorld, moves the traveller and the
 * rides, and tells the page what is in reach. Knows nothing about any one country.
 * Browser-only: import it dynamically.
 */
import { Color, InstancedMesh, Matrix4, Mesh, Object3D, Scene, Vector3, WebGLRenderer, type BufferGeometry } from 'three';
import { angleTo, clamp, nearest, yawOf } from '../geometry';
import { TRAVELLER, type Mover } from '../kit/movers';
import type { CountryWorld, Exhibit, Vec2 } from '../types';
import { FollowCamera, type Crown } from './camera';
import { Controls } from './controls';
import { Effects } from './effects';
import { layOut, type CountryModels, type Layout } from './layout';
import { lightUp, modelMaterial, roundShade } from './light';
import { MoverView } from './mover';
import { Pins } from './pins';
import { Setting, type WorldMap } from './setting';
import { WorldSounds } from './sounds';
import { resolve, stand, step, topSpeed, type Body, type Outcome, type Push, type Solid } from './movement';

/** What the action button would do now. */
export type InReach = { kind: 'look'; exhibit: Exhibit } | { kind: 'ride'; mover: Mover } | { kind: 'leave'; mover: Mover } | null;

export interface WorldEvents {
  onReach(r: InReach): void;
  onAction(): void;
  /** Got on a ride (Space is its horn now), or off (a hop again). */
  onRide(mover: Mover | null): void;
}

interface Options {
  view: HTMLElement;
  pad: HTMLElement;
  found: ReadonlySet<string>;
  /** Fewer pixels to fill: phones. */
  light: boolean;
  still: boolean;
}

/** Something you can walk through, that shakes when you do. */
interface Soft {
  mesh: InstancedMesh;
  i: number;
  x: number;
  z: number;
  r: number;
  color: Color;
  rest: Matrix4;
  shake: number;
  inside: boolean;
}

/** A model's colour, roughly: for the bits that fly off it. */
function tint(g: BufferGeometry): Color {
  const c = g.getAttribute('color');
  // From its upper part: the petals, not the stalks.
  const i = Math.floor(c.count * 0.8);
  return new Color(c.getX(i), c.getY(i), c.getZ(i));
}

/** Looks up the ground's colour on the small painted map: near enough for dust, and read only once. */
function colorsOf(map: WorldMap): (x: number, z: number) => Color {
  const { width, height } = map.image;
  const { data } = map.image.getContext('2d')!.getImageData(0, 0, width, height);
  const color = new Color();
  return (x, z) => {
    const [u, v] = map.spot([x, z]);
    const i = (clamp(Math.floor(v * height), 0, height - 1) * width + clamp(Math.floor(u * width), 0, width - 1)) * 4;
    return data[i + 3] < 200 ? color.set('#f6ecd0') : color.setRGB(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255);
  };
}

/** The size of the cells things are drawn in; below this height they are left out from this far off. */
const CELL = 45;
const SMALL = 2.6;
const FAR = 85;

export class ExploreWorld {
  readonly map: WorldMap;
  readonly controls: Controls;
  private scene = new Scene();
  private setting: Setting;
  private sounds: WorldSounds;
  private renderer: WebGLRenderer;
  private follow: FollowCamera;
  private layout: Layout;
  private material = modelMaterial();
  private traveller: MoverView;
  private rides: { view: MoverView; solid: Solid & { r: number } }[];
  private riding: { view: MoverView; solid: Solid & { r: number } } | null = null;
  private pins: Pins;
  private effects: Effects | null = null;
  private soft: Soft[] = [];
  /** Cells of low things: flowers, grass, rocks. */
  private small: InstancedMesh[] = [];
  /** The leaves of tall trees, for the camera. */
  private crowns: Crown[] = [];
  /** Those shaking right now. */
  private shaking: Soft[] = [];
  /** What is solid now: all but the ride you're on. */
  private solids: Solid[] = [];
  /** A hop asked for just before landing still counts, for this long (seconds). */
  private hop = 0;
  /** Since it last ran into something. */
  private clear = 1;
  /** Half strides taken, for the dust. */
  private steps = 0;
  private twinkle = 0;
  /** Until the exhaust's next puff. */
  private puff = 0;
  private ground: (x: number, z: number) => Color;
  private shades: Mesh[] = [];
  private reach: InReach = null;
  private last = 0;
  private time = 0;
  private raf = 0;
  private off = new AbortController();
  private sizes: ResizeObserver;

  constructor(
    readonly world: CountryWorld,
    own: CountryModels,
    private events: WorldEvents,
    private o: Options
  ) {
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, o.light ? 1.75 : 2));
    this.renderer.domElement.className = 'xp-canvas';

    this.layout = layOut(world, own);
    // Small worlds keep their denser shadow maps. Large ones need shadow coverage past the central districts.
    const shadowSpan = world.slug === 'china' ? Math.max(105, ...world.outline.map(([x, z]) => Math.hypot(x, z))) : 105;
    const lighting = lightUp(this.scene, this.renderer, o.light, shadowSpan);
    this.setting = new Setting(this.scene, this.renderer, world, this.layout, lighting, o);
    this.map = this.setting.map;
    this.sounds = new WorldSounds(world.music, world.ambience);
    this.ground = colorsOf(this.map);
    if (world.scenery) this.setting.setScenery(world.scenery, lighting);
    this.addThings();
    this.pins = new Pins(
      this.scene,
      world.exhibits.map((e, i) => ({ x: e.at[0], z: e.at[1], top: this.layout.exhibits[i].top, found: o.found.has(e.id) })),
      o.still
    );
    if (!o.still) this.effects = new Effects(this.scene);

    const spawn = stand(...world.spawn.at, yawOf(world.spawn.facing));
    this.traveller = new MoverView(TRAVELLER, spawn, this.material, o.still);
    this.rides = this.layout.rides.map(({ mover, at, yaw }) => {
      const body = stand(...at, yaw);
      return { view: new MoverView(mover, body, this.material, o.still), solid: { x: at[0], z: at[1], r: mover.handling.radius, height: 2 } };
    });
    this.block();
    this.scene.add(this.traveller.group, ...this.rides.map((r) => r.view.group));
    for (const v of [this.traveller, ...this.rides.map((r) => r.view)]) {
      const m = roundShade(v.mover);
      v.group.add(m);
      this.shades.push(m);
    }

    this.follow = new FollowCamera(spawn.yaw, o.still);
    o.view.prepend(this.renderer.domElement);
    this.controls = new Controls(this.renderer.domElement, o.pad, () => events.onAction());
    this.sizes = new ResizeObserver(() => this.resize());
    this.sizes.observe(o.view);
    this.resize();
    document.addEventListener('visibilitychange', () => (document.hidden ? this.stop() : this.start()), { signal: this.off.signal });
    this.start();
  }

  // --- the scene ---

  /**
   * Everything that stands still: one draw call per kind of model and cell of the map, so what's
   * behind the camera isn't drawn.
   */
  private addThings(): void {
    const { placed, geometries } = this.layout;
    const pose = new Object3D();
    for (const [name, geometry] of geometries) {
      const all = placed.filter((p) => p.model === name);
      const { min, max } = geometry.boundingBox!;
      const wide = Math.max(max.x - min.x, max.z - min.z) / 2;
      // Small, and nothing solid about it: grass, flowers. You brush through those.
      const walkThrough = wide < 1.8 && max.y > 0.25 && all.length > 0 && !this.layout.solids.some((s) => s.x === all[0].x && s.z === all[0].z);
      const color = tint(geometry);
      const crown = max.y > 3 ? this.crownOf(geometry, all[0]) : null;
      if (crown) for (const { x, z, scale: k } of all) this.crowns.push({ x, z, r: crown.r * k, low: crown.low * k, top: max.y * k });
      const cells = new Map<string, typeof all>();
      for (const p of all) {
        const cell = `${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`;
        cells.set(cell, [...(cells.get(cell) ?? []), p]);
      }
      for (const mine of cells.values()) {
        const mesh = new InstancedMesh(geometry, this.material, mine.length);
        mine.forEach((p, i) => {
          pose.position.set(p.x, 0, p.z);
          pose.rotation.y = p.yaw;
          pose.scale.setScalar(p.scale);
          pose.updateMatrix();
          mesh.setMatrixAt(i, pose.matrix);
          if (walkThrough) this.soft.push({ mesh, i, x: p.x, z: p.z, r: Math.min(1.1, wide * p.scale), color, rest: pose.matrix.clone(), shake: 0, inside: false });
        });
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        // Room to sway and shake.
        mesh.boundingSphere!.radius += 1;
        if (max.y < SMALL) this.small.push(mesh);
        this.scene.add(mesh);
      }
    }
  }

  /** What hangs over the ground around a thing's solid foot, if that's much wider: where a tree's leaves start, and how wide they are. */
  private crownOf(g: BufferGeometry, { x, z, scale }: { x: number; z: number; scale: number }): { r: number; low: number } | null {
    const foot = this.layout.solids.find((s) => s.x === x && s.z === z);
    if (!foot || !('r' in foot)) return null;
    const trunk = foot.r / scale;
    const at = g.getAttribute('position');
    let [r, low] = [0, Infinity];
    for (let i = 0; i < at.count; i++) {
      const out = Math.hypot(at.getX(i), at.getZ(i));
      r = Math.max(r, out);
      if (out > trunk + 0.5) low = Math.min(low, at.getY(i));
    }
    return r > Math.max(1.3, trunk * 1.6) && low > 1 ? { r: r * 0.85, low } : null;
  }

  /** Little things far away are a pixel or two in the haze. Not before the shadows, drawn once, have them all. */
  private hideFar(eye: Vector3): void {
    if (this.renderer.shadowMap.needsUpdate) return;
    for (const m of this.small) m.visible = m.boundingSphere!.distanceToPoint(eye) < FAR;
  }

  markFound(id: string): void {
    const i = this.world.exhibits.findIndex((e) => e.id === id);
    if (i < 0) return;
    const { x, y, z } = this.pins.found(i);
    this.effects?.burst(x, y + 1.4, z);
  }

  // --- playing ---

  /** Who is being steered: the traveller, or what they ride. */
  private get active(): MoverView {
    return this.riding?.view ?? this.traveller;
  }

  get position(): Readonly<Body> {
    return this.active.body;
  }

  /** Gets on the ride in reach, or off the one being ridden. */
  toggleRide(): void {
    const t = this.traveller;
    if (t.leaping) return;
    const { x: wasX, z: wasZ } = this.active.body;
    if (this.riding) {
      const { view, solid } = this.riding;
      const { body } = view;
      Object.assign(body, { speed: 0, spin: 0, slide: 0 });
      Object.assign(solid, { x: body.x, z: body.z });
      const from = t.group.getWorldPosition(this.spot);
      this.riding = null;
      view.ridden = false;
      this.block();
      this.scene.add(t.group);
      t.motion.grips = null;
      t.motion.pedals = null;
      t.sit(null);
      Object.assign(t.body, stand(0, 0, body.yaw), this.roomBeside(view));
      if (!this.o.still) t.leapFrom({ x: from.x, y: from.y, z: from.z, yaw: body.yaw });
      view.knock(-1.2);
      this.sounds.event('dismount', view.mover);
      this.shades[0].visible = true;
      this.events.onRide(null);
    } else {
      const ride = this.nearestRide();
      if (!ride || t.body.y > 0) return;
      const { view } = ride;
      this.riding = ride;
      view.ridden = true;
      this.block();
      const from = view.inner.worldToLocal(this.spot.set(t.body.x, 0, t.body.z));
      const yaw = angleTo(view.body.yaw, t.body.yaw);
      t.motion.astride = !!view.mover.astride;
      t.motion.grips = view.grips();
      t.motion.pedals = view.pedals();
      t.sit(view.mover.seat ?? [0, 1, 0]);
      view.inner.add(t.group);
      if (!this.o.still) t.leapFrom({ x: from.x, y: from.y, z: from.z, yaw });
      this.effects?.poof(wasX, wasZ, 0.3, 0.2, this.ground(wasX, wasZ), 9);
      this.sounds.event('mount', view.mover);
      this.shades[0].visible = false;
      this.events.onRide(view.mover);
    }
    this.look();
  }
  private spot = new Vector3();

  /** Free ground next to a ride: its left side if there's room, or whichever has most. */
  private roomBeside(view: MoverView): { x: number; z: number } {
    const { x, z, yaw } = view.body;
    const { radius } = this.traveller.mover.handling;
    const side = view.mover.handling.radius + radius + 0.2;
    let best = { x, z };
    let least = Infinity;
    for (const turn of [Math.PI / 2, -Math.PI / 2, Math.PI, 0]) {
      const want = { x: x + Math.sin(yaw + turn) * side, z: z + Math.cos(yaw + turn) * side };
      const at = { ...want };
      if (!resolve(at, radius, this.terrain)) continue;
      const moved = Math.hypot(at.x - want.x, at.z - want.z);
      if (moved < least - 0.1) [best, least] = [at, moved];
    }
    return best;
  }

  private get terrain() {
    return { coast: this.layout.coast, solids: this.solids };
  }

  private block(): void {
    this.solids = [...this.layout.solids, ...this.rides.filter((r) => r !== this.riding).map((r) => r.solid)];
  }

  private nearestRide() {
    const { x, z } = this.traveller.body;
    let best: (typeof this.rides)[number] | null = null;
    let d = 3.2;
    for (const r of this.rides) {
      const gap = Math.hypot(r.view.body.x - x, r.view.body.z - z) - r.solid.r;
      if (gap < d) [best, d] = [r, gap];
    }
    return best;
  }

  /** What's in reach: an exhibit first, then a ride to get on or off. */
  private look(): void {
    const { x, z } = this.active.body;
    let next: InReach = null;
    let best = Infinity;
    this.world.exhibits.forEach((e, i) => {
      const gap = Math.hypot(e.at[0] - x, e.at[1] - z) - this.layout.exhibits[i].radius - (e.reach ?? 5);
      if (gap < 0 && gap < best) {
        best = gap;
        next = { kind: 'look', exhibit: e };
      }
    });
    // Exhibits already seen don't get in the way of a ride.
    const seen = next && this.o.found.has((next as { exhibit: Exhibit }).exhibit.id);
    const ride = this.riding ? null : this.nearestRide();
    if (ride && (!next || seen)) next = { kind: 'ride', mover: ride.view.mover };
    else if (!next && this.riding) next = { kind: 'leave', mover: this.riding.view.mover };
    const key = (r: InReach) => (r ? r.kind + (r.kind === 'look' ? r.exhibit.id : r.mover.name) : '');
    if (key(next) === key(this.reach)) return;
    this.reach = next;
    this.events.onReach(next);
  }

  get inReach(): InReach {
    return this.reach;
  }

  private tick(dt: number): void {
    const { controls, active, traveller, riding } = this;
    const { x, y, run } = controls.push;
    const yaw = this.follow.yaw;
    if (controls.takeHop()) {
      if (riding) this.honk();
      else this.hop = 0.13;
    }
    // The push is as seen from the camera. Nobody drives off while still in the air.
    const hold = traveller.leaping ? 0 : 1;
    const push: Push = {
      x: (Math.sin(yaw) * y - Math.cos(yaw) * x) * hold,
      z: (Math.cos(yaw) * y + Math.sin(yaw) * x) * hold,
      run,
      hop: this.hop > 0 && !traveller.leaping,
      round: y > -0.4,
    };
    const { body, mover } = active;
    const { x: wasX, z: wasZ } = body;
    const out = step(body, push, mover.handling, this.terrain, dt);
    this.hop = out.hopped ? 0 : this.hop - dt;
    // The road passed under the wheels, including the distance lost to braking and collisions.
    active.update(dt, (body.x - wasX) * Math.sin(body.yaw) + (body.z - wasZ) * Math.cos(body.yaw));
    if (riding) {
      // The rider's legs and scarf go with the ride.
      const { x, z, yaw, speed } = body;
      Object.assign(traveller.body, { x, z, yaw, speed });
      const up = traveller.leaping;
      traveller.motion.grips = active.grips();
      traveller.motion.pedals = active.pedals();
      traveller.update(dt);
      if (up && !traveller.leaping) {
        active.knock(1.6);
        this.effects?.poof(x, z, mover.handling.radius, 0.26, this.ground(x, z));
      }
    }
    this.time += dt;
    this.feel(out, dt);
    // The parked ones breathe and look about, as long as they can be seen.
    for (const { view } of this.rides) if (view !== active && Math.hypot(view.body.x - body.x, view.body.z - body.z) < 70) view.update(dt);

    this.follow.update(body, mover.view, controls, this.layout.solids, dt, this.crowns);
    const { position } = this.follow.camera;
    const shore = nearest([body.x, body.z], this.layout.coast, true);
    this.sounds.update(dt, {
      mover,
      motion: active.motion,
      x: body.x,
      z: body.z,
      coast: shore.d,
      shore: [shore.x, shore.z],
      yaw: this.follow.yaw,
      skid: mover.handling.grip ? clamp(Math.abs(body.slide) / 6, 0, 1) : 0,
      paused: !controls.enabled,
    });
    this.setting.update(dt, position, body.x, body.z);
    this.hideFar(position);
    this.pins.update(this.time, dt, position, body);
    this.effects?.update(dt);
    this.look();
  }

  /** A ride's horn, or its answer. */
  honk(): void {
    if (!this.riding) return;
    this.riding.view.call();
    this.sounds.event('horn', this.riding.view.mover);
  }

  /** What a step is heard, seen and felt as. */
  private feel(out: Outcome, dt: number): void {
    const { active, effects, follow, sounds } = this;
    const { body, mover, motion } = active;
    const { x, z, speed, slide } = body;
    const { radius } = mover.handling;
    if (out.hopped) {
      sounds.event('hop', mover, 0.5);
      effects?.dust(x, z, 0, 0, 0.16, this.ground(x, z));
    }
    // A landing, from a hop or off a ride.
    if (motion.land === 1) {
      sounds.event('land', mover, out.land || 0.6);
      effects?.poof(x, z, radius * 0.5, 0.16, this.ground(x, z), 11);
      follow.knock((out.land || 0.6) * 0.5);
    }
    // One bump for each time it runs into something, however long it then pushes.
    if (out.bump > 0.12) {
      if (this.clear > 0.35) {
        sounds.event('bump', mover, out.bump);
        if (out.bump > 0.4) {
          effects?.poof(x + Math.sin(body.yaw) * radius, z + Math.cos(body.yaw) * radius, 0.3, 0.2, this.ground(x, z), 9);
          follow.knock(out.bump * 0.7);
          active.knock(out.bump * 1.6);
        }
      }
      this.clear = 0;
    } else this.clear += dt;

    if (!effects) return;
    const [sin, cos] = [Math.sin(body.yaw), Math.cos(body.yaw)];
    const steps = Math.floor(motion.phase / Math.PI);
    if (steps !== this.steps) {
      this.steps = steps;
      const fast = Math.abs(speed) / topSpeed(mover.handling);
      const slid = mover.handling.grip ? clamp((Math.abs(slide) - 2) / 3, 0, 1) : 0;
      // From alternate back wheels, or feet. Strolling raises none.
      if (body.y === 0 && (fast > 0.45 || slid || (motion.push > 0.6 && mover.seat))) {
        const side = (steps % 2 ? 1 : -1) * radius * 0.5;
        const back = -radius * (mover.seat ? 0.75 : 0.35);
        const size = 0.05 + radius * (0.04 + 0.07 * fast + 0.06 * slid);
        effects.dust(x + sin * back + cos * side, z + cos * back - sin * side, -sin * speed * 0.12, -cos * speed * 0.12, size, this.ground(x, z));
      }
    }

    // Putt, putt: quicker and thicker with your foot down. At speed they'd be a dotted line on the road.
    if (mover.exhaust && Math.abs(speed) < 9 && (this.puff -= dt * (1 + 2.5 * Math.max(0, motion.push))) < 0) {
      this.puff = 0.28;
      const [ex, ey, ez] = mover.exhaust;
      effects.smoke(x + cos * ex + sin * ez, ey, z - sin * ex + cos * ez, sin * (speed * 0.4 - 1.2), cos * (speed * 0.4 - 1.2), 0.09 + 0.07 * Math.max(0, motion.push));
    }

    const pace = Math.hypot(speed, slide);
    for (const s of this.soft) {
      const inside = Math.hypot(s.x - x, s.z - z) < s.r + radius * 0.6;
      if (inside && !s.inside && pace > 2 && body.y < 0.4) {
        if (!s.shake) this.shaking.push(s);
        s.shake = 1;
        if (pace > 6) effects.tuft(s.x, s.z, sin * speed, cos * speed, s.color, pace > 11 ? 5 : 3);
      }
      s.inside = inside;
    }
    this.shake(dt);

    // Something nearby that isn't found yet twinkles.
    this.twinkle -= dt;
    if (this.twinkle > 0) return;
    this.twinkle = 0.22;
    this.world.exhibits.forEach((e, i) => {
      if (this.o.found.has(e.id) || Math.hypot(e.at[0] - x, e.at[1] - z) > 32) return;
      const { top, radius: r } = this.layout.exhibits[i];
      const a = Math.random() * Math.PI * 2;
      const out = (r + 0.5) * (0.7 + Math.random() * 0.4);
      effects.sparkle(e.at[0] + Math.sin(a) * out, 0.6 + Math.random() * Math.min(top, 7), e.at[1] + Math.cos(a) * out);
    });
  }

  /** Grass you brushed past, wobbling back upright. */
  private shake(dt: number): void {
    let left = 0;
    for (const s of this.shaking) {
      s.shake = Math.max(0, s.shake - dt * 1.7);
      const k = s.shake * s.shake * 0.45;
      const w = this.time * 17 + s.i;
      // Leaning, with its foot where it was.
      this.lean.makeShear(0, 0, Math.sin(w) * k, Math.cos(w * 0.9) * k, 0, 0);
      s.mesh.setMatrixAt(s.i, this.lean.premultiply(s.rest));
      s.mesh.instanceMatrix.needsUpdate = true;
      if (s.shake) this.shaking[left++] = s;
    }
    this.shaking.length = left;
  }
  private lean = new Matrix4();

  private frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    // A long gap (a hidden tab, a slow frame) is not one giant step.
    // Nor is the first one, whose time can be from just before the start, a step back.
    const dt = clamp((now - this.last) / 1000, 0, 0.05);
    this.last = now;
    this.tick(dt);
    this.renderer.render(this.scene, this.follow.camera);
  };

  start(): void {
    if (this.raf || document.hidden) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.o.view;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.follow.resize(w, h);
    // A new size clears the canvas, and this comes after the frame was drawn: it would stay black until the next.
    this.renderer.render(this.scene, this.follow.camera);
  }

  dispose(): void {
    this.stop();
    this.off.abort();
    this.sizes.disconnect();
    this.controls.dispose();
    this.sounds.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
