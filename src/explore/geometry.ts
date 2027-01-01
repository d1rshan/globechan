/** Plane geometry for the worlds: map projection, smoothing, polygons. No three.js, no DOM. */
import type { Vec2 } from './types';

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Places by latitude and longitude, as world positions: `centre` lands on [0, 0]. */
export function projection(centreLat: number, centreLng: number, unitsPerDegree: number) {
  const k = Math.cos((centreLat * Math.PI) / 180);
  return (lat: number, lng: number): Vec2 => [(lng - centreLng) * k * unitsPerDegree, (centreLat - lat) * unitsPerDegree];
}

/** Compass degrees to a yaw where forward is (sin yaw, cos yaw): three's rotation.y for a model facing +z. */
export const yawOf = (compass = 180) => Math.PI - (compass * Math.PI) / 180;

/** The shortest way round from one angle to another. */
export const angleTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** A Catmull-Rom curve through the points, `steps` per span. */
export function smooth(points: readonly Vec2[], closed: boolean, steps = 6): Vec2[] {
  const n = points.length;
  const at = (i: number) => (closed ? points[(i + n) % n] : points[clamp(i, 0, n - 1)]);
  const out: Vec2[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const f = (k: 0 | 1) =>
        0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  }
  if (!closed) out.push(points[n - 1]);
  return out;
}

export function inside(p: Vec2, poly: readonly Vec2[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > p[1] !== zj > p[1] && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}

/** The nearest point on a line of points, and how far it is. */
export function nearest(p: Vec2, line: readonly Vec2[], closed: boolean): { x: number; z: number; d: number } {
  let [bestX, bestZ] = line[0];
  let bestD = Infinity;
  let a = closed ? line[line.length - 1] : line[0];
  for (let i = closed ? 0 : 1; i < line.length; i++) {
    const [ax, az] = a;
    a = line[i];
    const dx = a[0] - ax;
    const dz = a[1] - az;
    const t = clamp(((p[0] - ax) * dx + (p[1] - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const x = ax + dx * t;
    const z = az + dz * t;
    const ex = p[0] - x;
    const ez = p[1] - z;
    // Either axis alone can rule out a segment without computing its Euclidean distance.
    if (Math.abs(ex) > bestD || Math.abs(ez) > bestD) continue;
    const d = Math.hypot(ex, ez);
    if (d < bestD) {
      bestX = x;
      bestZ = z;
      bestD = d;
    }
  }
  return { x: bestX, z: bestZ, d: bestD };
}

export function bounds(points: readonly Vec2[]) {
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
}

/** Seeded random numbers (mulberry32), so a world is strewn the same way every visit. */
export function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
