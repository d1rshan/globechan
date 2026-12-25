import type { Model } from '../builder';
import { C } from '../palette';

const RED = '#ec8076';
const DARK = '#5b678a';

export default {
  // Lit up day and night, on any street corner. No brands: just cheerful cans and bottles.
  draw: (b) => {
    b.box(1.5, 2.6, 0.95, RED, { at: [0, 0.08, 0] }, 0.09);
    b.box(1.36, 0.1, 0.8, DARK, {}, 0);
    b.box(1.3, 0.2, 0.04, '#fff6e0', { at: [0, 2.37, 0.465] }, 0).box(0.8, 0.07, 0.03, C.teal, { at: [-0.12, 2.435, 0.48] }, 0).box(0.14, 0.07, 0.03, C.tangerine, { at: [0.42, 2.435, 0.48] }, 0);
    // Behind the window, two shelves of drinks: warm labels above, cold below.
    b.box(1.3, 1.24, 0.04, C.white, { at: [0, 1.08, 0.465] }, 0).box(1.18, 1.12, 0.03, '#d9eef6', { at: [0, 1.14, 0.48] }, 0);
    const drinks = ['#ffd66e', '#74bfa5', '#f0907f', '#8f9be8', '#ff9a3d', '#fdfbf5', '#8a6b5c', '#7cc8ea'];
    for (const [row, y] of [1.76, 1.22].entries()) {
      b.box(1.18, 0.05, 0.1, C.rock, { at: [0, y - 0.05, 0.5] }, 0);
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * 0.28;
        b.cyl(row ? 0.07 : 0.095, 0.1, 0.38, drinks[row * 4 + i], { at: [x, y, 0.51] }, 5);
      }
      b.box(1.06, 0.045, 0.03, row ? '#8fb8f0' : '#f58f84', { at: [0, y - 0.115, 0.51] }, 0);
    }
    // Coins on the right, and the flap they tumble out of.
    b.box(0.34, 0.5, 0.05, '#e9edf5', { at: [0.44, 0.52, 0.47] }, 0).box(0.05, 0.16, 0.03, DARK, { at: [0.36, 0.78, 0.495] }, 0).box(0.12, 0.08, 0.03, C.teal, { at: [0.5, 0.84, 0.495] }, 0);
    b.box(0.74, 0.32, 0.05, DARK, { at: [-0.2, 0.36, 0.47] }, 0);
    // A pale stripe down each side; its fan and vents behind.
    for (const s of [-1, 1]) b.box(0.03, 2.2, 0.3, '#fbd5cd', { at: [s * 0.75, 0.28, 0.05] }, 0);
    b.box(1.2, 0.9, 0.04, '#d96f67', { at: [0, 0.35, -0.475] }, 0);
    for (const y of [0.55, 0.9]) b.box(1, 0.08, 0.04, DARK, { at: [0, y, -0.49] }, 0);
  },
  solid: { w: 1.55, d: 1.15, z: 0.05 },
} satisfies Model;
