/** Placing things on a rounded body: eyes and brows on a head, stripes round a cat. */
import type { Builder } from '../builder';

type V3 = readonly [number, number, number];
export interface Round {
  at?: V3;
  /** Half its width, height and depth. */
  size: V3;
}

/** The point at a turn from the front (0 is +z, more goes to +x) and a height, both in radians. `out` lifts it off, in shares of the size. */
export const on = ({ at = [0, 0, 0], size }: Round, turn: number, up: number, out = 0): V3 => [
  at[0] + Math.sin(turn) * Math.cos(up) * size[0] * (1 + out),
  at[1] + Math.sin(up) * size[1] * (1 + out),
  at[2] + Math.cos(turn) * Math.cos(up) * size[2] * (1 + out),
];

/** A line drawn on it through [turn, up] points, fat in the middle and thin at both ends: a stripe, a brow, a smile. */
export function stroke(b: Builder, body: Round, points: readonly (readonly [number, number])[], thick: number, color: string, ends = 0.15, out = 0): void {
  const radii = points.map((_, i) => thick * (i && i < points.length - 1 ? 1 : ends));
  b.tube(points.map(([turn, up]) => on(body, turn, up, out)), radii, color, {}, 4, 2);
}

/** A smooth line through [turn, value] points, the same on both sides: a hairline, for Builder.cap. */
export function line(points: readonly (readonly [number, number])[]): (turn: number) => number {
  return (turn) => {
    const t = Math.abs(turn);
    const i = points.findIndex(([at]) => at >= t);
    if (i < 0) return points[points.length - 1][1];
    if (!i) return points[0][1];
    const [[a, from], [b, to]] = [points[i - 1], points[i]];
    const k = (t - a) / (b - a);
    return from + (to - from) * k * k * (3 - 2 * k);
  };
}
