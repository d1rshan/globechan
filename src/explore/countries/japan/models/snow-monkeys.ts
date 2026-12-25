import type { Builder, Model, Pose } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { on, stroke, type Round } from '../../../kit/parts/wrap';

const FUR = '#cdbba8';
const DARK = '#a8947f';
const RUFF = '#ebe0d2';
const FACE = '#ee8078';
const DEEP = '#d9655f';
const HAND = '#8d7a76';
const WATER = '#a5dde0';
const SNOW = '#fbfcfd';
const SHADE = '#cfdbeb';

type V3 = readonly [number, number, number];
/** The water's surface. */
const LEVEL = 0.72;

interface Look {
  eyes?: 'open' | 'closed';
  snow?: boolean;
}

/** A macaque's head, 1 wide: a bare red face in a thick pale ruff. */
function head(b: Builder, pose: Pose, { eyes = 'open', snow }: Look = {}): void {
  b.group(pose, () => {
    const skull: Round = { size: [0.5, 0.47, 0.46] };
    b.blob(1, FUR, { scale: skull.size }, { foot: DARK, detail: 2, lump: 0.012 });
    // The ruff: a pale mane round the face, its edge in tufts, fuller at the cheeks and chin.
    b.cap(1, (t) => 0.62 - 0.5 * Math.cos(t / 2) + 0.13 * Math.cos(t * 13), RUFF, { rot: [Math.PI / 2, 0, 0], scale: [0.5, 0.46, 0.47] }, { sides: 26, rows: 2, puff: (t, d) => 1.04 + d * (0.03 + 0.15 * Math.cos(t / 2)) });
    for (const s of [-1, 1])
      for (const [t, up, w, l] of [[1.1, -0.1, 0.17, 0.27], [0.85, -0.55, 0.17, 0.25]] as const) {
        const [x, y, z] = on(skull, s * t, up, -0.02);
        b.tube([[x, y + 0.05, z], [x + s * l * 0.5, y - l * 0.3, z - 0.04], [x + s * l * 0.85, y - l * 0.95, z - 0.12]], [w * 0.9, w, 0.015], RUFF, {}, 5, 1);
      }
    b.patch(1, [[0, 0.5], [0.3, 0.62], [0.58, 0.42], [0.55, 0.02], [0.48, -0.45], [0.2, -0.8], [-0.2, -0.8], [-0.48, -0.45], [-0.55, 0.02], [-0.58, 0.42], [-0.3, 0.62]], FACE, { scale: skull.size }, 0.13, 1);
    b.ball(0.2, FACE, { at: [0, -0.16, 0.42], scale: [1.05, 0.86, 0.76] }, 8);
    for (const s of [-1, 1]) {
      b.ball(0.075, '#f79d92', { at: on(skull, s * 0.62, -0.18, 0.06), rot: [0, s * 0.6, 0], scale: [1, 0.7, 0.4] }, 5);
      b.ball(0.12, '#e39a90', { at: [s * 0.49, 0.08, -0.02], scale: [0.45, 1, 0.8] }, 5);
      if (eyes === 'closed') stroke(b, skull, [[s * 0.2, 0.1], [s * 0.34, 0.01], [s * 0.5, 0.1]], 0.026, C.ink, 0.7, 0.13);
      else b.ball(0.062, C.ink, { at: on(skull, s * 0.35, 0.1, 0.11), rot: [0, s * 0.35, 0], scale: [0.85, 1.25, 0.5] }, 7).ball(0.022, C.white, { at: on(skull, s * 0.35 + 0.04, 0.17, 0.175) }, 4);
    }
    b.tube([[-0.09, -0.2, 0.557], [0, -0.235, 0.575], [0.09, -0.2, 0.557]], [0.012, 0.02, 0.012], DEEP, {}, 4, 2);
    if (snow) b.cap(1.06, (t) => 0.86 + 0.13 * Math.sin(t * 3 + 1), SNOW, { scale: skull.size }, { sides: 14, rows: 2, foot: SHADE, puff: (_, d) => 1.12 - 0.08 * d });
    else for (const [x, l] of [[-0.09, 0.4], [0.02, 0.05], [0.1, -0.35]] as const) b.tube([[x, 0.4, 0.02], [x - l * 0.08, 0.53, 0.03], [x - l * 0.3, 0.6, 0]], [0.1, 0.075, 0.01], FUR, {}, 5, 1);
  });
}

/** The back, chest and shoulders of one in the water, from the surface up. */
function chest(b: Builder, w: number): void {
  b.blob(w, FUR, { at: [0, 0.12, -0.04], scale: [1, 1.1, 0.84] }, { foot: DARK, detail: 2, lump: 0.02 });
  b.ball(w * 0.66, RUFF, { at: [0, 0.22, w * 0.42], scale: [1, 1.05, 0.72] }, 9);
}

