/**
 * Works out where everything in a world goes and what is solid, from its data. No WebGL and no
 * DOM, so the tests check every country with it.
 */
import type { BufferGeometry } from 'three';
import { Builder, type Footprint, type Model } from '../kit/builder';
import { RIDES, type Mover } from '../kit/movers';
import { PROPS } from '../kit/props';
import { inside, nearest, random, smooth, yawOf } from '../geometry';
import type { CountryWorld, Exhibit, Placement, Vec2 } from '../types';
import type { Solid } from './movement';

/** What a country's own.ts exports: its own models and rides, on top of the kit's. */
export interface CountryModels {
  models?: Record<string, Model>;
  rides?: Record<string, Mover>;
}

export interface Placed {
  model: string;
  x: number;
  z: number;
  yaw: number;
  scale: number;
}

export interface Layout {
  coast: Vec2[];
  geometries: Map<string, BufferGeometry>;
  placed: Placed[];
  solids: Solid[];
  /** Per exhibit, in order: its top, and how far its solid part reaches from its middle. */
  exhibits: { top: number; radius: number }[];
  rides: { mover: Mover; at: Vec2; yaw: number }[];
}

const list = (s: Model['solid']): Footprint[] => (s ? (Array.isArray(s) ? s : [s]) : []);

function solidsOf(model: Model, p: Placed, top: number): Solid[] {
  return list(model.solid).map((f) => {
    const [fx, fz] = [(f.x ?? 0) * p.scale, (f.z ?? 0) * p.scale];
    const at = {
      x: p.x + fx * Math.cos(p.yaw) + fz * Math.sin(p.yaw),
      z: p.z - fx * Math.sin(p.yaw) + fz * Math.cos(p.yaw),
      height: top * p.scale,
    };
    return 'r' in f ? { ...at, r: f.r * p.scale } : { ...at, hw: (f.w / 2) * p.scale, hd: (f.d / 2) * p.scale, yaw: p.yaw };
  });
}

/** What you see an exhibit across, walking up to its front: this far from its middle, this wide. Nothing taller than `low` stands there. */
export const APPROACH = { length: 24, width: 9, low: 2.5 };
/** What's strewn by chance is kept lower still. */
const LOW = 1.6;

/** Is any of this in an exhibit's approach: between its edge, `edge` from its middle, and `length` from its middle? `box` is its outline, before turning. */
export function inApproach(e: Pick<Exhibit, 'at' | 'facing'>, edge: number, p: { x: number; z: number; yaw: number }, box: { x0: number; x1: number; z0: number; z1: number }, length = APPROACH.length): boolean {
  const front = yawOf(e.facing);
  const [sin, cos] = [Math.sin(front), Math.cos(front)];
  const corners = [[box.x0, box.z0], [box.x1, box.z0], [box.x1, box.z1], [box.x0, box.z1]].map(([x, z]) => {
    const dx = p.x + x * Math.cos(p.yaw) + z * Math.sin(p.yaw) - e.at[0];
    const dz = p.z - x * Math.sin(p.yaw) + z * Math.cos(p.yaw) - e.at[1];
    return { out: dx * sin + dz * cos, side: dx * cos - dz * sin };
  });
  const outs = corners.map((c) => c.out);
  const sides = corners.map((c) => c.side);
  const half = APPROACH.width / 2;
  return Math.max(...outs) > edge && Math.min(...outs) < length && Math.max(...sides) > -half && Math.min(...sides) < half;
}

/** Would this hide an exhibit from someone walking up to it? By all you see of it: a tree's leaves are wider than its solid trunk. */
export function hides(e: Pick<Exhibit, 'at' | 'facing'>, edge: number, p: Placed, geometry: BufferGeometry, length = APPROACH.length, low = APPROACH.low): boolean {
  const { min, max } = geometry.boundingBox!;
  const k = p.scale;
  return max.y * k > low && inApproach(e, edge, p, { x0: min.x * k, x1: max.x * k, z0: min.z * k, z1: max.z * k }, length);
}

const reachOf = (model: Model, scale: number) =>
  Math.max(0, ...list(model.solid).map((f) => ('r' in f ? f.r : Math.max(f.w, f.d) / 2) + Math.hypot(f.x ?? 0, f.z ?? 0))) * scale;

/** The kit's and a country's together. A name in both throws: one would hide the other by accident. */
export function join<T>(slug: string, kit: Record<string, T>, own: Record<string, T> = {}): Record<string, T> {
  const twice = Object.keys(own).find((name) => Object.hasOwn(kit, name));
  if (twice) throw new Error(`${slug}: the kit already has a "${twice}"; use that one, or give the country's own another name`);
  return { ...kit, ...own };
}

