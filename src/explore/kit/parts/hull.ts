/** A boat's hull: a smooth skin over its ribs, seen from inside and out. */
import { smooth } from '../../geometry';
import type { Builder, Pose } from '../builder';

/** A slice of the hull at z: half its width at the rail, and how high the rail and the keel are. */
export interface Rib {
  z: number;
  w: number;
  top: number;
  keel: number;
}

/** The ribs with more between them, on a curve. */
export function fair(ribs: readonly Rib[], steps = 2): Rib[] {
  const [w, top, keel] = (['w', 'top', 'keel'] as const).map((k) => smooth(ribs.map((r) => [r.z, r[k]] as const), false, steps));
  return w.map(([z], i) => ({ z, w: Math.max(0.02, w[i][1]), top: top[i][1], keel: keel[i][1] }));
}

/** Across a rib, from the keel to a rail: [share of the width, share of the way up]. Flat underneath. */
const SIDE = [[0, 0], [0.55, 0], [0.84, 0.18], [0.97, 0.58], [1, 1]] as const;

/** Half the hull's width inside at a height: how wide a deck fits there. */
export function widthAt(r: Rib, y: number): number {
  const up = (y - r.keel) / (r.top - r.keel);
  const i = SIDE.findIndex(([, h], k) => k > 1 && h >= up);
  if (up <= 0 || i < 0) return up <= 0 ? 0 : r.w;
  const [a, b] = [SIDE[i - 1], SIDE[i]];
  return r.w * (a[0] + ((b[0] - a[0]) * (up - a[1])) / (b[1] - a[1]));
}

export function hull(b: Builder, ribs: readonly Rib[], color: string, foot: string, pose: Pose = {}): void {
  const across = [...SIDE.map(([x, y]) => [-x, y] as const).reverse(), ...SIDE.slice(1)];
  b.loft(ribs.map((r) => across.map(([x, y]) => [x * r.w, r.keel + (r.top - r.keel) * y, r.z] as const)), color, pose, foot, true);
}
