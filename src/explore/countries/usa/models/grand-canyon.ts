import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

// Cross sections along the Colorado. Each runs from the water, over the
// broken lip of the rim, to the outside of the cutaway: x/z pairs, then height.
type Section = readonly [number, number, number, number, number, number, number];

const NORTH: Section[] = [
  [-3.85, 5, -5.98, 4.45, -6.58, 4.49, 1.15],
  [-3.64, 4.28, -5.63, 3.62, -6.92, 3.87, 2.13],
  [-3.1, 3.64, -5.37, 3.27, -6.91, 2.63, 3.41],
  [-2.01, 3.02, -4.46, 2.46, -6.87, 1.61, 4.07],
  [-1.23, 2.47, -4.07, 1.82, -6.98, 0.67, 4.15],
  [-0.93, 2.01, -4.82, 0.95, -6.78, -0.12, 4.38],
  [-1.32, 1.51, -4.58, 0.43, -6.89, -1.14, 4.89],
  [-2.35, 0.97, -5.09, -0.49, -6.77, -2.18, 5.14],
  [-2.89, 0.31, -5.01, -1.18, -6.92, -3.2, 5.05],
  [-2.94, -0.51, -4.85, -2.33, -6.66, -4.36, 5.19],
  [-2.58, -1.21, -3.79, -3.34, -5.49, -4.85, 5.26],
  [-1.94, -1.78, -2.88, -3.09, -4.25, -4.91, 5.14],
  [-1.25, -2.03, -2.19, -3.38, -2.63, -4.82, 5.07],
  [-0.29, -2.19, -0.86, -3.79, -1.46, -4.93, 4.78],
  [0.74, -2.13, 0.29, -3.58, -0.12, -4.84, 4.72],
  [1.99, -1.84, 1.32, -3.41, 1.14, -4.81, 5.14],
  [2.79, -1.65, 2.41, -2.66, 2.32, -4.99, 5.42],
  [3.74, -1.54, 3.31, -2.59, 3.59, -4.84, 5.49],
  [4.61, -1.68, 4.31, -3.2, 4.82, -4.91, 5.25],
  [5.47, -2, 5.15, -3.02, 5.91, -4.78, 5.17],
  [6.17, -2.36, 5.87, -3.47, 6.74, -4.16, 4.39],
  [7, -2.58, 6.67, -3.37, 6.85, -3.74, 3.74],
];

const SOUTH: Section[] = [
  [-1.66, 5, 2.04, 4.57, 4.14, 4.88, 0.89],
  [-1.49, 4.78, 2.51, 4.35, 5.14, 4.87, 1.16],
  [-1.07, 4.49, 3.64, 4.26, 6.05, 4.78, 1.52],
  [-0.03, 4.02, 4.25, 4.07, 6.64, 4.66, 1.67],
  [0.82, 3.37, 4.59, 3.62, 6.9, 4.44, 2.12],
  [1.16, 2.45, 4.92, 3.34, 6.89, 4.14, 2.78],
  [1.08, 1.67, 4.73, 3.1, 6.88, 3.92, 3.07],
  [0.63, 0.95, 4.19, 2.91, 6.9, 3.75, 3.41],
  [-0.24, 0.38, 3.98, 2.66, 6.94, 3.54, 3.78],
  [-0.87, -0.02, 3.46, 2.37, 6.95, 3.26, 3.86],
  [-1.01, -0.28, 3.37, 2.17, 6.93, 3.06, 3.93],
  [-0.76, -0.57, 3.41, 1.92, 6.85, 2.79, 4.05],
  [-0.32, -0.7, 3.65, 1.57, 6.84, 2.58, 4.1],
  [0.25, -0.72, 4.29, 1.41, 6.88, 2.26, 4.16],
  [0.88, -0.59, 4.54, 1.17, 6.82, 1.91, 4.21],
  [1.55, -0.37, 4.41, 0.89, 6.87, 1.48, 4.49],
  [2.31, -0.12, 4.89, 0.57, 6.82, 1.12, 4.5],
  [3.29, 0.02, 5.26, 0.51, 6.81, 0.84, 4.4],
  [4.67, -0.06, 5.71, 0.28, 6.87, 0.48, 4.12],
  [5.66, -0.31, 5.95, 0.11, 6.79, 0.22, 3.8],
  [6.39, -0.62, 6.39, -0.14, 6.83, -0.04, 3.47],
  [7, -0.88, 6.7, -0.34, 6.86, -0.26, 3.18],
];

