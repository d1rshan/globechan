import type { Builder, Model } from '../../../kit/builder';
import { bowl } from '../../../kit/parts/food';
import { C } from '../../../kit/palette';

const ROAST = '#b96d45';
const CRISP = '#de965b';
const DARK = '#985738';
const TRIM = '#b5685b';
const PORCELAIN = '#e8e9dd';
const WOOD = '#8d6557';

function roast(b: Builder): void {
  // Plump roast hanging by the neck, with wings tucked into the breast and its feet removed.
  b.blob(0.57, ROAST, { at: [0, 0.06, 0], scale: [0.82, 1.25, 0.73], rot: [0.17, 0, 0.04] }, { foot: DARK, seed: 3, detail: 3, lump: 0.035 });
  b.blob(0.47, CRISP, { at: [0, -0.09, 0.23], scale: [0.85, 1.07, 0.56] }, { foot: ROAST, seed: 5, detail: 2, lump: 0.028 });
  b.tube([[0, 0.4, -0.01], [-0.04, 0.66, 0.09], [-0.12, 0.85, 0.05], [-0.085, 0.98, 0]], [0.185, 0.129, 0.083, 0.064], CRISP, {}, 9, 3, DARK);
  for (const s of [-1, 1]) {
    b.tube([[s * 0.31, 0.26, 0.07], [s * 0.417, 0.005, 0.17], [s * 0.43, -0.19, 0.135], [s * 0.36, -0.36, 0.014]], [0.163, 0.153, 0.12, 0.054], CRISP, {}, 9, 3, ROAST);
    b.tube([[s * 0.235, -0.28, 0.06], [s * 0.3, -0.48, 0.1], [s * 0.26, -0.66, 0.032]], [0.157, 0.134, 0.05], ROAST, {}, 9, 3, DARK);
  }
  b.torus(0.075, 0.021, '#8f8380', { at: [-0.075, 1.025, 0], rot: [0.25, 0, 0.2] }, Math.PI * 1.7);
}

function platter(b: Builder, radius: number): void {
  b.lathe([[0, 0], [radius * 0.64, 0], [radius * 0.91, 0.066], [radius, 0.12], [radius * 0.98, 0.15], [radius * 0.87, 0.111], [0, 0.087]], PORCELAIN, {}, 22, '#c5cad6');
}

function table(b: Builder): void {
  // A tile counter with inset panels and hanging roasts in the window above.
  b.box(4.31, 0.16, 1.72, '#aa8269', { at: [0, 0, 0.37] }, 0.053);
  b.box(4.12, 0.93, 1.61, TRIM, { at: [0, 0.1, 0.36] }, 0.07);
  for (const s of [-1, 1]) for (const x of [-1.42, 0, 1.42]) {
    b.box(1.18, 0.62, 0.06, '#d19273', { at: [x, 0.21, 0.36 + s * 0.79] }, 0.067);
    b.box(0.95, 0.41, 0.058, '#e0ad86', { at: [x, 0.31, 0.36 + s * 0.835] }, 0.052);
  }
  b.box(4.38, 0.19, 1.89, PORCELAIN, { at: [0, 0.99, 0.37] }, 0.08);
  for (const x of [-1.99, 1.99])
    b.box(0.16, 2.36, 0.17, WOOD, { at: [x, 0.84, -0.56] }, 0.041);
  b.box(4.37, 0.2, 0.56, TRIM, { at: [0, 3.07, -0.48] }, 0.07);
  b.box(4.14, 0.08, 0.13, '#dba26d', { at: [0, 3.12, -0.177] }, 0.029);
  b.cyl(0.033, 0.033, 3.96, '#9e8b82', { at: [-1.98, 2.99, -0.43], rot: [0, 0, -Math.PI / 2] }, 9);
  b.group({ at: [-1.16, 2.025, -0.42], rot: [0, -0.16, -0.05], scale: 0.91 }, () => roast(b));
  b.group({ at: [0.18, 2.11, -0.47], rot: [0, 0.39, 0.07], scale: 0.86 }, () => roast(b));

  // A stack of steamed pancakes and the carved duck arranged for sharing.
  b.group({ at: [-1.32, 1.18, 0.5] }, () => {
    platter(b, 0.64);
    for (let i = 0; i < 5; i++)
      b.ball(0.49 - i * 0.016, i % 2 ? '#ead5ae' : '#f6e4bf', { at: [0.013 * Math.sin(i), 0.12 + i * 0.035, -0.01 * i], scale: [1, 0.075, 0.88] }, 15);
    b.group({ at: [0.08, 0.26, 0.17], rot: [0, 1.17, 0.06] }, () => {
      b.tube([[0, 0.04, -0.23], [0, 0.05, 0], [0, 0.06, 0.19]], [0.096, 0.093, 0.12], '#f1dbab', {}, 12, 2);
      b.ball(0.078, ROAST, { at: [0.012, 0.063, 0.251], scale: [1, 0.66, 0.5] }, 9);
      for (const x of [-0.047, 0.047])
        b.box(0.035, 0.032, 0.22, '#8db487', { at: [x, 0.09, 0.19], rot: [0.1, x * 3, 0] }, 0.013);
    });
  });
  b.group({ at: [0.17, 1.18, 0.58], scale: [1.03, 1, 0.79] }, () => {
    platter(b, 0.81);
    for (let i = 0; i < 10; i++) {
      const a = Math.PI * (i - 4.5) * 0.126;
      b.group({ at: [Math.sin(a) * 0.48, 0.117, Math.cos(a) * 0.48], rot: [0, a, 0] }, () => {
        b.blob(0.195, '#d6a180', { at: [0, 0.036, 0], scale: [0.77, 0.25, 1.29], rot: [-0.22, 0, 0] }, { foot: '#b97c64', seed: i, lump: 0.055 });
        b.blob(0.19, i % 2 ? CRISP : ROAST, { at: [0, 0.087, -0.024], scale: [0.7, 0.173, 1.23], rot: [-0.22, 0, 0] }, { foot: DARK, seed: i, lump: 0.04 });
      });
    }
    for (let i = 0; i < 5; i++)
      b.box(0.045, 0.028, 0.52, i % 2 ? '#b4cc8a' : '#82aa72', { at: [(i - 2) * 0.053, 0.12, -0.06], rot: [0, 0.43 + i * 0.13, 0] }, 0.012);
  });
  bowl(b, 0.25, '#c4d6c3', '#8b543e', { at: [1.35, 1.18, 0.74] });
  bowl(b, 0.24, '#ded9e0', '#bbc486', { at: [1.65, 1.18, 0.33] });
  for (const x of [1.4, 1.43]) b.tube([[x, 1.23, 0.17], [x + 0.34, 1.22, -0.43]], [0.024, 0.014], '#9c6d52', {}, 6, 1);
  b.group({ at: [1.64, 2.53, -0.48] }, () => {
    b.lathe([[0.05, 0], [0.16, 0.03], [0.22, 0.13], [0.22, 0.23], [0.16, 0.34], [0.05, 0.37]], '#e58d71', {}, 12, '#c96b60');
    for (const y of [-0.035, 0.35])
      b.cyl(0.091, 0.091, 0.05, C.gold, { at: [0, y, 0] }, 10);
    b.cyl(0.021, 0.021, 0.16, WOOD, { at: [0, 0.39, 0] }, 6);
    b.tube([[0, 0, 0], [0.035, -0.09, 0], [0.021, -0.2, 0]], [0.025, 0.038, 0.017], TRIM, {}, 6);
  });
}

export default {
  draw: table,
  solid: { w: 4.38, d: 1.88, z: 0.37 },
} satisfies Model;
