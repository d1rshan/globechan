import type { Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const FUR = '#d9ae84';
const DARK = '#b0845f';
const FACE = '#fbdcc0';

export default {
  // A macaque sitting on a stone, busy with a mango.
  draw: (b) => {
    b.blob(0.8, '#d6d8e6', { at: [0, 0.2, 0], scale: [1.15, 0.72, 1.02] }, { foot: '#a3a5c0', lump: 0.05, seed: 2, detail: 2 });
    b.blob(0.34, '#b5dfa0', { at: [-0.62, 0.4, -0.28], scale: [1.2, 0.5, 1], rot: [0, 0, 0.5] }, { foot: '#86c793', lump: 0.1 });
    b.group({ at: [0, 0.62, 0] }, () => {
      b.blob(0.42, FUR, { at: [0, 0.42, -0.04], scale: [0.92, 1.12, 0.9] }, { foot: DARK, lump: 0, detail: 2 }).blob(0.3, FACE, { at: [0, 0.4, 0.17], scale: [0.88, 1.1, 0.72] }, { lump: 0, detail: 2 });
      for (const s of [-1, 1]) {
        b.tube([[s * 0.26, 0.2, 0.1], [s * 0.48, 0.42, 0.36], [s * 0.3, 0.06, 0.55]], [0.17, 0.14, 0.1], FUR, {}, 6, 2).ball(0.12, DARK, { at: [s * 0.3, 0.05, 0.62], scale: [0.9, 0.6, 1.4] }, 6);
        b.tube([[s * 0.34, 0.68, 0], [s * 0.5, 0.46, 0.22], [s * 0.16, 0.56, 0.44]], [0.12, 0.1, 0.09], FUR, {}, 6, 2).ball(0.1, DARK, { at: [s * 0.14, 0.57, 0.46] }, 6);
      }
      b.blob(0.18, '#ffc45e', { at: [0, 0.62, 0.53], scale: [0.9, 1.1, 0.9] }, { foot: '#f0955a', lump: 0 }).leaf(0.18, 0.1, '#7cc48f', { at: [0, 0.8, 0.53] }, { turn: 1, lift: 0.5, steps: 1 });
      b.group({ at: [0, 1.12, 0.04], rot: [0.06, -0.12, 0.08] }, () => {
        b.blob(0.42, FUR, { scale: [1.06, 0.95, 0.95] }, { foot: DARK, detail: 2, lump: 0.01 });
        for (const s of [-1, 1]) {
          b.ball(0.17, FUR, { at: [s * 0.43, 0.02, 0], scale: [0.7, 1, 0.6] }, 7).ball(0.11, FACE, { at: [s * 0.46, 0.02, 0.05], scale: [0.6, 1, 0.6] }, 6);
          b.ball(0.2, FACE, { at: [s * 0.13, 0.05, 0.27], scale: [1, 1.05, 0.8] }, 8);
          b.ball(0.06, C.ink, { at: [s * 0.15, 0.05, 0.42], scale: [0.8, 1.15, 0.6] }, 6).ball(0.02, C.white, { at: [s * 0.16, 0.085, 0.455] }, 4);
          b.ball(0.06, '#f5a993', { at: [s * 0.27, -0.07, 0.36], scale: [1, 0.7, 0.5] }, 5);
        }
        b.ball(0.2, '#fff0de', { at: [0, -0.14, 0.32], scale: [1.15, 0.72, 0.8] }, 8).ball(0.035, DARK, { at: [0, -0.07, 0.48], scale: [1.4, 0.8, 0.8] }, 5);
        // A tuft that won't lie down.
        for (const [x, lean, h] of [[-0.07, 0.5, 0.2], [0, 0, 0.27], [0.07, -0.5, 0.2]]) b.tube([[x, 0.34, 0.04], [x - lean * 0.06, 0.34 + h * 0.6, 0.06], [x - lean * 0.24, 0.34 + h, 0.12]], [0.085, 0.06, 0.012], FUR, {}, 6, 2);
        b.torus(0.06, 0.014, DARK, { at: [0, -0.16, 0.472], rot: [0.15, 0, Math.PI] }, Math.PI);
      });
      b.tube([[0, 0.15, -0.35], [0.5, 0, -0.62], [0.95, 0.35, -0.5], [0.8, 0.8, -0.42], [0.55, 0.68, -0.4]], [0.08, 0.07, 0.065, 0.06, 0.055], FUR, {}, 7, 4).ball(0.085, DARK, { at: [0.55, 0.68, -0.4] }, 7);
    });
  },
  solid: { r: 0.85 },
} satisfies Model;
