import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { on, stroke } from '../../../kit/parts/wrap';

const STONE = '#e0ad89';
const ROBE = '#c58d73';
const FOLD = '#daa388';
const SHADE = '#976955';
const HAIR = '#655454';

/** The head, with its rows of carved curls, long ears and lowered eyes. */
function head(b: Builder) {
  const face = { size: [1.63, 1.68, 1.47] } as const;
  b.ball(1, STONE, { scale: face.size }, 22);
  b.cap(1.07, (turn) => 0.11 + 0.46 * Math.cos(turn), HAIR, { scale: face.size });
  for (let j = 0; j < 4; j++) {
    const n = [18, 15, 11, 6][j];
    for (let i = 0; i < n; i++) {
      const a = (i + j * 0.5) / n * 2 * Math.PI;
      const rim = 0.18 + 0.46 * Math.cos(a);
      b.ball(0.315, (i + j) % 3 ? HAIR : '#725e58', { at: on(face, a, rim + (1.55 - rim) * j / 4, 0.045) }, 6);
    }
  }
  b.ball(0.34, HAIR, { at: [0, 1.7, 0] }, 7);
  for (const s of [-1, 1]) {
    b.ball(0.32, STONE, { at: [s * 1.61, -0.28, 0], scale: [0.94, 2.26, 1.07] }, 10);
    b.ball(0.17, ROBE, { at: [s * 1.69, -0.2, 0.23], scale: [0.8, 2.33, 0.7] }, 8);
    stroke(b, face, [[s * 0.13, 0.16], [s * 0.38, 0.26], [s * 0.62, 0.28], [s * 0.87, 0.18]], 0.084, SHADE, 0.32);
    stroke(b, face, [[s * 0.19, 0], [s * 0.42, -0.078], [s * 0.68, -0.02]], 0.064, HAIR, 0.22, 0.012);
    stroke(b, face, [[s * 0.19, 0.07], [s * 0.42, 0.034], [s * 0.66, 0.062]], 0.106, STONE, 0.21);
  }
  b.ball(0.23, STONE, { at: [0, -0.18, 1.42], scale: [0.86, 1.8, 0.8] }, 10);
  b.ball(0.23, STONE, { at: [0, -0.39, 1.48], scale: [1.14, 0.69, 1.08] }, 9);
  stroke(b, face, [[-0.32, -0.42], [0, -0.51], [0.32, -0.42]], 0.089, SHADE, 0.24, 0.02);
}

/** The stair switches back down the cliff beside the figure, with a low guard rail. */
function stairs(b: Builder) {
  b.box(2.43, 6.33, 1.34, '#bb8266', { at: [-4.58, 0, 1.91] }, 0.29);
  for (let flight = 0; flight < 5; flight++) {
    const s = flight % 2 ? -1 : 1;
    const y = flight * 1.25;
    for (let i = flight ? 1 : 0; i < 11; i++) {
      const x = -4.58 + s * (i - 5) * 0.22;
      const lift = i * 0.125;
      b.box(0.23, 0.24, 0.78, '#dbab86', { at: [x, y + lift - 0.08, 2.76] }, 0);
      if (i % 2 === 0) b.box(0.076, 0.38, 0.076, '#805545', { at: [x, y + lift + 0.09, 3.11] }, 0);
    }
    b.tube([[-4.58 - s * 1.1, y + 0.45, 3.11], [-4.58 + s * 1.1, y + 1.7, 3.11]], [0.052, 0.052], '#815447', {}, 6, 1);
  }
}

function cliff(b: Builder) {
  const ledges = [[0, -2.26, 8.14, 3.96], [-3.07, -1.67, 8.95, 2.34], [3.1, -1.69, 8.59, 2.27],
    [-4.28, 0.2, 7.63, 1.84], [4.57, 0.2, 6.68, 1.94], [-4.78, 1.49, 6.51, 1.07], [4.81, 1.8, 3.52, 1.48]];
  for (const [i, [x, z, h, r]] of ledges.entries()) {
    const scale = [1, 1, i === 0 ? 0.5 : 0.95] as const;
    b.lathe([[r, -0.08], [r * 0.92, h * 0.42], [r * 0.97, h * 0.46], [r * 0.83, h * 0.88], [r * 0.75, h], [0, h]], i % 2 ? '#c08a72' : '#cf9276',
      { at: [x, 0, z], scale }, 10, '#986958');
    for (const [level, width] of [[0.44, 0.969], [0.72, 0.903]]) {
      b.lathe([[width * r, 0], [(width + 0.015) * r, 0.14], [(width - 0.055) * r, 0.29]], '#b17a66', { at: [x, h * level, z], scale }, 10);
    }
    for (const s of [-1, 1]) {
      b.blob(r * 0.57, s < 0 ? C.leafDeep : '#5daa83', { at: [x + r * 0.31 * s, h, z], scale: [1.12, i ? 0.69 : 0.3, 0.89] }, { seed: x, foot: '#40755e' });
      b.blob(r * (i ? 0.34 : 0.22), '#86c37e', { at: [x + (i ? r * 0.34 * s : 2.42 * s), h - 0.4, z + r * (i ? 0.52 : 0.27) * s], scale: [1.3, 0.77, 1] }, { seed: h, foot: '#48846b' });
    }
  }
}

