/**
 * The camera behind the traveller: the mouse or a drag turns it; after a drag it drifts back behind
 * you as you go. It follows a little late, looks ahead of a fast ride and opens up at speed.
 */
import { PerspectiveCamera } from 'three';
import { angleTo, clamp } from '../geometry';
import type { Body, Solid } from './movement';
import type { Controls } from './controls';

/** How far the camera stays off a wall. */
const CLEAR = 0.6;
const EYE = 1.5;

/** The leaves of a tree: soft, so the camera only steers clear of them if it can do so gently. */
export interface Crown {
  x: number;
  z: number;
  r: number;
  /** Its lowest and highest leaves. */
  low: number;
  top: number;
}

/** In among the leaves? */
function leafy(x: number, y: number, z: number, c: Crown): boolean {
  const high = (c.top - c.low) / 2 + CLEAR;
  const [dx, dy, dz] = [(x - c.x) / (c.r + CLEAR), (y - (c.top + c.low) / 2) / high, (z - c.z) / (c.r + CLEAR)];
  return dx * dx + dy * dy + dz * dz < 1;
}

/** Would the camera be inside this at height y? */
function hits(x: number, y: number, z: number, s: Solid): boolean {
  if (y > s.height + CLEAR) return false;
  const dx = x - s.x;
  const dz = z - s.z;
  if ('r' in s) return Math.hypot(dx, dz) < s.r + CLEAR;
  const c = Math.cos(s.yaw);
  const n = Math.sin(s.yaw);
  return Math.abs(dx * c - dz * n) < s.hw + CLEAR && Math.abs(dx * n + dz * c) < s.hd + CLEAR;
}

/** The share of the way to its place that an eased value goes in dt, the same at any frame rate. */
const part = (rate: number, dt: number) => (rate === Infinity ? 1 : 1 - Math.exp(-rate * dt)); // Infinity * 0 is NaN, for good.

export class FollowCamera {
  readonly camera = new PerspectiveCamera(50, 1, 0.3, 420);
  private zoom = 1;
  private pitch = 0.2;
  /** How far along from the player to its place it is: less when a building is in the way. */
  private out = 1;
  /** The same for leaves: these it slips away from, both ways, without a jump. */
  private leaves = 1;
  private view = 0;
  /** Seconds since the player last looked around. */
  private rest = 9;
  /** Radians a second it is turning back behind the player by itself. */
  private drift = 0;
  /** What it looks at, and how far that leads the player. */
  private at = { x: 0, y: 0, z: 0 };
  private lead = { x: 0, z: 0 };
  private fov = 48;
  private wide = 0;
  /** A landing's little dip, on a spring. */
  private dip = 0;
  private dipping = 0;
  private solids: readonly Solid[] | null = null;
  private tall: Solid[] = [];

  /** `still`: the player asked for less motion, so it only follows. */
  constructor(
    public yaw: number,
    private still = false
  ) {}

  /** A tiny bump, 0 to 1. */
  knock(strength: number): void {
    if (!this.still) this.dipping -= strength * 1.6;
  }

