/** Thick straw roofs, laid in shaggy courses. */
import type { Builder } from '../builder';

export interface Thatch {
  /** The ridge's height, half the width at the eaves, and how high those are. */
  ridge: number;
  half: number;
  eave: number;
  /** Half its length along z: at the ridge, and at the eaves. */
  long: readonly [ridge: number, eave: number];
  thick: number;
  /** One for each course, from the ridge down. */
  tones: readonly string[];
  /** The cut ends of the straw, and its shade. */
  foot: string;
  /** The straw just under the course above, in its shade. */
  shade: string;
  /** What has settled on it, per side (1 is +x): moss, snow. `z` from -1 to 1 along the course, `wide` in the same, `high` its share of the course; `hangs` from under the course above, in drips. */
  patches?: readonly { side: 1 | -1; course: number; z: number; wide: number; high: number; hangs?: boolean; color: string; foot: string }[];
}

type V3 = readonly [number, number, number];

/** Both slopes of a steep straw roof with its ridge along z, open at the gables. */
export function thatch(b: Builder, { ridge, half, eave, long, thick, tones, foot, shade, patches = [] }: Thatch): void {
  const slope = Math.hypot(half, ridge - eave);
  const [nx, ny] = [(ridge - eave) / slope, half / slope];
  const count = tones.length;
  const reach = (u: number) => long[0] + (long[1] - long[0]) * u;
  // Shorter courses at the top, so they look even from below.
  const start = (i: number) => (i / count) ** 0.92;

  for (const s of [1, -1] as const) {
    /** A point `u` of the way down, `n` out from the rafters. */
    const at = (u: number, n: number, z: number): V3 => [s * (half * u + nx * n), ridge + (eave - ridge) * u + ny * n, z];
    const skin = (lines: V3[][], color: string, low?: string) => b.loft(s > 0 ? lines : lines.map((l) => [...l].reverse()), color, {}, low);

    // The slab itself: its underside and its thick ends.
    skin([0, 0.5, 1.01].map((u) => {
      const z = reach(u) - 0.08;
      return [at(u, 0.62 * thick, z), at(u, 0.12 * thick, z), at(u, 0, z - 0.14), at(u, 0, -z + 0.14), at(u, 0.12 * thick, -z), at(u, 0.62 * thick, -z)];
    }), foot);

    tones.forEach((tone, i) => {
      const [from, to] = [start(i), start(i + 1)];
      const last = i === count - 1;
      const n = 13;
      // Across the course: over both ends, and in uneven tufts between them.
      const across = Array.from({ length: n }, (_, j) => (j / (n - 1)) * 2 - 1);
      const line = (u: (j: number) => number, out: number) => across.map((k, j) => {
        const edge = j === 0 || j === n - 1;
        const down = u(j);
        return at(down, edge ? out - 0.5 * thick : out + 0.035 * Math.sin(j * 2.3 + i), k * (reach(down) + (edge ? 0.05 : 0)));
      });
      const tuft = (j: number) => to + 0.009 + 0.013 * Math.sin(j * 2.2 + i * 1.9 + s) + 0.008 * Math.sin(j * 3.7 + i) + (last ? 0.02 : 0);
      const rim = line(tuft, thick * 1.07);
      skin([line(() => Math.max(0, from - 0.02), thick * 0.88), line(() => (from + to) / 2, thick), rim], shade, tone);
      // Its cut edge, tucked in under it.
      skin([rim, line(() => to - 0.004, thick * (last ? 0.1 : 0.82))], foot);
    });

    for (const { side, course, z, wide, high, hangs, color, foot: low } of patches) {
      if (side !== s) continue;
      const [from, to] = [start(course), start(course + 1)];
      const n = 9;
      const row = (k: number) => Array.from({ length: n }, (_, j) => {
        const t = (j / (n - 1)) * 2 - 1;
        const round = Math.sqrt(1 - t * t);
        // A soft, uneven oval, whose rim sinks in.
        const u = hangs
          ? from + (to - from) * high * (1 - k) * round ** 0.5 * (0.72 + 0.28 * Math.sin(j * 2.4 + course + side))
          : to - 0.012 - (to - from) * high * (0.5 + (k - 0.5) * round ** 0.8 * (1 + 0.22 * Math.sin(j * 2.1 + course + side)));
        const share = (u - from) / (to - from);
        const rimmed = k === 0 || k === 1 || Math.abs(t) === 1;
        return at(u, thick * (0.88 + 0.19 * share) + (rimmed ? -0.05 : 0.12), (z + t * wide) * reach(u));
      });
      skin([row(1), row(0.72), row(0.25), row(0)], color, low);
    }
  }
}
