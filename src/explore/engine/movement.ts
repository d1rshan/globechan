/**
 * How everything moves: the traveller and every ride go through the same step, and differ only
 * in their `Handling`. You push where you want to go; the body turns that way and gathers speed.
 * Pure maths, no three.js.
 */
import { angleTo, clamp, inside, nearest } from '../geometry';
import type { Vec2 } from '../types';

export interface Body {
  x: number;
  z: number;
  /** Forward is (sin yaw, cos yaw). */
  yaw: number;
  /** Forwards; below 0 when backing up. */
  speed: number;
  /** Radians a second it is turning by. */
  spin: number;
  /** Sliding sideways (to its left), units a second: a ride drifts out of a fast turn. */
  slide: number;
  /** Height above the ground, and how fast it is rising. */
  y: number;
  rise: number;
  /** What it touches: the way out of it, and seconds since. */
  wall?: { x: number; z: number; ago: number };
  /** Seconds it has got nowhere, however hard it was pushed; and seconds left of backing out of there. */
  stuck?: number;
  out?: number;
}

/** Something standing still. */
export const stand = (x = 0, z = 0, yaw = 0): Body => ({ x, z, yaw, speed: 0, spin: 0, slide: 0, y: 0, rise: 0 });

export interface Handling {
  /** Units a second, and with Shift held (default: half as fast again). */
  speed: number;
  run?: number;
  /** How fast it gathers and loses speed, units a second². */
  accel: number;
  brake: number;
  /** Slowing down when just let go: rolling out (default: as hard as the brake). */
  glide?: number;
  /** Radians a second. */
  turn: number;
  /** How fast it gets into a turn, radians a second² (default: at once). */
  steer?: number;
  /** Share of its turning it has standing still (default all): wheels have to roll to turn. */
  pivot?: number;
  /** How fast a sideways slide dies away, per second (default: never slides). Lower drifts more. */
  grip?: number;
  /** Speed backing up. Without it, pulled back it turns round. */
  reverse?: number;
  /** Share of the speed it bounces off a wall with. */
  bounce?: number;
  /** Speed it leaves the ground with when it hops (default: about half the traveller's height). */
  hop?: number;
  radius: number;
}

/** What the player wants: the way to go on the ground, up to length 1. */
export interface Push {
  x: number;
  z: number;
  run?: boolean;
  hop?: boolean;
  /** Not pulled back, only somewhere behind it: a ride comes round instead of backing up. */
  round?: boolean;
}

/** What came of a step. Strengths are 0 to 1. */
export interface Outcome {
  /** Ran into something. */
  bump: number;
  hopped: boolean;
  land: number;
}

/** Something you can't walk through, `height` tall (the camera stays out of it too). */
export type Solid = { x: number; z: number; height: number } & ({ r: number } | { hw: number; hd: number; yaw: number });

export interface Terrain {
  coast: readonly Vec2[];
  solids: readonly Solid[];
}

/** Moves a point out of a solid; returns whether it was in the way. */
export function pushOut(p: { x: number; z: number }, radius: number, s: Solid): boolean {
  const dx = p.x - s.x;
  const dz = p.z - s.z;
  if ('r' in s) {
    const min = s.r + radius;
    const d = Math.hypot(dx, dz);
    if (d >= min) return false;
    p.x = s.x + (d ? dx / d : 0) * min;
    p.z = s.z + (d ? dz / d : 1) * min;
    return true;
  }
  // Into the box's own axes, out through the nearest side, and back.
  const c = Math.cos(s.yaw);
  const n = Math.sin(s.yaw);
  let lx = dx * c - dz * n;
  let lz = dx * n + dz * c;
  const ox = s.hw + radius - Math.abs(lx);
  const oz = s.hd + radius - Math.abs(lz);
  if (ox <= 0 || oz <= 0) return false;
  if (ox < oz) lx += lx < 0 ? -ox : ox;
  else lz += lz < 0 ? -oz : oz;
  p.x = s.x + lx * c + lz * n;
  p.z = s.z - lx * n + lz * c;
  return true;
}

