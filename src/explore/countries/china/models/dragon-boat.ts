import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { fair, hull, widthAt } from '../../../kit/parts/hull';

const RED = '#e8503a';
const DARK = '#a73b38';
const GOLD = '#ffc84c';
const JADE = '#3db591';
const MANE = '#17867d';

/** The prow, facing along the keel. Whiskers sweep back from the nose. */
function dragon(b: Builder) {
  b.tube([[0, 0.56, 3.86], [0, 1.09, 4.32], [0, 1.88, 4.72]], [0.47, 0.47, 0.55], JADE, {}, 10);
  b.group({ at: [0, 2, 4.85], rot: [-0.09, 0, 0] }, () => {
    b.ball(0.81, JADE, { scale: [1, 1.04, 0.97] }, 14);
    b.ball(0.64, GOLD, { at: [0, 0, 0.77], scale: [1, 0.54, 1.13] }, 12);
    b.ball(0.53, RED, { at: [0, -0.49, 0.71], scale: [1, 0.31, 1.26] }, 12);
    b.ball(0.44, '#ff8a73', { at: [0, -0.4, 0.81], scale: [1, 0.22, 1.12] }, 10);
    for (const s of [-1, 1]) {
      b.ball(0.31, C.marble, { at: [s * 0.53, 0.24, 0.48] }, 10);
      b.ball(0.19, C.ink, { at: [s * 0.68, 0.26, 0.64] }, 9);
      b.ball(0.07, C.white, { at: [s * 0.74, 0.35, 0.77] }, 6);
      b.ball(0.13, DARK, { at: [s * 0.28, 0.17, 1.26], scale: [0.9, 0.61, 1.05] }, 8);
      b.tube([[s * 0.25, 0.42, 0.66], [s * 0.64, 0.61, 0.43], [s * 0.91, 0.66, -0.22]], [0.11, 0.15, 0.04], RED);
      b.tube([[s * 0.36, 0.57, -0.25], [s * 0.65, 1.04, -0.45], [s * 0.7, 1.35, -0.88]], [0.18, 0.12, 0.035], GOLD);
      b.tube([[s * 0.61, 0.97, -0.41], [s * 0.93, 1.23, -0.34]], [0.11, 0.04], GOLD);
      b.tube([[s * 0.46, 0, 1.19], [s * 0.94, -0.24, 0.91], [s * 1.05, -0.36, 0.14], [s * 1.19, -0.08, -0.19]], [0.053, 0.046, 0.04, 0.016], GOLD, {}, 6, 3);
      b.cyl(0.098, 0.023, 0.23, C.marble, { at: [s * 0.4, -0.43, 0.94] }, 7);
      for (let i = 0; i < 4; i++) {
        const y = 0.64 - i * 0.37;
        b.tube([[s * 0.42, y * 0.63, -0.13], [s * 0.61, y, -0.53], [s * 0.64, y + 0.23, -1.13]], [0.27, 0.22, 0.026], i % 2 ? MANE : JADE);
      }
    }
    for (let i = -1; i <= 1; i++) b.tube([[i * 0.17, -0.57, 1.01], [i * 0.2, -0.86, 0.84], [i * 0.21, -1.02, 0.54]], [0.1, 0.09, 0.035], RED);
  });
}

function paddler(b: Builder, side: number, i: number) {
  const skin = ['#f4be95', '#d79570', '#edb48c'][i % 3];
  b.cyl(0.28, 0.25, 0.56, RED, { at: [0, 0.62, 0], rot: [0.15, 0, 0] }, 8);
  b.ball(0.345, skin, { at: [0, 1.44, 0.12] }, 9);
  b.cap(0.36, (a) => 0.33 * Math.cos(a), C.ink, { at: [0, 1.44, 0.12] }, { rows: 3, sides: 11 });
  b.cyl(0.314, 0.36, 0.12, GOLD, { at: [0, 1.55, 0.12] }, 10);
  // Ties trail behind the paddlers as the crew reaches forward together.
  b.tube([[0, 1.61, -0.18], [0.05, 1.52, -0.34], [-0.08, 1.49, -0.5]], [0.055, 0.07, 0.014], GOLD, {}, 5, 1);
  for (const s of [-1, 1]) {
    b.ball(0.047, C.ink, { at: [s * 0.151, 1.415, 0.42] }, 5);
    const outer = s === side;
    b.tube([[s * 0.2, 1.07, 0.09], [s * 0.27, 0.94, 0.24], [side * (outer ? 0.72 : 0.34), outer ? 0.85 : 1.23, outer ? 0.34 : 0.57]], [0.11, 0.093, 0.094], skin, {}, 6, 1);
  }
  b.tube([[side * 0.29, 1.3, 0.61], [side * 1.29, 0.23, -0.04]], [0.047, 0.046], C.woodDeep, {}, 6);
  b.box(0.097, 0.65, 0.32, GOLD, { at: [side * 1.56, -0.07, -0.23], rot: [0.55, 0, side * 0.68] }, 0.045);
  b.blob(0.118, C.snow, { at: [side * 1.42, 0.02, -0.31], scale: [1.5, 0.82, 2.24] }, { detail: 0 });
  b.blob(0.072, C.snow, { at: [side * 1.49, 0.18, -0.44] }, { detail: 0 });
}