export default {
  draw(b) {
    cliff(b);
    stairs(b);
    // Moss and trailing greenery on the shaded side of the cliff.
    for (const [x, y, z, w] of [[-3.82, 0.37, -3.34, 1.16], [-2.64, 0.32, -3.83, 0.79], [1.74, 0.56, -3.94, 1.12], [2.79, 0.26, -3.64, 0.81],
      [2.67, 7.29, -3.48, 0.56], [3.04, 6.66, -3.48, 0.42], [-2.74, 7.48, -3.58, 0.68], [-2.91, 6.75, -3.51, 0.51], [-2.59, 6.3, -3.58, 0.41]]) {
      b.blob(w, C.leafDeep, { at: [x, y, z], scale: [1.21, 1.12, 0.78] }, { seed: y, foot: '#498464' });
    }
    b.box(7.74, 0.54, 7.56, SHADE, { at: [0, -0.04, 0.16] }, 0.25);
    b.box(5.87, 2.46, 3.92, SHADE, { at: [0, 0.34, 0] }, 0.65);
    b.lathe([[2.78, 0.45], [2.62, 2.73], [2.25, 3.57], [2.46, 5], [2.29, 5.56], [1.04, 6.28], [0.9, 6.8], [0, 7]], ROBE, { scale: [1, 1, 0.66] }, 18, SHADE);
    b.ball(1, STONE, { at: [0, 5.88, 0.26], scale: [1.26, 1.16, 1.18] }, 12);
    for (let j = 0; j < 3; j++) {
      const y = 5.27 - j * 0.34;
      b.tube([[-1.79, y + 0.76, 0.66], [-1.09, y + 0.19, 1.42], [0, y - 0.17, 1.59], [1.09, y + 0.19, 1.42], [1.79, y + 0.76, 0.66]], [0.12, 0.15, 0.11, 0.15, 0.12], FOLD, {}, 7);
    }
    for (const s of [-1, 1]) {
      const x = s * 1.49;
      b.tube([[x, 2.87, 0.26], [x, 3.04, 1.76], [x, 2.73, 2.08], [x, 0.91, 2.13]], [1.14, 1.07, 0.93, 0.8], ROBE, {}, 12, 3);
      b.ball(0.9, STONE, { at: [x, 0.83, 2.45], scale: [0.99, 0.51, 1.41] }, 10);
      for (let i = 0; i < 5; i++) b.ball(0.22 - 0.011 * i, STONE, { at: [x + (i - 2) * s * 0.33, 0.73, 3.61 - 0.024 * i * i], scale: [1, 0.96, 1.34] }, 7);
      b.tube([[s * 1.34, 5.26, 0], [s * 2.09, 5.14, 0.18], [s * 2.42, 4.21, 0.68], [s * 1.94, 3.99, 1.76]], [0.89, 0.96, 0.83, 0.66], ROBE, {}, 12, 3);
      b.ball(0.61, STONE, { at: [s * 1.69, 3.86, 2.19], scale: [1, 0.54, 1.25] }, 11);
      b.tube([[s * 1.27, 3.96, 2.31], [s * 1.06, 3.79, 2.47], [s * 0.92, 3.6, 2.55]], [0.15, 0.14, 0.096], STONE);
      for (let i = 0; i < 4; i++) {
        const a = s * (1.27 + 0.24 * i);
        b.tube([[a, 3.83, 2.31], [a, 3.72, 2.78], [a, 3.18 + 0.036 * i, 2.99 - i * 0.02]], [0.147, 0.15, 0.124], STONE, {}, 6);
      }
    }
    b.group({ at: [0, 7.81, 0.34], rot: [0.13, 0, 0] }, () => head(b));
  },
  solid: [{ w: 7.76, d: 8 }, { x: -4.3, r: 2.14 }, { x: 4.36, r: 2.18 }, { x: -4.6, z: 1.9, w: 2.52, d: 2.54 }, { x: 4.78, z: 1.8, r: 1.45 }],
} satisfies Model;
