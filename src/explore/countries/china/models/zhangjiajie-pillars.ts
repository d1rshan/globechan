import type { Builder, Model } from '../../../kit/builder';

type Point = readonly [number, number, number];
const TOWERS = [
  [-3.41, -1.32, 1.09, 0.89, 6.35, -0.36],
  [-1.36, -2.04, 0.91, 0.81, 8.75, 0.44],
  [1.38, -2.59, 0.93, 0.77, 7.08, -0.38],
  [3.55, -1.63, 1.13, 1, 5.62, 0.56],
  [0.75, 0.03, 0.71, 0.71, 6.25, 0.42],
  [-2.71, 1.11, 0.72, 0.65, 4.3, -0.22],
  [2.73, 0.9, 0.73, 0.66, 3.59, -0.31],
] as const;

const SANDSTONE = ['#beb1a0', '#c4b5a2', '#bbb2a9'];
const PINE = ['#7da383', '#91b486', '#689580'];
const LEDGES = [[0, 1.24], [0.11, 1.08], [0.24, 0.88], [0.34, 0.86], [0.36, 0.97], [0.48, 0.87], [0.65, 0.8], [0.72, 0.76], [0.75, 0.88], [0.89, 0.81], [0.94, 0.88], [0.975, 0.67], [0.99, 0.45], [1, 0.001]] as const;

function pine(b: Builder, at: Point, turn: number, size: number): void {
  b.group({ at, rot: [0, turn, 0.12], scale: size }, () => {
    b.tube([[0, -0.16, 0], [-0.09, 0.25, 0.015], [0.05, 0.56, 0.01], [0.32, 0.83, 0.01]], [0.081, 0.069, 0.056, 0.026], '#837663', {}, 6, 1);
    for (const [x, y, z, r] of [[-0.32, 0.43, -0.07, 0.37], [0.19, 0.63, 0.22, 0.42], [0.37, 0.88, -0.055, 0.42]] as const) {
      b.tube([[0, y - 0.24, 0], [x * 0.67, y - 0.07, z * 0.65], [x, y, z]], [0.047, 0.036, 0.018], '#837663', {}, 5, 1);
      b.blob(r, PINE[y > 0.8 ? 1 : 0], { at: [x, y, z], scale: [1.1, 0.42, 0.8] }, { foot: PINE[2], detail: 1, seed: x, lump: 0.12 });
    }
  });
}

function tower(b: Builder, [x, z, rx, rz, h, lean]: (typeof TOWERS)[number], seed: number): void {
  const point = (y: number, r: number, a: number, extra = 0): Point => {
    // Staggered, mostly vertical grooves along each sandstone column.
    const flute = 1 + 0.13 * Math.cos(5 * a + seed + 0.68 * y) + 0.084 * Math.sin(a * 9 + 1.4 * seed - y * 0.6);
    const round = (v: number) => Math.sign(v) * Math.abs(v) ** 0.82;
    return [x + round(Math.sin(a)) * (rx * r + extra) * flute + lean * y, 0.18 + y * h, z + round(Math.cos(a)) * (rz * r + extra) * flute + 0.24 * Math.sin(seed) * y * y];
  };
  b.loft(LEDGES.map(([y, r]) => Array.from({ length: 25 }, (_, j) => point(y, r, (j * Math.PI) / 12))), SANDSTONE[seed % 3], {}, '#8a8885');
  for (const [row, size, angle] of [[4, 0.22, 0.53], [7, 0.16, -0.75], [10, 0.32, 0.85]] as const) {
    const [y, r] = LEDGES[row];
    for (const j of [-1, 0, 1]) {
      const a = angle + j * 1.15 + seed * 1.33;
      b.blob(size * (1 + 0.16 * Math.cos(seed + j)), PINE[(j + 4) % 3], { at: point(y, r, a, -0.08), scale: [1.27, 0.72, 1.2] }, { foot: '#698a73', lump: 0.13, seed: seed + j, detail: row === 7 ? 0 : 1 });
    }
  }
  pine(b, point(0.985, 0.15, seed), seed * 2.2, 0.66 + (seed % 3) * 0.09);
  if (seed % 2) pine(b, point(0.757, 0.66, 0.4 + seed * 0.15), 1.2 + seed, 0.45);
}

export default {
  draw(b) {
    b.blob(1, '#9bb78c', { at: [0, -0.2, -0.36], scale: [5.22, 0.69, 3.57] }, { foot: '#819a7f', seed: 2, lump: 0.039, detail: 3 });
    TOWERS.forEach((p, i) => tower(b, p, i));
    // Basal woodland at the edge of the ravine, and a little lookout with railings.
    for (const [i, [x, z, radius]] of [[-4.13, 1.02, 0.57], [-3.79, 1.57, 0.42], [-1.98, 1.71, 0.38], [1.55, 1.16, 0.51], [3.29, 1.46, 0.38], [4.2, 0.13, 0.54], [1.91, -3.06, 0.48], [-2.74, -2.89, 0.6]].entries()) {
      b.blob(radius, SANDSTONE[i % 3], { at: [x, 0.14, z], rot: [0, i * 1.7, 0.18], scale: [1.07, 0.83, 0.8] }, { foot: '#94938a', seed: i, lump: 0.14 });
      b.blob(radius * 0.7, PINE[i % 3], { at: [x - 0.11, 0.24 + radius * 0.43, z + 0.11], scale: [1.16, 0.62, 0.9] }, { foot: '#6e8a75', seed: i + 2, lump: 0.15 });
    }
    for (const [i, [x, z, size]] of [[-4.21, 0.09, 0.71], [-3.28, 1.96, 0.54], [-1.63, 1.55, 0.78], [0.53, 1.95, 0.62], [2.07, 1.38, 0.52], [3.92, 0.2, 0.6], [3.21, -3.06, 0.63], [-2.54, -2.96, 0.68]].entries())
      pine(b, [x, 0.27, z], i * 1.9, size);
    b.group({ at: [-0.61, 0.02, 2.98], rot: [0, 0.24, 0] }, () => {
      for (const x of [-0.76, 0.76]) for (const z of [-0.44, 0.54])
        b.box(0.095, 0.93, 0.095, '#947359', { at: [x, 0, z] }, 0.019);
      for (let i = 0; i < 9; i++)
        b.box(0.192, 0.092, 1.18, i % 2 ? '#c49c75' : '#b88e6a', { at: [(i - 4) * 0.2, 0.32, 0] }, 0.013);
      for (const x of [-0.76, 0.76]) for (const y of [0.61, 0.83])
        b.box(0.071, 0.058, 1.11, '#ad8664', { at: [x, y, 0.04] }, 0.016);
      b.box(1.58, 0.064, 0.071, '#ad8664', { at: [0, 0.83, -0.44] }, 0.016);
    });
  },
  solid: TOWERS.map(([x, z, rx, rz]) => ({ x, z, r: Math.min(rx, rz) })),
} satisfies Model;