/** Keeps a point on the island and out of everything solid; false if it found no room. */
export function resolve(p: { x: number; z: number }, radius: number, { coast, solids }: Terrain): boolean {
  for (let pass = 0; pass < 5; pass++) {
    let moved = false;
    for (const s of solids) moved = pushOut(p, radius, s) || moved;
    const at: Vec2 = [p.x, p.z];
    const edge = nearest(at, coast, true);
    const within = inside(at, coast);
    if (!within || edge.d < radius) {
      const k = (edge.d ? radius / edge.d : 0) * (within ? 1 : -1);
      p.x = edge.x + (p.x - edge.x) * k;
      p.z = edge.z + (p.z - edge.z) * k;
      moved = true;
    }
    if (!moved) return true;
  }
  return false;
}

/** Top speed, flat out. */
export const topSpeed = (h: Handling) => h.run ?? h.speed * 1.5;

const HOP = 6.4;
const GRAVITY = 24;
/** Speeds and angles ease into place over the last bit, this share of it a second. */
const SETTLE = 16;
/** Something touched counts this long, or it would steer into it again at once. */
const TOUCH = 0.2;
/** Wheels steer fully from this speed. */
const ROLLING = 5;

const toward = (from: number, to: number, most: number) => from + clamp(to - from, -most, most);

