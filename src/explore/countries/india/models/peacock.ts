import type { Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

/** A flat round spot, seen from the front only: there are sixty of them. */
const disc = (r: number, n: number) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 6.283) * r, Math.sin((i / n) * 6.283) * r] as const);

export default {
  // India's national bird, its fan up: three rows of feathers, each with an eye.
  draw: (b) => {
    b.group({ at: [0, 0.62, -0.18], rot: [-0.22, 0, 0] }, () => {
      ([[1.6, 13, 1.32, '#8ad8b4', 0], [1.17, 10, 1.26, '#62c3ae', 0.05], [0.76, 7, 1.2, '#5aaed0', 0.1]] as const).forEach(([r, n, wide, color, z]) => {
        for (let i = 0; i < n; i++) {
          const a = ((i / (n - 1)) * 2 - 1) * wide;
          b.group({ rot: [0, 0, -a], at: [0, 0, z] }, () => {
            b.leaf(r * 1.02, r * 0.3, color, { rot: [-Math.PI / 2, 0, 0], at: [0, 0, 0] }, { steps: 2, wide: 0.86, droop: 0.12, fold: 0.05 });
            b.cyl(0.17, 0.17, 0.03, color, { at: [0, r * 0.97, 0], rot: [Math.PI / 2, 0, 0] }, 9);
            b.relief(disc(0.115, 9), 0, '#ffdf94', { at: [0, r * 0.97, 0.04] }).relief(disc(0.07, 7), 0, '#4d6fc4', { at: [0, r * 0.96, 0.05] });
          });
        }
      });
    });
    // Its real tail, brown and short, props the fan up from behind.
    b.group({ at: [0, 0.62, -0.3], rot: [-0.22, Math.PI, 0] }, () => {
      for (let i = 0; i < 7; i++) b.group({ rot: [0, 0, (i - 3) * 0.36] }, () => b.leaf(0.82, 0.34, i % 2 ? '#d9b08a' : '#c99a78', { rot: [-Math.PI / 2, 0, 0] }, { steps: 2, wide: 0.75, droop: 0.1, fold: 0.05, foot: '#a87f66' }));
    });
    const blue = '#5b86e0';
    b.blob(0.36, blue, { at: [0, 0.6, 0.05], scale: [0.9, 0.9, 1.15] }, { foot: '#3f6bc0', lump: 0, detail: 2 });
    b.tube([[0, 0.68, 0.25], [0, 1, 0.44], [0, 1.32, 0.4]], [0.24, 0.13, 0.12], blue, {}, 8, 2);
    b.ball(0.23, blue, { at: [0, 1.42, 0.43] }, 12).cone(0.055, 0.2, '#ffc861', { at: [0, 1.38, 0.63], rot: [Math.PI / 2 + 0.15, 0, 0] }, 5);
    for (const s of [-1, 1]) {
      b.ball(0.095, C.white, { at: [s * 0.13, 1.45, 0.575], scale: [0.85, 1, 0.6] }, 8).ball(0.065, C.ink, { at: [s * 0.142, 1.45, 0.615], scale: [0.8, 1.15, 0.5] }, 7).ball(0.024, C.white, { at: [s * 0.15, 1.485, 0.648] }, 4);
      b.ball(0.05, '#a9b6ff', { at: [s * 0.18, 1.35, 0.56], scale: [1, 0.7, 0.6] }, 5);
      b.blob(0.3, '#f0d9b0', { at: [s * 0.29, 0.6, -0.02], scale: [0.36, 0.66, 1.15], rot: [0.35, s * 0.12, 0] }, { foot: '#d3ab82', lump: 0.02 });
      b.cyl(0.03, 0.035, 0.32, '#c99a78', { at: [s * 0.13, 0, 0.08] }, 5).box(0.16, 0.05, 0.22, '#c99a78', { at: [s * 0.13, 0, 0.14] }, 0);
      b.cyl(0.012, 0.012, 0.2, '#3f6bc0', { at: [s * 0.03, 1.58, 0.4], rot: [-0.2, 0, -s * 0.35] }, 3).ball(0.05, '#5fc0ae', { at: [s * 0.1, 1.8, 0.36] }, 5);
    }
    b.cyl(0.012, 0.012, 0.24, '#3f6bc0', { at: [0, 1.6, 0.4], rot: [-0.2, 0, 0] }, 3).ball(0.05, '#5fc0ae', { at: [0, 1.85, 0.35] }, 5);
  },
  solid: { w: 2, d: 0.9 },
} satisfies Model;
