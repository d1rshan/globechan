import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { on, stroke } from '../../../kit/parts/wrap';

const TUNIC = '#b38a73';
const PLATE = '#96766a';
const KNOT = '#705658';
const DARK = '#5e4343';

/** Fired clay throughout, with a different face, knot and pose in each file. */
function guard(b: Builder, i: number) {
  const clay = [C.terracotta, '#d39e7b', '#dbae8a'][i % 3];
  const officer = i === 1;
  const archer = i === 2;
  const unarmoured = i === 3 || i === 5;
  b.box(1.24, 0.12, archer ? 1.45 : 1.02, '#c29c7f', {}, 0);
  for (const s of [-1, 1]) {
    if (archer) {
      // One knee up, the other down, with the foot folded back.
      const reverse = s < 0;
      const knee = reverse ? 0.31 : 0.69;
      const ankle = reverse ? -0.42 : 0.33;
      b.tube([[s * 0.22, 0.62, 0], [s * 0.32, knee, 0.4], [s * 0.33, 0.25, ankle]], [0.22, 0.2, 0.16], TUNIC, {}, 7);
      b.ball(0.21, PLATE, { at: [s * 0.33, 0.25, ankle], scale: [0.82, 0.61, 1.41] }, 6);
    } else {
      b.cyl(0.2, 0.15, 0.82, PLATE, { at: [s * 0.24, 0.18, 0] }, 7);
      b.ball(0.22, KNOT, { at: [s * 0.24, 0.24, 0.08], scale: [0.85, 0.62, 1.5] }, 6);
    }
  }
  b.group({ at: [0, archer ? -0.4 : 0, 0], rot: [0, archer ? -0.39 : 0, 0] }, () => {
    for (const s of [-1, 1]) {
      const bent = (i === 4 ? s > 0 : s < 0) || officer || archer;
      const y = archer ? 1.43 + 0.19 * s : bent ? 1.45 : 1;
      const z = bent ? 0.56 : 0.14;
      b.tube([[s * 0.39, 1.85, 0], [s * 0.62, 1.41, 0], [s * (officer || archer ? 0.18 : 0.55), y, z]], [0.24, 0.2, 0.16], TUNIC, {}, 7, 2);
      b.ball(0.17, clay, { at: [s * (officer || archer ? 0.15 : 0.55), y - 0.04, z + 0.06] }, 6);
      if (!unarmoured) b.cyl(0.18, 0.26, 0.23, PLATE, { at: [s * 0.46, 1.68, 0], rot: [0, 0, 0.45 * s] }, 7);
    }
    b.lathe([[0, 0.71], [0.61, 0.71], [0.52, 1.12], [0.49, 1.75], [0.3, 1.97], [0.2, 2.1]], TUNIC, { scale: [1, 1, 0.76] }, 10);
    b.cyl(0.54, 0.55, 0.14, KNOT, { at: [0, 1.11, 0], scale: [1, 1, 0.78] }, 10);
    for (const s of [-1, 1]) {
      b.group({ at: [0, 0, s * 0.36], rot: [0, s > 0 ? 0 : Math.PI, 0] }, () => {
        if (unarmoured) {
          if (s > 0) {
            b.tube([[-0.3, 1.92, -0.17], [0, 1.71, 0.02], [0.34, 1.31, -0.06]], [0.06, 0.065, 0.07], PLATE, {}, 5);
            b.tube([[0.31, 1.92, -0.16], [0, 1.71, 0.025]], [0.06, 0.058], KNOT, {}, 5);
          }
          return;
        }
        b.box(0.89, 0.64, 0.11, PLATE, { at: [0, 1.26, 0] }, 0);
        for (const x of [-0.28, 0, 0.28]) {
          if (x !== 0.28) b.box(0.022, 0.62, 0.018, KNOT, { at: [x + 0.14, 1.27, 0.057] }, 0);
          for (const y of [1.42, 1.7]) b.box(0.058, 0.05, 0.03, clay, { at: [x, y, 0.061] }, 0);
        }
        b.box(0.88, 0.029, 0.018, KNOT, { at: [0, 1.55, 0.058] }, 0);
      });
    }
    b.group({ at: [0, 2.36, 0], rot: [0, 0.16 * Math.sin(i * 4), 0] }, () => {
      const head = { size: [0.535, 0.58, 0.51] } as const;
      b.ball(1, clay, { scale: head.size }, 11);
      b.cap(1.07, (a) => 0.06 + 0.59 * Math.cos(a), KNOT, { scale: head.size }, { sides: 15, rows: 4 });
      if (officer) {
        b.box(0.87, 0.24, 0.74, PLATE, { at: [0, 0.43, 0] }, 0.11);
        for (const s of [-1, 1]) b.box(0.37, 0.23, 0.42, KNOT, { at: [s * 0.21, 0.61, -0.08], rot: [0.2, 0, s * 0.38] }, 0.09);
      } else {
        b.ball(0.19, KNOT, { at: [-0.16, 0.59, -0.18], scale: [1.15, 0.94, 1] }, 7);
        b.cyl(0.214, 0.214, 0.07, TUNIC, { at: [-0.16, 0.57, -0.18] }, 7);
      }
      for (const s of [-1, 1]) {
        b.ball(0.11, clay, { at: [s * 0.52, -0.01, 0], scale: [0.8, 1.3, 1] }, 6);
        b.ball(0.066, DARK, { at: on(head, s * 0.38, 0), scale: [1, 1.36, 0.7] }, 6);
        stroke(b, head, [[s * 0.18, 0.24], [s * 0.4, 0.29], [s * 0.62, 0.22]], 0.043, KNOT, 0.48);
        if (i !== 2 && i !== 5) stroke(b, head, [[0, -0.29], [s * 0.18, -0.32], [s * 0.39, i % 2 ? -0.52 : -0.29]], 0.055, KNOT, 0.42);
      }
      b.ball(0.071, clay, { at: on(head, 0, -0.16, 0.04) }, 6);
      stroke(b, head, [[-0.16, -0.43], [0, -0.47], [0.16, -0.43]], 0.023, DARK, 0.42);
      if (officer || i === 3) b.ball(0.17, KNOT, { at: [0, -0.517, 0.405], scale: [1.05, officer ? 1.16 : 0.93, 0.83] }, 8);
    });
  });
}