// Fraction of height and setback. Steep faces alternate with talus slopes.
const STRATA = [
  ['#8d4850', '#b96854', [[0, 0], [0.12, 0.054], [0.18, 0.079]]],
  ['#ce7850', '#f4ab72', [[0.18, 0.079], [0.24, 0.145], [0.28, 0.251]]],
  ['#a1443e', '#cc6147', [[0.28, 0.251], [0.37, 0.27], [0.44, 0.29]]],
  ['#df8151', '#f3ad6e', [[0.44, 0.29], [0.49, 0.38], [0.51, 0.53]]],
  ['#b35147', '#db7353', [[0.51, 0.53], [0.59, 0.55], [0.68, 0.58]]],
  ['#d9754a', '#f3a562', [[0.68, 0.58], [0.73, 0.67], [0.76, 0.85]]],
  ['#c76246', '#e88a5a', [[0.76, 0.85], [0.86, 0.87], [0.92, 0.89]]],
  ['#ed9f65', '#ffdb95', [[0.92, 0.89], [0.96, 0.91], [0.99, 0.94], [1, 1]]],
] as const;

function wall(b: Builder, sections: Section[]): void {
  const ring = (rise: number, cut: number) => {
    const inside = sections.map(([x, z, u, v, , , h], i) => {
      const spur = Math.sin(i * 2.63) * 0.072 + 0.09 * Math.cos(1.27 * i);
      const t = cut + spur * Math.sin(cut * Math.PI);
      return [x + (u - x) * t, 0.17 + rise * h + 0.16 * Math.sin(i * 1.8 + cut) * Math.sin(rise * Math.PI), z + (v - z) * t] as const;
    });
    const outside = sections.map(([, , , , x, z, h]) => [x * (1 - cut * 0.038), 0.17 + rise * h, z * (1 - cut * 0.05)] as const);
    return [...inside, ...outside.reverse(), inside[0]];
  };
  for (const [foot, color, profile] of STRATA) {
    b.loft(profile.map(([h, t]) => ring(h, t)), color, {}, foot);
  }
  const rim = ring(1, 1);
  const inner = rim.slice(0, sections.length);
  const outer = rim.slice(sections.length, -1).reverse();
  b.loft([inner, outer], '#ffdc9f', {}, '#f2b874');
}

// Buttresses descend from the rim, with a little broken cap rock on each.
function spur(b: Builder, x: number, z: number, w: number, d: number, h: number): void {
  const row = (rise: number, cut: number) => Array.from({ length: 17 }, (_, i) => {
    const a = i * Math.PI / 8;
    const r = (1.02 - 0.64 * cut) * (1 + 0.15 * Math.cos(5 * a + x) + 0.09 * Math.cos(7 * a + z));
    return [x + Math.sin(a) * w * r, 0.17 + h * rise, z + Math.cos(a) * d * r] as const;
  });
  for (const [foot, color, profile] of STRATA) {
    b.loft(profile.map(([y, t]) => row(y, t)), color, {}, foot);
  }
  b.loft([row(1, 1), row(1.01, 1.59375)], '#f7bd7c');
}

