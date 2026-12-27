import type { Builder, Model } from '../../../kit/builder';
import { steam } from '../../../kit/parts/food';

const CELADON = '#b7d9bf';
const GLAZE = '#e1ead1';
const WOOD = '#ad8760';
const BAMBOO = '#d1ad75';
const LEAVES = ['#72915b', '#92a761', '#a5b173', '#647f4f'];
const BREW = '#d6dc8c';

function harvest(b: Builder): void {
  b.lathe([[0, 0], [0.36, 0], [0.55, 0.14], [0.75, 0.43], [0.78, 0.48], [0.74, 0.51], [0.69, 0.47], [0.51, 0.2], [0.35, 0.1], [0, 0.1]], BAMBOO, {}, 28, WOOD);
  for (const [r, y] of [[0.43, 0.09], [0.53, 0.16], [0.62, 0.26], [0.69, 0.38], [0.77, 0.485]])
    b.torus(r, 0.022, y > 0.4 ? '#edcd91' : WOOD, { at: [0, y, 0], rot: [-Math.PI / 2, 0, 0] });
  b.ring(16, 0, (i) => b.tube([[0, 0.077, 0.445], [i % 2 ? 0.04 : -0.04, 0.26, 0.638], [0, 0.465, 0.764]], [0.015, 0.023, 0.016], i % 2 ? '#e0bd82' : '#c6a272', {}, 5, 1));
  b.ball(0.57, '#7b9355', { at: [0, 0.31, 0], scale: [1, 0.21, 1] }, 16);
  for (let i = 0; i < 31; i++) {
    const turn = i * 2.39996;
    const r = 0.48 * Math.sqrt(i / 30);
    b.leaf(0.19 + 0.09 * Math.sin(i * 1.7) ** 2, 0.063, LEAVES[i % LEAVES.length], { at: [r * Math.cos(turn), 0.4 - r * 0.13, r * Math.sin(turn)] }, { lift: 0.12 + 0.28 * (i % 3), droop: 0.4, turn, steps: 3 });
  }
}

function cup(b: Builder): void {
  // Shallow celadon cup, looking into the pale infusion and the flat, unrolled leaves.
  b.lathe([[0, 0], [0.41, 0], [0.49, 0.055], [0.45, 0.13], [0.62, 0.19], [0.78, 0.34], [0.88, 0.55], [0.94, 0.79], [0.928, 0.84], [0.868, 0.835], [0.83, 0.65], [0.74, 0.44], [0.58, 0.28], [0.36, 0.22], [0, 0.22]], GLAZE, {}, 32, '#8db59f');
  b.cyl(0.851, 0.832, 0.043, BREW, { at: [0, 0.65, 0] }, 32);
  b.torus(0.873, 0.018, '#7ea98f', { at: [0, 0.545, 0], rot: [-Math.PI / 2, 0, 0] });
  for (const [x, z, turn, r] of [[0.26, 0.29, 1.8, 0.27], [0.15, -0.17, 4.1, 0.35], [-0.26, 0.31, 4.7, 0.33], [-0.29, -0.42, 0.9, 0.33], [0.18, 0.16, 0.2, 0.28], [0.29, -0.53, -0.7, 0.34], [-0.5, 0.017, 0.36, 0.26]] as const)
    b.leaf(r, r * 0.25, LEAVES[r > 0.3 ? 1 : 0], { at: [x, 0.696, z] }, { turn, droop: 0.13, lift: 0.09 });
  for (const [turn, w] of [[0.35, 0.32], [3.23, 0.26]] as const) {
    const arc = Array.from({ length: 9 }, (_, i) => {
      const a = turn + (i / 8) * w * 2;
      return [Math.sin(a) * 0.74, 0.7, Math.cos(a) * 0.74] as const;
    });
    b.tube(arc, [0.009, 0.013, 0.007], '#eee7ae', {}, 5, 1);
  }
}