export default {
  draw(b) {
    b.box(7, 0.38, 4.8, '#bd906b', {}, 0.18);
    b.box(6.86, 0.15, 4.68, '#eac198', { at: [0, 0.31, 0] }, 0.06);
    b.box(6.8, 0.56, 2.14, '#d0a17a', { at: [0, 0.44, -1.16] }, 0.1);
    // Rammed-earth partitions, cut away at the front to show the files.
    for (const s of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        const h = 1.4 - 0.21 * j;
        b.box(0.49, h, 0.94, j % 2 ? '#c4936e' : '#cf9f73', { at: [s * 3.38, 0.15, (j - 2) * 0.87] }, j === 4 ? 0.12 : 0);
      }
    }
    for (let j = 0; j < 8; j++) {
      b.box(0.77, 0.42, 0.37, j % 2 ? '#b98a68' : '#c39271', { at: [(j - 3.5) * 0.78, 0.51, -2.12] }, 0);
    }
    for (let i = 0; i < 7; i++) {
      const rear = i >= 3;
      const x = (rear ? i - 4.5 : i - 1) * 1.65;
      b.group({ at: [x, rear ? 1 : 0.46, rear ? -1.16 : 0.91], scale: i === 1 ? 1.05 : 0.96 }, () => guard(b, i));
    }
    for (const s of [-1, 1]) {
      for (const [x, y, z, r] of [[2.94, 0.54, 0.28, 0.38], [2.7, 0.48, 0.75, 0.23], [2.99, 0.53, 1.24, 0.31]]) {
        b.blob(r, TUNIC, { at: [s * x, y, z], scale: [1.1, 0.91, 1.3] }, { detail: 0, seed: x });
      }
    }
  },
  solid: { w: 7.26, d: 4.8 },
} satisfies Model;