const arm = (b: Builder, path: readonly V3[], r: number): void => {
  b.tube(path, [r * 1.15, r, r * 0.8], FUR, {}, 7, 2, DARK);
  const [x, y, z] = path[path.length - 1];
  b.ball(r * 0.95, HAND, { at: [x, y, z + 0.02], scale: [1, 0.6, 1.25] }, 7);
};

function ripple(b: Builder, x: number, z: number, r: number, wide = 1): void {
  for (const [k, w] of [[1.12, 0.055]] as const) b.lathe([[r * k + w, 0], [r * k, 0.02], [r * k - w, 0]], '#d9f3f1', { at: [x, LEVEL + 0.005, z], scale: [wide, 1, 1] }, 16);
}

/** A boulder with snow lying on it. */
function rock(b: Builder, x: number, z: number, r: number, h: number, seed: number, snow = 1): void {
  const turn = seed * 1.7;
  b.blob(r, seed % 3 ? C.rock : '#b9bdd0', { at: [x, h * 0.46, z], scale: [1.08, h / r / 1.9, 1], rot: [0, turn, 0] }, { foot: C.rockDeep, seed, lump: 0.06 });
  if (snow) b.blob(r * 0.78 * snow, SNOW, { at: [x + 0.06 * Math.sin(seed * 4), h * 0.8, z], scale: [1.08, 0.46, 1], rot: [0, turn, 0] }, { foot: SHADE, seed: seed + 3, lump: 0.1 });
}