function teapot(b: Builder): void {
  b.lathe([[0, 0], [0.37, 0], [0.53, 0.09], [0.67, 0.27], [0.7, 0.47], [0.63, 0.67], [0.47, 0.83], [0, 0.87]], CELADON, {}, 24, '#8db59f');
  b.lathe([[0, 0.77], [0.45, 0.77], [0.5, 0.82], [0.48, 0.88], [0.34, 0.94], [0.15, 0.99], [0.085, 1.06], [0.105, 1.13], [0.076, 1.2], [0, 1.22]], GLAZE, {}, 24);
  b.tube([[0.51, 0.28, 0.02], [0.77, 0.45, 0.03], [0.92, 0.71, 0.04], [1.15, 0.84, 0.04]], [0.175, 0.15, 0.104, 0.08], CELADON, {}, 12, 3);
  b.ball(0.055, '#718e76', { at: [1.151, 0.842, 0.04], rot: [0, 0, -1.05], scale: [1, 0.29, 1] }, 9);
  b.tube([[-0.61, 0.25, 0], [-0.99, 0.31, 0], [-1.12, 0.63, 0], [-0.94, 0.85, 0], [-0.54, 0.7, 0]], [0.084, 0.073, 0.072, 0.076, 0.09], CELADON, {}, 10, 3);
}

export default {
  draw(b) {
    // A few curved rows of tea bushes climbing the ridge behind the tasting table.
    b.blob(1, '#96b683', { at: [0, -0.1, -1.06], scale: [3.62, 0.83, 1.75] }, { foot: '#839774', detail: 3, lump: 0.034, seed: 4 });
    for (const [row, h, z, spread] of [[0, 0.49, -0.48, 3], [1, 0.61, -1.27, 2.88], [2, 0.55, -2.03, 2.75]] as const) {
      for (let i = 0; i < 11; i++) {
        const t = (i - 5) / 5;
        b.blob(0.37, ['#8db76d', '#a6c37a', '#97b875'][(i + 2 * row) % 3], { at: [t * spread, h - 0.27 * t ** 2, z - 0.21 * t ** 2], scale: [1.13, 0.87, 0.93] }, { foot: '#678e5f', seed: i + 4 * row, detail: 1, lump: 0.11 });
      }
    }
    b.group({ at: [0, 0, 1.05], rot: [0, -0.08, 0] }, () => {
      for (const x of [-1.89, 1.89]) for (const z of [-0.74, 0.74])
        b.box(0.25, 1.18, 0.25, WOOD, { at: [x, 0, z] }, 0.06);
      for (const z of [-0.77, 0.77])
        b.box(4.04, 0.22, 0.15, WOOD, { at: [0, 0.84, z] }, 0.037);
      b.box(4.55, 0.23, 2, '#d8b17e', { at: [0, 1.02, 0] }, 0.085);
      for (const z of [-0.48, 0.47])
        b.box(4.31, 0.015, 0.025, '#c5a076', { at: [0, 1.249, z] }, 0);
      b.group({ at: [0.49, 1.26, 0.13], scale: 0.95 }, () => cup(b));
      b.group({ at: [-1.01, 1.26, -0.12], rot: [0, 0.28, 0], scale: 0.78 }, () => teapot(b));
      b.group({ at: [1.58, 1.26, -0.37], rot: [-0.13, 0, 0.14], scale: 0.73 }, () => harvest(b));
      // A fresh tip next to the basket shows the two leaves and a bud before the pan.
      b.group({ at: [1.66, 1.27, 0.62], rot: [0, -1.23, 0] }, () => {
        b.tube([[0, 0, 0], [0.01, 0.075, 0.21], [0.038, 0.13, 0.4]], [0.027, 0.023, 0.012], '#769968', {}, 6, 2);
        b.leaf(0.35, 0.112, '#8fb875', { at: [0.014, 0.065, 0.17] }, { turn: 0.65, lift: 0.42, droop: 0.53 });
        b.leaf(0.34, 0.12, '#7ca56d', { at: [0.024, 0.095, 0.27] }, { turn: -0.85, lift: 0.29, droop: 0.52 });
        b.leaf(0.2, 0.06, '#a9c481', { at: [0.04, 0.127, 0.365] }, { turn: 0.15, lift: 0.5, droop: 0.24 });
      });
      steam(b, 0.65, { at: [0.77, 2.05, -0.04], rot: [0, 0.6, 0.16] });
    });
  },
  solid: [{ w: 4.49, d: 1.95, z: 1.05 }, { w: 5.8, d: 1.82, z: -1.23 }],
} satisfies Model;