export default {
  draw(b) {
    b.group({ rot: [0, Math.PI / 2, 0] }, () => {
      const ribs = fair([[-5.1, 0, 1.15, 1], [-4.3, 0.58, 0.87, -0.14], [-2.8, 0.97, 0.76, -0.22], [1.7, 0.97, 0.76, -0.22], [3.72, 0.76, 0.87, -0.13], [4.75, 0, 1.18, 1]].map(([z, w, top, keel]) => ({ z, w, top, keel })));
      hull(b, ribs, RED, DARK);
      for (const s of [-1, 1]) {
        b.tube(ribs.map(({ z, w, top }) => [s * w, top, z]), [0.087, 0.086], GOLD, {}, 6, 1);
        for (let i = 0; i < 4; i++) {
          const z = -2.81 + i * 1.37;
          b.group({ at: [s * 0.46, 0, z] }, () => paddler(b, s, i + (s > 0 ? 1 : 0)));
          if (s > 0) b.box(1.78, 0.12, 0.53, C.wood, { at: [0, 0.56, z] }, 0);
        }
        for (let i = 0; i < 16; i++) {
          const z = -3.35 + i * 0.4;
          const next = ribs.findIndex((r) => r.z >= z);
          const a = ribs[next - 1];
          const c = ribs[next];
          const t = (z - a.z) / (c.z - a.z);
          const w = widthAt(a, 0.38) * (1 - t) + widthAt(c, 0.38) * t;
          b.ball(0.194, GOLD, { at: [s * w, 0.38, z], scale: [0.45, 0.96, 1.08] }, 5);
        }
      }
      // Drum and beaters behind the dragon's head.
      b.group({ at: [0, 0, -0.52] }, () => {
        b.box(1.46, 0.33, 1.1, C.woodDeep, { at: [0, 0.39, 2.98] }, 0);
        b.lathe([[0.5, 0], [0.6, 0.41], [0.5, 0.86], [0, 0.86]], DARK, { at: [0, 0.71, 3] }, 12);
        b.cyl(0.54, 0.54, 0.13, C.sand, { at: [0, 1.52, 3] }, 12);
        const skin = '#f6bc86';
        b.cyl(0.28, 0.24, 0.95, JADE, { at: [0, 0.64, 3.85] }, 8);
        b.ball(0.37, skin, { at: [0, 1.9, 3.8] }, 10);
        b.cap(0.39, (turn) => -0.32 * Math.cos(turn), C.ink, { at: [0, 1.9, 3.8] }, { rows: 3, sides: 12 });
        b.cyl(0.344, 0.389, 0.1, RED, { at: [0, 2.03, 3.8] }, 10);
        for (const s of [-1, 1]) {
          b.ball(0.05, C.ink, { at: [s * 0.15, 1.89, 3.47] }, 6);
          const y = s > 0 ? 1.94 : 1.65;
          b.tube([[s * 0.17, 1.49, 3.85], [s * 0.38, 1.48, 3.61], [s * 0.34, y, 3.38]], [0.12, 0.09, 0.106], skin);
          const tip = s > 0 ? 2.36 : 1.71;
          b.tube([[s * 0.34, y, 3.38], [s * 0.24, tip, 2.91]], [0.036, 0.049], C.woodDeep);
          b.ball(0.09, GOLD, { at: [s * 0.24, tip, 2.91] }, 6);
        }
      });
      dragon(b);
      b.tube([[0, 0.61, -4.48], [0, 1.15, -5.1], [0, 1.81, -5.46], [0, 2.12, -5.28]], [0.37, 0.33, 0.2, 0.06], JADE, {}, 9);
      for (let i = -1; i <= 1; i++) b.tube([[0, 1.14, -5.08], [i * 0.28, 1.58, -5.62], [i * 0.42, 2.13 - Math.abs(i) * 0.36, -5.96]], [0.17, 0.22, 0.025], i ? GOLD : RED);
    });
  },
  solid: { w: 11.6, d: 3.8 },
} satisfies Model;
