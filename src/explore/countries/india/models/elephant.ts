import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const SKIN = '#c4c8e0';
const SHADE = '#9ea3c6';

const eye = (b: Builder, x: number, y: number, z: number, r: number) => {
  b.ball(r, C.ink, { at: [x, y, z], scale: [0.8, 1.1, 0.7] }, 7).ball(r * 0.36, C.white, { at: [x * 1.04, y + r * 0.45, z + r * 0.5] }, 4);
};

export default {
  // Dressed for a festival: a painted brow, a bright cloth with tassels, bells round its neck.
  draw: (b) => {
    for (const [x, z] of [[-0.62, 0.72], [0.62, 0.72], [-0.6, -0.85], [0.6, -0.85]]) {
      b.lathe([[0, 0], [0.38, 0], [0.4, 0.14], [0.34, 0.6], [0.4, 1.3]], '#b4b9d6', { at: [x, 0, z] }, 9);
      for (const a of [-0.5, 0, 0.5]) b.ball(0.09, '#fff6e6', { at: [x + Math.sin(a) * 0.36, 0.1, z + Math.cos(a) * 0.36], scale: [1, 1, 0.5] }, 5);
      // Anklets with bells.
      b.cyl(0.385, 0.385, 0.1, C.gold, { at: [x, 0.36, z] }, 10);
      for (const a of [-0.8, 0, 0.8]) b.ball(0.07, '#ffd66e', { at: [x + Math.sin(a) * 0.38, 0.33, z + Math.cos(a) * 0.38] }, 5);
    }
    b.blob(1.22, SKIN, { at: [0, 1.75, -0.12], scale: [0.94, 0.88, 1.18] }, { foot: SHADE, detail: 2, lump: 0.015 });
    // The cloth: flat arcs over its back, each layer narrower and a little further out.
    ([[1.12, 11.5, C.gold], [1.135, 9.6, '#e8705a'], [1.15, 3.6, '#3fa99c']] as const).forEach(([r, wide, color]) => {
      b.torus(r, 0.07, color, { at: [0, 1.72, -0.2], scale: [1.03, 0.97, wide] }, Math.PI);
      for (const s of [-1, 1]) b.box(0.13, 0.7, 0.139 * wide, color, { at: [s * r * 1.03, 1.06, -0.2] }, 0.05);
    });
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.cone(0.07, 0.2, '#ffd66e', { at: [s * 1.16, 0.88, -0.2 + (i - 2) * 0.33] }, 5);
    b.group({ at: [0, 2.35, 1.32] }, () => {
      b.blob(0.86, SKIN, { scale: [0.95, 0.96, 0.9] }, { foot: '#abb0d0', detail: 2, lump: 0.01 });
      for (const s of [-1, 1]) {
        // Ears like big soft leaves.
        b.group({ at: [s * 0.68, 0.12, -0.12], rot: [0.1, s * 0.62, s * -0.12] }, () => {
          b.blob(0.68, SKIN, { at: [s * 0.42, -0.08, 0], scale: [0.86, 1.08, 0.2] }, { foot: SHADE, lump: 0.03, seed: s });
          b.blob(0.5, '#f3c6bb', { at: [s * 0.44, -0.1, 0.09], scale: [0.8, 1.02, 0.14] }, { lump: 0.02, foot: '#e3aca6' });
        });
        eye(b, s * 0.45, 0.12, 0.66, 0.11);
        b.tube([[s * 0.36, -0.36, 0.55], [s * 0.45, -0.6, 0.95], [s * 0.38, -0.44, 1.28]], [0.12, 0.1, 0.03], '#fffaf0', {}, 6, 2);
        b.ball(0.12, '#f5b3a4', { at: [s * 0.6, -0.14, 0.6], scale: [0.9, 0.6, 0.4] }, 6);
      }
      // The trunk curls up to say hello.
      b.tube([[0, -0.05, 0.6], [0, -0.55, 0.98], [0.04, -1.05, 1.1], [0.1, -1.36, 1.38], [0.14, -1.1, 1.72], [0.12, -0.78, 1.68]], [0.36, 0.28, 0.22, 0.18, 0.15, 0.13], SKIN, {}, 8, 3);
      // Chalk flowers down its trunk, and dots over its brow, as for a temple festival.
      ([[0.02, 0.945, 0.1], [-0.34, 1.13, 0.085], [-0.66, 1.29, 0.07], [-0.95, 1.33, 0.055]] as const).forEach(([y, z, r], i) => b.ball(r, i % 2 ? '#ffd66e' : '#fffaf0', { at: [0.01 * i, y, z], scale: [1.1, 1, 0.45], rot: [0.5, 0, 0] }, 7));
      for (const s of [-1, 1]) for (const [x, y, z] of [[0.17, 0.27, 0.735], [0.3, 0.37, 0.655], [0.43, 0.42, 0.56]]) b.ball(0.045, '#fffaf0', { at: [s * x, y, z], scale: [1, 1, 0.6] }, 5);
      b.lathe([[0.45, 0.1], [0.42, 0.28], [0.24, 0.42], [0, 0.47]], '#e8705a', { at: [0, 0.4, -0.04] }, 14).ball(0.12, '#ffd66e', { at: [0, 0.92, -0.04] }, 8).torus(0.43, 0.055, C.gold, { at: [0, 0.51, -0.04], rot: [Math.PI / 2, 0, 0] });
      b.leaf(0.62, 0.42, '#e8705a', { at: [0, 0.62, 0.52] }, { lift: -0.95, droop: 0.25, steps: 2, wide: 0.35 }).ball(0.09, '#ffd66e', { at: [0, 0.36, 0.76] }, 6);
    });
    b.torus(0.8, 0.07, C.gold, { at: [0, 1.92, 0.88], rot: [0.35, 0, 0] }).ball(0.16, '#ffd66e', { at: [0, 1.14, 1.2] }, 8);
    b.tube([[0, 1.9, -1.4], [0.06, 1.3, -1.66], [0, 0.85, -1.62]], [0.07, 0.05, 0.04], SHADE, {}, 5, 2).ball(0.11, '#7f84a8', { at: [0, 0.8, -1.62], scale: [0.8, 1.4, 0.8] }, 6);
  },
  solid: [{ w: 2.4, d: 3.4, z: 0.1 }, { r: 0.5, z: 2.6 }],
} satisfies Model;
