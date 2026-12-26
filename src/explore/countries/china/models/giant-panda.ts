import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const FUR = '#fff9e9';
const SHADE = '#e7ddd1';
const DARK = '#3b3948';
const PAW = '#7a626b';

function panda(b: Builder, cub = false): void {
  const d = (n: number) => cub ? Math.max(6, n - 4) : n;
  b.blob(1, FUR, { at: [0, 0.99, -0.12], scale: [1, 1.02, 0.8] }, { foot: SHADE, lump: 0.022, detail: 3 });
  b.ball(1, DARK, { at: [0, 1.54, -0.1], scale: [1.02, 0.59, 0.73] }, d(17));
  b.ball(0.25, FUR, { at: [0, 0.5, -0.86], scale: [1, 0.8, 0.9] }, d(10));

  for (const s of [-1, 1]) {
    b.ball(0.57, DARK, { at: [s * 0.66, 0.46, 0.31], scale: [0.94, 0.81, 1.24], rot: [-0.1, s * 0.35, 0] }, d(14));
    b.group({ at: [s * 0.78, 0.43, 0.83], rot: [-0.24, s * 0.28, 0] }, () => {
      b.ball(0.23, PAW, { scale: [0.84, 0.81, 0.26] }, d(10));
      for (const x of [-0.12, 0, 0.12])
        b.ball(0.055, PAW, { at: [x, 0.19, -0.002], scale: [1, 0.8, 0.45] }, 6);
    });
    b.ball(0.38, DARK, {
      at: [s * 0.71, cub ? 1.04 : 1.23 + s * 0.13, 0.43],
      rot: [-0.7, 0, -s * 0.55],
      scale: [0.87, 1.59, 0.9],
    }, d(13));
  }

  b.group({ at: [0, 2.2, 0.16], rot: [cub ? -0.17 : 0.05, cub ? -0.19 : 0.04, cub ? -0.13 : 0.09] }, () => {
    b.ball(1, FUR, { scale: [1, 0.83, 0.8] }, d(20));
    for (const s of [-1, 1]) {
      b.group({ at: [s * 0.73, 0.64, -0.04], rot: [0, s * 0.28, -s * 0.27] }, () => {
        b.ball(0.36, DARK, { scale: [1, 1.03, 0.63] }, d(12));
        b.ball(0.22, '#62525c', { at: [0, 0.015, 0.17], scale: [1, 0.96, 0.32] }, d(10));
      });
      // Eye patches follow the curve of the cheeks, tapering upwards towards the nose.
      b.patch(1, [[-0.18, 0.11], [-0.13, -0.18], [0.02, -0.27], [0.2, -0.19], [0.23, 0.06], [0.12, 0.26], [-0.06, 0.28]].map(([x, y]) => [s * x, y] as const), DARK,
        { rot: [-0.025, s * 0.45, -s * 0.32], scale: [1, 0.83, 0.8] }, 0.03, 3);
      b.group({ at: [s * 0.421, 0.094, 0.722], rot: [0, s * 0.38, 0] }, () => {
        b.ball(0.105, '#292735', { scale: [0.92, 1.12, 0.62] }, d(11));
        b.ball(0.036, C.white, { at: [-0.025, 0.038, 0.06] }, 6);
        b.ball(0.014, '#eadfdc', { at: [0.031, -0.037, 0.063] }, 5);
      });
      b.ball(0.21, '#fffdf1', { at: [s * 0.14, -0.25, 0.714], scale: [1.16, 0.74, 0.8] }, d(12));
      b.tube([[0, -0.243, 0.885], [s * 0.1, -0.316, 0.873], [s * 0.171, -0.287, 0.865]], [0.021, 0.022, 0.012], DARK, {}, 5);
    }
    b.ball(0.145, DARK, { at: [0, -0.179, 0.84], scale: [1.14, 0.65, 0.63] }, d(12));
    b.ball(0.039, '#a38f93', { at: [-0.045, -0.15, 0.919], scale: [1.08, 0.51, 0.32] }, 6);
  });
}

const BAMBOO = '#94b974';
const NODE = '#688f64';

function grove(b: Builder, heights: readonly number[]): void {
  heights.forEach((h, i) => {
    b.group({ at: [i * 0.26, 0, (i % 2) * 0.24], rot: [0.05 - i * 0.06, 0.8 * i, (i - 1) * 0.12] }, () => {
      b.cyl(0.043, 0.082, h, BAMBOO, {}, 8);
      for (let y = 0.45; y < h; y += 0.57)
        b.cyl(0.075 - (y / h) * 0.026, 0.077 - (y / h) * 0.026, 0.041, NODE, { at: [0, y, 0] }, 8);
      for (const [j, turn] of [0.2, 2.35, 4.1].entries()) {
        b.group({ at: [0, h * (0.58 + j * 0.15), 0], rot: [0, turn, 0] }, () => {
          b.tube([[0, 0, 0], [0.06, 0.12, 0.22], [0.02, 0.27, 0.48]], [0.032, 0.024, 0.013], NODE, {}, 5);
          for (const [x, y, z, a] of [[0.02, 0.06, 0.12, -1.04], [0.05, 0.12, 0.23, 1.32], [0.03, 0.19, 0.36, -0.45], [0.02, 0.27, 0.47, 0.6]] as const)
            b.leaf(0.52, 0.123, a < 0 ? '#99c981' : '#79ae77', { at: [x, y, z] }, { turn: a, lift: 0.49, droop: 0.7, steps: 3 });
        });
      }
    });
  });
}

export default {
  draw(b) {
    b.blob(1, '#a9c997', { at: [0, -0.04, 0], scale: [2.85, 0.33, 1.7] }, { seed: 5, lump: 0.035, detail: 3, foot: '#819e7b' });
    b.group({ at: [-0.61, 0.28, 0.13] }, () => panda(b));
    b.group({ at: [1.16, 0.27, 0.62], rot: [0, 0.22, 0], scale: 0.59 }, () => panda(b, true));
    // A shoot is held between the adult's lifted forepaw and muzzle.
    b.tube([[-1.53, 0.65, 0.75], [-1.22, 1.27, 0.83], [-0.94, 1.96, 0.99], [-0.67, 2.34, 1.02]], [0.062, 0.052, 0.034, 0.022], BAMBOO, {}, 7);
    for (const [x, y, z, turn] of [[-1.34, 1.11, 0.79, -1.2], [-1.09, 1.58, 0.92, 1.22], [-0.97, 1.89, 0.97, -1.05], [-0.66, 2.33, 1.02, 0.81]] as const)
      b.leaf(0.48, 0.128, '#90bf78', { at: [x, y, z] }, { turn, lift: 0.55, droop: 0.83 });
    b.group({ at: [-2.23, 0.08, -0.73], rot: [0, -0.4, 0] }, () => grove(b, [2.64, 3.66, 3.05]));
    b.group({ at: [1.68, 0.13, -0.88], rot: [0, 0.5, -0.16] }, () => grove(b, [2.8, 3.45]));
    for (const [x, z, r] of [[-2.18, 0.62, 0.38], [2.39, 0.17, 0.28], [1.97, -0.87, 0.31], [-1.66, -1.22, 0.4]])
      b.blob(r, '#b9b9ad', { at: [x, 0.1, z], scale: [1, 0.67, 0.76] }, { seed: x, foot: '#8c9b8c' });
  },
  solid: [{ x: -0.66, z: 0.08, r: 0.92 }, { x: 1.18, z: 0.58, r: 0.56 }, { x: -2, z: -0.74, r: 0.35 }, { x: 1.8, z: -0.86, r: 0.27 }],
} satisfies Model;