export default {
  draw: (b) => {
    // Trodden snow, then the pool.
    b.lathe([[3.95, 0], [3.85, 0.13], [3.4, 0.24], [2.9, 0.26]], SNOW, { scale: [1, 1, 0.87] }, 26, SHADE);
    b.lathe([[3.05, LEVEL - 0.02], [1.7, LEVEL], [0, LEVEL]], WATER, { scale: [1, 1, 0.86] }, 26);
    b.lathe([[2.3, 0], [1.5, 0.012], [0, 0.012]], '#b9e7e6', { at: [0.1, LEVEL + 0.002, 0.1], scale: [1, 1, 0.8] }, 20);
    const ring = [[0.72, 0.76, 0.85], [1.24, 0.9, 1.12], [1.74, 0.86, 0.95], [2.95, 0.98, 1.42], [3.5, 0.84, 1.12], [4.02, 1.02, 1.5], [4.6, 0.9, 1.05], [5.08, 0.84, 1.2], [5.56, 0.74, 0.84]] as const;
    for (const [i, [a, r, h]] of ring.entries()) rock(b, Math.sin(a) * 3.05, Math.cos(a) * 2.62, r, h, i + 1);
    // The flat stones in front, worn smooth.
    for (const [x, w, s] of [[-0.92, 1.02, 4], [0.95, 1.06, 7]] as const) b.blob(1, '#d3d0cf', { at: [x, 0.4, 2.62], scale: [w, 0.5, 0.66], rot: [0, s, 0] }, { foot: '#a9a6b4', seed: s, lump: 0.03 });
    for (const [x, z, r] of [[-1.75, 2.72, 0.32], [0.06, 3.02, 0.3]] as const) b.blob(r, SNOW, { at: [x, 0.66, z], scale: [1.25, 0.5, 0.9] }, { foot: SHADE, seed: r * 20 });

    // In front, arms on the warm stone and eyes shut, with snow on its head.
    b.group({ at: [-0.72, LEVEL, 1.3], scale: 1.22 }, () => {
      chest(b, 0.62);
      arm(b, [[-0.5, 0.32, 0.12], [-0.72, 0.22, 0.6], [-0.36, 0.22, 0.92]], 0.18);
      arm(b, [[0.5, 0.32, 0.12], [0.7, 0.22, 0.6], [0.28, 0.24, 0.98]], 0.18);
      head(b, { at: [0, 0.94, 0.2], rot: [0.1, 0.06, 0.09], scale: 1.16 }, { eyes: 'closed', snow: true });
    });
    ripple(b, -0.72, 1.25, 0.86);
    // A young one beside it, holding on to the edge.
    b.group({ at: [0.86, LEVEL, 1.5], rot: [0, -0.18, 0], scale: 1.22 }, () => {
      chest(b, 0.4);
      arm(b, [[-0.3, 0.2, 0.1], [-0.4, 0.14, 0.4], [-0.2, 0.2, 0.62]], 0.12);
      arm(b, [[0.3, 0.2, 0.1], [0.42, 0.14, 0.4], [0.22, 0.2, 0.62]], 0.12);
      head(b, { at: [0, 0.62, 0.12], rot: [-0.08, -0.15, -0.1], scale: 0.86 });
    });
    ripple(b, 0.86, 1.45, 0.56);
    // Another up to its shoulders, further in.
    b.group({ at: [-1.55, LEVEL - 0.1, -0.75], rot: [0, 0.45, 0], scale: 1.22 }, () => {
      chest(b, 0.58);
      head(b, { at: [0, 0.86, 0.14], rot: [-0.05, 0.1, -0.05], scale: 1.08 }, { eyes: 'closed' });
    });
    ripple(b, -1.55, -0.75, 0.82);

    // A mother on the bank, looking through her baby's fur.
    b.group({ at: [1.75, 0, -1.35], rot: [0, -0.35, 0] }, () => {
      b.blob(1, C.rock, { at: [0, 0.5, 0.1], scale: [1.15, 0.62, 1.05] }, { foot: C.rockDeep, seed: 5, lump: 0.04 });
      b.group({ at: [0, 1.0, -0.12], scale: 1.18 }, () => {
        b.blob(0.6, FUR, { at: [0, 0.42, -0.05], scale: [1, 1.12, 0.92] }, { foot: DARK, detail: 2, lump: 0.02 }).ball(0.4, RUFF, { at: [0, 0.42, 0.26], scale: [1, 1.1, 0.7] }, 9);
        b.blob(0.13, DARK, { at: [0, 0.1, -0.62], scale: [0.9, 0.9, 1.2] });
        for (const s of [-1, 1]) {
          b.tube([[s * 0.36, 0.12, 0.05], [s * 0.66, 0.38, 0.45], [s * 0.52, 0.02, 0.76]], [0.25, 0.2, 0.13], FUR, {}, 7, 2, DARK);
          b.ball(0.15, HAND, { at: [s * 0.52, 0, 0.84], scale: [0.8, 0.5, 1.25] }, 7);
        }
        head(b, { at: [0, 1.22, 0.18], rot: [0.28, 0.1, 0], scale: 1.12 });
        // The baby, in her lap.
        b.group({ at: [0.02, 0.05, 0.62], rot: [0, 0.35, 0] }, () => {
          b.blob(0.3, '#c2ab95', { at: [0, 0.22, 0], scale: [1, 1.05, 0.9] }, { foot: DARK, lump: 0.02 });
          for (const s of [-1, 1]) b.tube([[s * 0.17, 0.1, 0.08], [s * 0.27, 0.14, 0.3], [s * 0.18, 0, 0.42]], [0.12, 0.1, 0.08], '#c2ab95', {}, 5, 2, HAND);
          head(b, { at: [0, 0.6, 0.06], rot: [0.05, 0.1, 0.12], scale: 0.7 });
        });
        arm(b, [[-0.48, 0.76, 0.06], [-0.62, 0.52, 0.5], [-0.24, 0.62, 0.72]], 0.16);
        arm(b, [[0.48, 0.76, 0.06], [0.64, 0.5, 0.42], [0.34, 0.34, 0.7]], 0.16);
      });
    });

    // Hot water runs in through a bamboo spout.
    b.group({ at: [-0.3, 0, -2.35], rot: [0, 0.1, 0] }, () => {
      for (const s of [-1, 1]) b.tube([[s * 0.32, 0.6, 0], [s * -0.1, 1.75, 0]], [0.06, 0.05], C.woodDeep, {}, 5, 1);
      b.tube([[0, 1.72, -0.75], [0, 1.4, 1.15]], [0.13, 0.13], '#b5d58d', {}, 8, 1);
      for (const k of [0.25, 0.62]) b.tube([[0, 1.72 - 0.32 * k, -0.75 + 1.9 * k], [0, 1.72 - 0.32 * (k + 0.03), -0.75 + 1.9 * (k + 0.03)]], [0.15, 0.15], '#93bd78', {}, 8, 1);
      b.tube([[0, 1.4, 1.12], [0, 1.25, 1.34], [0, LEVEL, 1.42]], [0.09, 0.085, 0.13], '#e2f6f5', {}, 6, 2);
      b.blob(0.2, C.white, { at: [0, LEVEL + 0.02, 1.42], scale: [1.4, 0.4, 1.2] }, { foot: '#d9f3f1' });
    });

    // Steam drifting off the water.
    for (const [i, [x, y, z, r]] of ([[0.3, 0.98, -0.35, 0.4], [0.68, 1.3, -0.45, 0.33], [0.4, 1.62, -0.5, 0.27], [0.62, 1.93, -0.5, 0.2], [0.5, 2.18, -0.5, 0.13]] as const).entries())
      b.blob(r, C.white, { at: [x, y, z], scale: [1.25, 0.85, 0.95] }, { seed: i, lump: 0.05, foot: '#dfeaf0' });
  },
  solid: { w: 7.2, d: 6.2 },
} satisfies Model;