  update(b: Body, view: number, controls: Controls, solids: readonly Solid[], dt: number, crowns: readonly Crown[] = []): void {
    const look = controls.takeLook();
    this.yaw -= look.x * 0.0055;
    this.pitch = clamp(this.pitch + look.y * 0.004, 0.08, 1.25);
    this.zoom = clamp(this.zoom * look.zoom, 0.55, 2);
    this.rest = controls.looking || look.x || look.y ? 0 : this.rest + dt;

    const off = angleTo(this.yaw, b.yaw);
    // Not when walking towards the camera (it would swing right round), nor when backing up.
    const keen = this.rest > 0.8 && b.speed > 1 ? clamp((2.5 - Math.abs(off)) / 0.8, 0, 1) : 0;
    // Eased in and out, or the view would start and stop turning with a jerk. A hand on it wins at once.
    this.drift = this.rest ? this.drift + (off * keen * 0.16 * Math.min(b.speed, 10) - this.drift) * part(5, dt) : 0;
    this.yaw += this.drift * dt;

    const { at, lead, still } = this;
    const [vx, vz] = [Math.sin(b.yaw) * b.speed + Math.cos(b.yaw) * b.slide, Math.cos(b.yaw) * b.speed - Math.sin(b.yaw) * b.slide];
    // The first look, or a jump to somewhere else, is there at once.
    const cut = !this.view || Math.hypot(b.x - at.x, b.z - at.z) > 12;
    const rate = cut || still ? Infinity : 9;
    if (cut) Object.assign(at, { x: b.x, y: 0, z: b.z });
    if (still) lead.x = lead.z = 0;
    else {
      // What the following loses, and a bit more, so there's more to see in front than behind.
      lead.x += (vx * 0.25 - lead.x) * part(3, dt);
      lead.z += (vz * 0.25 - lead.z) * part(3, dt);
    }
    at.x += (b.x + lead.x - at.x) * part(rate, dt);
    at.z += (b.z + lead.z - at.z) * part(rate, dt);
    at.y += (b.y * 0.3 - at.y) * part(still ? Infinity : 7, dt);
    this.view = this.view && !still ? this.view + (view - this.view) * part(4, dt) : view;

    if (dt < 0.1) {
      this.dipping += (-220 * this.dip - 20 * this.dipping) * dt;
      this.dip += this.dipping * dt;
    }

    const reach = this.view * this.zoom;
    const sin = Math.sin(this.pitch);
    const cos = Math.cos(this.pitch);
    const eye = EYE + at.y;
    // From the player's head to where it wants to be. It comes closer rather than sit inside a building.
    const far = { x: at.x - Math.sin(this.yaw) * cos * reach, y: eye + sin * reach, z: at.z - Math.cos(this.yaw) * cos * reach };
    if (solids !== this.solids) {
      this.solids = solids;
      // Low things and thin ones (a trunk, a pole) don't count: they'd make it jump about.
      this.tall = solids.filter((s) => s.height > 5 && !('r' in s && s.r < 0.9));
    }
    const least = Math.min(1, 2.5 / reach);
    /** How far along the way it can go before `shut` says no, from `t`: exactly, as in steps it would stutter. */
    const along = (t: number, end: number, by: number, shut: (x: number, y: number, z: number) => boolean) => {
      const no = (k: number) => shut(b.x + (far.x - b.x) * k, eye + (far.y - eye) * k, b.z + (far.z - b.z) * k);
      for (; t < end; t += by) {
        if (!no(t)) continue;
        let [free, stop] = [t - by, t];
        for (let i = 0; i < 6; i++) {
          const half = (free + stop) / 2;
          if (no(half)) stop = half;
          else free = half;
        }
        return free;
      }
      return Infinity;
    };
    const clear = clamp(along(least, 1, 0.5 / reach, (x, y, z) => this.tall.some((s) => hits(x, y, z, s))), least, 1);
    // In quickly, or it would see through the wall; out again slowly.
    this.out = cut ? clear : this.out + (clear - this.out) * part(clear < this.out ? 20 : 3, dt);
    // Only leaves close to the lens fill the picture. Those by the player don't, and those just behind it might next.
    const near = crowns.filter((c) => Math.hypot(c.x - b.x, c.z - b.z) < c.r + reach + 1);
    const gap = near.length ? clamp(along(0.45, 1.12, 0.07, (x, y, z) => near.some((c) => leafy(x, y, z, c))) - 0.05, 0.4, 1) : 1;
    this.leaves = cut ? gap : this.leaves + (gap - this.leaves) * part(gap < this.leaves ? 4 : 1.4, dt);
    const k = Math.min(this.out, this.leaves);
    this.camera.position.set(b.x + (far.x - b.x) * k, eye + (far.y - eye) * k + this.dip, b.z + (far.z - b.z) * k);
    this.camera.lookAt(b.x + (at.x - b.x) * k, eye + 0.6 + this.dip * 0.6, b.z + (at.z - b.z) * k);

    const wide = still ? 0 : clamp((Math.abs(b.speed) - 8) / 14, 0, 1) * 7;
    this.wide += (wide - this.wide) * part(2.5, dt);
    if (Math.abs(this.camera.fov - this.fov - this.wide) > 0.02) {
      this.camera.fov = this.fov + this.wide;
      this.camera.updateProjectionMatrix();
    }
  }

  resize(w: number, h: number): void {
    this.camera.aspect = w / h;
    // Tall phone screens see a narrow slice: open the lens up a little.
    this.fov = w < h ? 62 : 48;
    this.camera.fov = this.fov + this.wide;
    this.camera.updateProjectionMatrix();
  }
}
