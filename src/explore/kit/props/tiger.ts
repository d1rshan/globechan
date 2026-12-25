import type { Builder, Model } from '../builder';
import { C } from '../palette';
import { on, stroke, type Round } from '../parts/wrap';

const COAT = '#ffae5c';
const DEEP = '#f39a4c';
const STRIPE = '#51404a';
const CREAM = '#fff7ea';
const PINK = '#f3a09a';

type V3 = readonly [number, number, number];

/** The big round head, about 1.7 wide, centred. */
function head(b: Builder, fine = true): void {
  const d = (n: number) => (fine ? n : Math.ceil(n * 0.6));
  const skull: Round = { size: [0.86, 0.72, 0.72] };
  b.ball(1, COAT, { scale: skull.size }, d(20));
  for (const s of [-1, 1]) {
    // Ears: dark behind with the white spot real tigers have.
    b.group({ at: [s * 0.58, 0.58, -0.02], rot: [-0.1, s * 0.25, s * -0.45] }, () => {
      b.ball(0.29, STRIPE, { at: [0, 0, -0.035], scale: [1, 1, 0.42] }, d(11)).ball(0.285, COAT, { at: [0, 0, 0.02], scale: [1, 1, 0.42] }, d(11));
      b.ball(0.2, PINK, { at: [0, -0.02, 0.09], scale: [1, 1, 0.35] }, d(9)).ball(0.11, CREAM, { at: [0, 0.04, -0.14], scale: [1, 1, 0.3] }, d(9));
    });
    // Cheeks with a fluffy edge, brows, and the muzzle.
    b.ball(0.36, CREAM, { at: [s * 0.53, -0.27, 0.22], scale: [1, 0.82, 0.9] }, d(11));
    for (const [x, y, dx, dy] of [[0.72, -0.16, 0.24, -0.02], [0.7, -0.34, 0.2, -0.12], [0.56, -0.48, 0.12, -0.18]] as const) b.tube([[s * x, y, 0.16], [s * (x + dx * 0.55), y + dy * 0.4, 0.14], [s * (x + dx), y + dy, 0.1]], [0.15, 0.115, 0.025], CREAM, {}, 6, 2);
    b.ball(0.18, CREAM, { at: on(skull, s * 0.36, 0.42, -0.06), rot: [-0.35, s * 0.36, s * 0.2], scale: [0.95, 0.72, 0.5] }, d(11));
    b.ball(0.235, CREAM, { at: [s * 0.155, -0.25, 0.63], scale: [1, 0.84, 0.85] }, d(11));
    b.group({ at: on(skull, s * 0.42, 0.07, -0.01), rot: [-0.05, s * 0.42, 0] }, () => {
      b.ball(0.125, C.ink, { scale: [0.88, 1.18, 0.42] }, d(11));
      b.ball(0.045, C.white, { at: [0.035, 0.06, 0.04], scale: [1, 1, 0.5] }, d(6)).ball(0.022, C.white, { at: [-0.035, -0.06, 0.043], scale: [1, 1, 0.5] }, d(5));
    });
    b.ball(0.12, PINK, { at: on(skull, s * 0.76, -0.24, 0.09), rot: [0, s * 0.8, 0], scale: [1.1, 0.7, 0.45] }, d(9));
    for (const y of [-0.2, -0.3]) b.ball(0.018, STRIPE, { at: [s * 0.24, y, 0.82] }, d(5));
    // The smile.
    b.tube([[0, -0.27, 0.85], [s * 0.07, -0.335, 0.845], [s * 0.18, -0.32, 0.825]], [0.02, 0.024, 0.012], STRIPE, {}, 5, 3);
    for (const [i, up] of [0.26, 0.02].entries()) stroke(b, skull, [[s * 1.02, up - 0.02 - i * 0.02], [s * 1.35, up + 0.03], [s * 1.75, up + 0.12]], 0.062, STRIPE);
    stroke(b, skull, [[s * 0.16, 0.78], [s * 0.42, 0.88], [s * 0.85, 0.82]], 0.055, STRIPE);
  }
  b.ball(0.12, PINK, { at: [0, -0.12, 0.8], scale: [1.15, 0.75, 0.7] }, d(12));
  b.ball(0.13, CREAM, { at: [0, -0.43, 0.55], scale: [1.2, 0.8, 0.9] }, d(9));
  stroke(b, skull, [[0, 0.5], [0, 0.75], [0, 1.15]], 0.06, STRIPE);
  for (const up of [0.75, 0.35]) for (const s of [-1, 1]) stroke(b, skull, [[s * (Math.PI - 0.1), up], [s * 2.6, up + 0.06], [s * 2.15, up + 0.12]], 0.06, STRIPE);
}