/** One frame. */
export function step(b: Body, push: Push, h: Handling, terrain: Terrain, dt: number): Outcome {
  const out: Outcome = { bump: 0, hopped: false, land: 0 };
  if (dt <= 0) return out;
  let force = Math.min(1, Math.hypot(push.x, push.z));
  const settle = Math.min(1, SETTLE * dt);

  let target = 0;
  let spin = 0;
  const wall = b.wall && b.wall.ago < TOUCH ? b.wall : null;
  if (wall) wall.ago += dt;
  b.out = Math.max(0, (b.out ?? 0) - dt);
  if (force > 0.05) {
    let [px, pz] = [push.x, push.z];
    const into = wall ? -(px * wall.x + pz * wall.z) : 0;
    if (wall && into > 0) {
      // Pushed against something: go along it instead. Straight into it, it stays.
      const [ax, az] = [px + wall.x * into, pz + wall.z * into];
      const share = Math.hypot(ax, az) / force;
      if (share > 0.09) [px, pz, force] = [ax, az, force * Math.min(1, 0.35 + 0.75 * share)];
    }
    const way = Math.atan2(px, pz);
    let off = angleTo(b.yaw, way);
    // Pulled back: brake, then back up. Once backing up it takes more to go forwards again, so it doesn't dither.
    if (h.reverse && !push.round && Math.abs(off) > (b.speed < -0.1 ? 1.75 : 2.2)) {
      target = -h.reverse * force;
      off = b.speed > 0.5 ? 0 : angleTo(b.yaw + Math.PI, way);
    } else if (h.reverse && b.out > 0) {
      // Nose in a corner, wanting to go elsewhere: back out, turning, like anyone parking.
      target = -h.reverse * 0.8 * force;
    } else {
      // Slower while still turning round, so rides make a tight turn, not a wide loop.
      target = (push.run ? topSpeed(h) : h.speed) * force * (0.35 + 0.65 * Math.max(0, Math.cos(off)));
    }
    // Up against something it turns on the spot, or there'd be no steering out.
    const most = h.turn * clamp(Math.abs(b.speed) / ROLLING, wall ? 0.75 : (h.pivot ?? 1), 1);
    const stuck = wall && Math.abs(b.speed) < 1 && Math.abs(angleTo(b.yaw, Math.atan2(push.x, push.z))) > 0.7 && !b.out;
    b.stuck = stuck ? (b.stuck ?? 0) + dt : 0;
    if (h.reverse && b.stuck > 0.3) [b.out, b.stuck] = [0.7, 0];
    // Out of the turn in time not to swing past.
    const slow = h.steer ? Math.sqrt(1.4 * h.steer * Math.abs(off)) : Infinity;
    spin = clamp((off * settle) / dt, -Math.min(most, slow), Math.min(most, slow));
  }
  b.spin = h.steer ? toward(b.spin, spin, h.steer * dt) : spin;
  b.yaw += b.spin * dt;

  const faster = Math.abs(target) > Math.abs(b.speed) && target * b.speed >= 0;
  const rate = faster ? h.accel : force > 0.05 ? h.brake : (h.glide ?? h.brake);
  b.speed = Math.abs(target - b.speed) < 0.05 ? target : b.speed + clamp((target - b.speed) * settle, -rate * dt, rate * dt);
  // Turning leaves some of the speed going the old way.
  b.slide = h.grip ? (b.slide - b.speed * b.spin * dt) * Math.exp(-h.grip * dt) : 0;

  const from = { x: b.x, z: b.z };
  const [sin, cos] = [Math.sin(b.yaw), Math.cos(b.yaw)];
  const go = { x: (sin * b.speed + cos * b.slide) * dt, z: (cos * b.speed - sin * b.slide) * dt };
  const far = Math.hypot(go.x, go.z);
  b.x += go.x;
  b.z += go.z;
  let free = resolve(b, h.radius, terrain);
  let [dx, dz] = [b.x - from.x, b.z - from.z];
  let gone = Math.hypot(dx, dz);
  // How much of the way went straight into something: the part along the push back out.
  const [ox, oz] = [dx - go.x, dz - go.z];
  const back = Math.hypot(ox, oz);
  const into = back > 1e-6 ? Math.max(0, -(go.x * ox + go.z * oz) / back) : 0;
  if (free && gone < far * 0.98 && gone > far * 0.05) {
    // Along a wall, or round a corner: slip past instead of grinding to a halt.
    const more = Math.sqrt(far / gone);
    b.x = from.x + dx * more;
    b.z = from.z + dz * more;
    free = resolve(b, h.radius, terrain);
    [dx, dz] = [b.x - from.x, b.z - from.z];
    gone = Math.hypot(dx, dz);
    const along = angleTo(b.yaw, Math.atan2(dx, dz));
    if (b.speed > 0.3 && Math.abs(along) < 1.3) b.yaw += along * Math.min(1, dt * 7);
  }
  if (!free) {
    // No room there: stay. A mover that starts in a tight spot may still wriggle out.
    if (resolve(from, h.radius, terrain)) Object.assign(b, from);
    gone = 0;
  }
  const hit = free ? into / dt : far / dt;
  if (back > 1e-6 && into > 0) b.wall = { x: ox / back, z: oz / back, ago: 0 };
  if (hit > 0.5) {
    // Not counting what it gathers in a frame, or leaning on a wall would be a bump.
    out.bump = clamp((hit - 2 * h.accel * dt) / h.speed, 0, 1);
    const along = Math.sqrt(Math.max(0, 1 - (hit * dt) / far));
    // Head-on, rides bounce back a little, like bumper cars.
    b.speed = h.bounce && out.bump > 0.4 ? -Math.sign(b.speed) * hit * h.bounce : Math.sign(b.speed) * Math.min(Math.abs(b.speed), Math.max(Math.abs(target), Math.abs(b.speed) * 0.9) * along + h.accel * dt);
    b.slide *= 0.5;
  }

  if (push.hop && b.y === 0) {
    b.rise = h.hop ?? HOP;
    out.hopped = true;
  }
  if (b.y > 0 || b.rise > 0) {
    b.rise -= GRAVITY * dt;
    b.y += b.rise * dt;
    if (b.y <= 0) {
      out.land = clamp(-b.rise / 9, 0.2, 1);
      b.y = b.rise = 0;
    }
  }
  return out;
}