function pinyon(b: Builder, x: number, y: number, z: number, size: number): void {
  b.group({ at: [x, y, z], scale: size }, () => {
    b.tube([[0, -0.38, 0], [0.11, 0.36, 0], [0.04, 0.79, 0.09]], [0.14, 0.11, 0.055], C.woodDeep);
    b.blob(0.39, '#79aa70', { at: [0.02, 0.85, 0.11], scale: [0.96, 1.17, 1.03] }, { foot: '#467f6a' });
    b.blob(0.29, C.leafDeep, { at: [-0.19, 0.59, -0.08] }, { foot: '#487966' });
    b.blob(0.24, C.leaf, { at: [0.31, 0.58, 0] }, { foot: '#487966' });
  });
}

export default {
  draw: (b) => {
    b.box(14, 0.32, 10, '#b25a4b', { at: [0, -0.02, 0] }, 0.16);
    wall(b, NORTH);
    wall(b, [...SOUTH].reverse());
    spur(b, -4.33, 2.66, 1.67, 1.73, 3.58);
    spur(b, -3.98, 1.89, 1.42, 1.1, 2.66);
    spur(b, -3.91, -2.51, 1.31, 1.47, 4.62);
    spur(b, -2.29, -3.25, 1.16, 0.99, 3.21);
    spur(b, 1.97, -3.29, 1.18, 1.43, 4.91);
    spur(b, 3.34, -2.83, 1.13, 1.24, 3.71);
    spur(b, 3.11, 1.75, 1.31, 1.26, 3.68);
    spur(b, 2.36, 1.14, 1.53, 1.02, 2.23);
    spur(b, 3.47, 3.42, 1.9, 1.23, 2.66);
    spur(b, 0.12, -3.52, 1.62, 1.31, 3.39);
    spur(b, 1.81, 3.71, 1.43, 0.97, 1.58);
    for (const [x, z, r] of [[-5.58, 4.48, 0.44], [-4.93, 4.64, 0.23], [-4.32, 4.46, 0.29], [1.01, 4.63, 0.27], [1.42, 4.54, 0.38], [2.13, 4.61, 0.42]]) {
      b.blob(r, '#f9b370', { at: [x, 0.44, z], scale: [1.29, 1.17, 0.83] }, { foot: '#ba5346' });
      b.blob(r * 0.57, C.leafLight, { at: [x - 0.25, 0.43, z + 0.19] }, { foot: C.leafDeep, detail: 0 });
    }
    pinyon(b, -5.49, 4.14, 1.81, 0.89);
    pinyon(b, -5.98, 4.09, 2.21, 0.53);
    pinyon(b, -5.49, 5.24, -2.64, 0.81);
    pinyon(b, -4.86, 5.32, -3.12, 0.46);
    pinyon(b, 2.67, 5.49, -3.74, 0.84);
    pinyon(b, 3.24, 5.57, -3.39, 0.61);
    pinyon(b, 5.57, 4.45, 1.21, 0.87);
    pinyon(b, 5.95, 4.04, 2.31, 0.54);
    // The near bend exits through the front edge. Upstream the water turns
    // out of sight behind the spur and leaves through the right-hand edge.
    const river = NORTH.map(([x, z], i) => {
      const [u, v] = SOUTH[i];
      const y = i === 0 || i === NORTH.length - 1 ? 0.14 : 0.36;
      return [[x - (u - x) * 0.1, y, z - (v - z) * 0.1], [u + (u - x) * 0.1, y, v + (v - z) * 0.1]] as const;
    });
    b.loft(river, '#64d2ca', {}, '#49bcb6');
    for (const i of [1, 2, 4, 7, 9, 11, 14, 17, 19]) {
      const [[x, , z], [u, , v]] = river[i];
      const t = 0.5 + 0.22 * Math.sin(i);
      b.ball(0.09, C.sky, { at: [x + (u - x) * t, 0.36, z + (v - z) * t], scale: [0.74, 0.21, 2.42], rot: [0, Math.atan2(z - v, u - x), 0] }, 6);
    }
  },
  solid: { w: 14, d: 10 },
} satisfies Model;