function paw(b: Builder, r: number, at: V3, turn = 0): void {
  b.group({ at, rot: [0, turn, 0] }, () => {
    b.ball(r, CREAM, { at: [0, r * 0.62, 0], scale: [1.05, 0.72, 1.2] }, 9);
    for (const x of [-0.36, 0.36]) b.tube([[x * r, r * 0.95, r * 0.98], [x * r, r * 0.55, r * 1.17]], [r * 0.055, r * 0.055], STRIPE, {}, 3, 1);
  });
}

/** A tail along the points: striped, with a dark tip. */
function tail(b: Builder, points: readonly V3[], r: number): void {
  const n = points.length - 1;
  b.tube(points, points.map((_, i) => r * (1 - (i / n) * 0.15)), COAT, {}, 7, 2);
  const [x, y, z] = points[n];
  for (let i = 1; i < n; i++) {
    const [p, q] = [points[i], points[i + 1]];
    const part = (k: number): V3 => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
    b.tube([part(-0.02), part(0.3)], [r * 1.07, r * 1.05], STRIPE, {}, 7, 1);
  }
  b.ball(r * 1.12, STRIPE, { at: [x, y, z] }, 10);
}

/** Sitting up proudly, feet at y = 0. */
function sitting(b: Builder): void {
  const hips: Round = { at: [0, 0.6, -0.34], size: [0.8, 0.64, 0.74] };
  const back: Round = { at: [0, 1.02, -0.06], size: [0.6, 0.86, 0.56] };
  b.ball(1, COAT, { at: hips.at, scale: hips.size }, 15).ball(1, COAT, { at: back.at, scale: back.size }, 14);
  b.ball(1, CREAM, { at: [0, 0.98, 0.16], scale: [0.42, 0.66, 0.42] }, 11);
  // Its chest is fluffy: soft tufts, one over the other.
  for (const [x, y, z] of [[0, 1.02, 0.5], [-0.17, 1.14, 0.46], [0.17, 1.14, 0.46], [0, 1.26, 0.48]] as const) b.tube([[x, y + 0.2, z - 0.06], [x, y, z + 0.05], [x * 0.9, y - 0.2, z + 0.06]], [0.11, 0.13, 0.02], CREAM, {}, 6, 2);
  for (const s of [-1, 1]) {
    const thigh: Round = { at: [s * 0.6, 0.42, -0.02], size: [0.32, 0.42, 0.54] };
    b.ball(1, DEEP, { at: thigh.at, scale: thigh.size }, 11);
    paw(b, 0.23, [s * 0.68, 0, 0.46], s * 0.35);
    const leg: V3[] = [[s * 0.36, 1.1, 0.2], [s * 0.35, 0.62, 0.42], [s * 0.3, 0.16, 0.5]];
    b.tube(leg, [0.21, 0.2, 0.19], COAT, {}, 9, 2);
    paw(b, 0.25, [s * 0.3, 0, 0.6]);
    for (const [y, w] of [[0.84, 0.05], [0.6, 0.048], [0.38, 0.042]] as const) {
      const z = 0.3 + (1.1 - y) * 0.22;
      b.tube([[s * 0.4, y - 0.03, z + 0.18], [s * 0.53, y, z + 0.08], [s * 0.565, y + 0.05, z - 0.06]], [0.01, w, 0.012], STRIPE, {}, 4, 2);
    }
    for (const [i, turn] of [0.95, 1.5, 2.05].entries()) stroke(b, thigh, [[s * turn, 0.9], [s * (turn + 0.05), 0.4], [s * (turn - 0.1), -0.1 + i * 0.05]], 0.05, STRIPE);
    for (const [i, up] of [0.42, 0.12, -0.18].entries()) stroke(b, back, [[s * (Math.PI - 0.15), up + 0.12], [s * 2.3, up + 0.05], [s * (1.45 + i * 0.1), up - 0.1]], 0.058, STRIPE);
    for (const up of [0.38, 0]) stroke(b, hips, [[s * (Math.PI - 0.2), up + 0.1], [s * 2.5, up + 0.02], [s * 1.95, up - 0.12]], 0.058, STRIPE);
  }
  b.group({ at: [0, 1.98, 0.2], rot: [0.04, 0.08, 0.05] }, () => head(b));
}