export function layOut(world: CountryWorld, own: CountryModels): Layout {
  const models = join(world.slug, PROPS, own.models);
  const rides = join(world.slug, RIDES, own.rides);
  const coast = smooth(world.outline, true);
  const geometries = new Map<string, BufferGeometry>();
  const placed: Placed[] = [];
  const solids: Solid[] = [];

  // The usual reason a country's own model isn't found.
  const hint = own.models || own.rides ? '' : ` in the kit, and countries/${world.slug}/ has no own.ts to find its own (copy India's)`;
  const modelOf = (name: string): Model => {
    const m = models[name];
    if (!m) throw new Error(`${world.slug}: no model called "${name}"${hint}`);
    if (!geometries.has(name)) {
      const b = new Builder();
      m.draw(b);
      geometries.set(name, b.build());
    }
    return m;
  };
  const put = (o: Placement) => {
    const model = modelOf(o.model);
    const p: Placed = { model: o.model, x: o.at[0], z: o.at[1], yaw: yawOf(o.facing), scale: o.scale ?? 1 };
    const top = geometries.get(o.model)!.boundingBox!.max.y;
    placed.push(p);
    solids.push(...solidsOf(model, p, top));
    return { top: top * p.scale, radius: reachOf(model, p.scale) };
  };

  const exhibits = world.exhibits.map(put);
  world.props.forEach(put);
  const parked = world.rides.map((r) => {
    if (!rides[r.mover]) throw new Error(`${world.slug}: no ride called "${r.mover}"${hint}`);
    return { mover: rides[r.mover], at: r.at, yaw: yawOf(r.facing) };
  });

  // Scattered things keep clear of roads, water, the coast, the way ahead of the rides, the start, the exhibits' fronts and each other.
  const lanes = [...world.ground.roads.map((r) => ({ points: r.points, width: r.width ?? 3 })), ...world.ground.rivers].map((l) => ({
    line: smooth(l.points, false),
    clear: l.width / 2 + 0.9,
  }));
  const ahead = parked.flatMap(({ at, yaw }) => [0, 2.7, 5.4, 8].map((d): Vec2 => [at[0] + Math.sin(yaw) * d, at[1] + Math.cos(yaw) * d]));
  const open: Vec2[] = [world.spawn.at, ...ahead];
  // Leaves shouldn't grow through what was placed by hand; in a wood they may touch.
  const byHand = solids.length;
  const seed = world.slug.length * 101 + world.outline.length;
  const fits = (name: string, at: Vec2, scale: number, facing: number): boolean => {
    const r = Math.max(0.4, reachOf(modelOf(name), scale));
    if (!inside(at, coast) || nearest(at, coast, true).d < r + 1) return false;
    if (lanes.some((l) => nearest(at, l.line, false).d < l.clear + r)) return false;
    if (open.some((o) => Math.hypot(o[0] - at[0], o[1] - at[1]) < 3.5 + r)) return false;
    if (world.exhibits.some((e, k) => Math.hypot(e.at[0] - at[0], e.at[1] - at[1]) < exhibits[k].radius + 2.5 + r)) return false;
    const p: Placed = { model: name, x: at[0], z: at[1], yaw: yawOf(facing), scale };
    if (world.exhibits.some((e, k) => hides(e, exhibits[k].radius, p, geometries.get(name)!, APPROACH.length, LOW))) return false;
    const { min, max } = geometries.get(name)!.boundingBox!;
    const leaves = (Math.max(max.x - min.x, max.z - min.z) / 2) * scale;
    return !solids.some((o, i) => Math.hypot(o.x - at[0], o.z - at[1]) < ('r' in o ? o.r : Math.hypot(o.hw, o.hd)) + (i < byHand ? Math.max(r + 0.5, leaves) : r + 0.5));
  };
  world.scatter.forEach((s, n) => {
    for (let i = 0; i < s.count; i++) {
      // Dice of its own for each thing: moving one prop doesn't strew the whole country anew.
      const rnd = random(seed + n * 1009 + i * 31);
      for (let tries = 0; tries < 12; tries++) {
        const a = rnd() * Math.PI * 2;
        const d = Math.sqrt(rnd()) * s.radius;
        const at: Vec2 = [s.at[0] + Math.cos(a) * d, s.at[1] + Math.sin(a) * d];
        const model = s.models[Math.floor(rnd() * s.models.length)];
        const [lo, hi] = s.scale ?? [0.85, 1.2];
        const scale = lo + rnd() * (hi - lo);
        const facing = rnd() * 360;
        if (!fits(model, at, scale, facing)) continue;
        put({ model, at, scale, facing });
        break;
      }
    }
  });
  // Scattered models are drawn to try them; one that never found room isn't in the world.
  const used = new Set(placed.map((p) => p.model));
  for (const name of geometries.keys()) if (!used.has(name)) geometries.delete(name);
  return { coast, geometries, placed, solids, exhibits, rides: parked };
}