/** The cub, playing: chest down, bottom up. */
function cub(b: Builder): void {
  const body: Round = { at: [0, 0.42, -0.42], size: [0.36, 0.34, 0.52] };
  b.ball(1, COAT, { at: body.at, rot: [0.3, 0, 0], scale: body.size }, 11);
  for (const s of [-1, 1]) {
    b.tube([[s * 0.2, 0.3, -0.02], [s * 0.27, 0.12, 0.3]], [0.13, 0.11], COAT, {}, 9, 2);
    paw(b, 0.14, [s * 0.27, 0, 0.42]);
    b.ball(0.2, DEEP, { at: [s * 0.24, 0.36, -0.66], scale: [0.7, 1.1, 1] }, 10);
    paw(b, 0.14, [s * 0.27, 0, -0.6]);
  }
  for (const [z, y, r] of [[-0.3, 0.42, 0.36], [-0.5, 0.49, 0.36], [-0.7, 0.54, 0.31]] as const)
    b.tube([-1, -0.5, 0, 0.5, 1].map((k): V3 => [Math.sin(k * 1.3) * r, y + Math.cos(k * 1.3) * r * 0.96, z - 0.08]), [0.008, 0.03, 0.034, 0.03, 0.008], STRIPE, {}, 4, 2);
  tail(b, [[0, 0.6, -0.84], [0.04, 0.82, -1], [0.1, 1.08, -0.98], [0.06, 1.28, -0.84]], 0.075);
  b.group({ at: [0, 0.56, 0.12], rot: [-0.14, 0, -0.14], scale: 0.54 }, () => head(b, false));
}

function butterfly(b: Builder, at: V3): void {
  b.group({ at, rot: [0.3, 0.5, 0] }, () => {
    b.ball(0.035, C.ink, { scale: [0.8, 0.8, 2.4] }, 6);
    for (const s of [-1, 1]) {
      b.ball(0.12, C.lilac, { at: [s * 0.1, 0.07, 0.04], rot: [0, 0, s * 0.75], scale: [1, 0.2, 0.9] }, 9).ball(0.085, '#b9c4ff', { at: [s * 0.08, 0.055, -0.1], rot: [0, 0, s * 0.75], scale: [1, 0.2, 0.9] }, 8);
    }
  });
}

export default {
  draw: (b) => {
    // A rock, with grass grown over it.
    b.blob(1, C.rock, { at: [-0.1, 0, 0], scale: [2.05, 0.4, 1.32] }, { seed: 2, lump: 0.03, detail: 2, foot: C.rockDeep });
    for (const [x, z, r, i] of [[1.6, 0.75, 0.42, 1], [-1.75, 0.55, 0.36, 5], [1.75, -0.6, 0.38, 3]] as const) b.blob(r, C.rock, { at: [x, 0.04, z], scale: [1, 0.7, 0.9] }, { seed: i, lump: 0.06, foot: C.rockDeep });
    b.cap(1, (t) => 0.42 + 0.1 * Math.sin(t * 5) + 0.07 * Math.sin(t * 8 + 1), '#a5d99f', { at: [-0.1, 0.03, 0], scale: [2.14, 0.41, 1.4] }, { rows: 4, sides: 26, foot: C.leafDeep });
    b.group({ at: [-0.55, 0.39, -0.08] }, () => sitting(b));
    tail(b, [[-0.5, 0.6, -0.9], [0, 0.54, -1.02], [0.5, 0.55, -0.98], [0.84, 0.8, -0.86], [0.9, 1.2, -0.82], [0.7, 1.5, -0.82], [0.44, 1.46, -0.84]], 0.125);
    b.group({ at: [0.98, 0.36, 0.3], rot: [0, -0.3, 0] }, () => cub(b));
    butterfly(b, [-1.07, 3.08, 0.12]);
    for (const [x, z, a] of [[-1.6, 0.92, 0], [1.3, 1.02, 1], [-1.75, -0.72, 2], [1.4, -1, 3]] as const)
      b.group({ at: [x, 0.02, z], rot: [0, a, 0] }, () => void b.ring(4, 0.04, (i) => void b.leaf(0.4 + (i % 2) * 0.1, 0.14, i % 2 ? C.leaf : C.leafDeep, {}, { lift: 1.2, droop: 0.9, steps: 2 })));
  },
  solid: { w: 4.2, d: 2.7 },
} satisfies Model;
