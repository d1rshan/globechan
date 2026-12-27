import type { Builder, Model, Pose } from '../builder';
import { C } from '../palette';
import { on, type Round } from '../parts/wrap';

const COAT = '#dc9f6c';
const SHADE = '#b87c52';
const CREAM = '#fff3e2';
const HOOF = '#6b5148';
const SPOT = '#fff0da';

type V3 = readonly [number, number, number];

/** Big ears, big eyes; `antlers` in velvet, for the buck. */
function head(b: Builder, pose: Pose, antlers = false): void {
  b.group(pose, () => {
    b.blob(0.31, COAT, { scale: [0.95, 0.95, 1] }, { foot: SHADE, lump: 0, detail: 2 });
    b.tube([[0, -0.05, 0.12], [0, -0.09, 0.34], [0, -0.1, 0.46]], [0.22, 0.165, 0.12], CREAM, {}, 7, 1);
    b.blob(0.075, C.ink, { at: [0, -0.045, 0.555], scale: [1.15, 0.85, 0.7] }, { detail: 0, lump: 0 });
    for (const s of [-1, 1]) {
      b.ball(0.065, C.ink, { at: [s * 0.222, 0.045, 0.185], rot: [0, s * 0.8, 0], scale: [0.9, 1.25, 0.6] }, 5).box(0.03, 0.035, 0.02, C.white, { at: [s * 0.25, 0.08, 0.218] }, 0);
      // Ears held out to the sides, their insides to the front.
      b.group({ at: [s * 0.19, 0.14, -0.03], rot: [0, 0, s * 2] }, () => {
        b.leaf(0.38, 0.3, COAT, { rot: [Math.PI / 2, 0, 0] }, { droop: 0.3, steps: 3, fold: -0.25, wide: 0.55 });
        b.leaf(0.27, 0.15, '#f7c4b0', { at: [0, -0.05, 0.035], rot: [Math.PI / 2, 0, 0] }, { droop: 0.25, steps: 1, fold: 0 });
      });
      if (antlers) {
        b.tube([[s * 0.1, 0.24, -0.04], [s * 0.2, 0.52, -0.12], [s * 0.3, 0.74, -0.04], [s * 0.24, 0.94, 0.04]], [0.055, 0.05, 0.042, 0.02], '#c9a27e', {}, 5, 1);
        b.tube([[s * 0.17, 0.44, -0.09], [s * 0.17, 0.56, 0.1]], [0.042, 0.018], '#c9a27e', {}, 5, 1).tube([[s * 0.29, 0.72, -0.05], [s * 0.42, 0.88, -0.1]], [0.036, 0.016], '#c9a27e', {}, 5, 1);
      }
    }
  });
}

/** White spots in rows along its back, each lying flat on the coat. */
function spots(b: Builder, body: Round): void {
  for (const s of [-1, 1])
    for (const [t, up] of [[0.85, 0.72], [1.55, 0.8], [2.25, 0.7], [1.2, 0.34], [1.95, 0.34]] as const) b.blob(0.085, SPOT, { at: on(body, s * t, up, -0.115) }, { detail: 0, lump: 0 });
}

function standing(b: Builder): void {
  const body: Round = { at: [0, 1.0, 0], size: [0.4, 0.4, 0.68] };
  b.blob(1, COAT, { at: body.at, scale: body.size }, { foot: '#f0d2b0', lump: 0.012, detail: 2 });
  spots(b, body);
  for (const s of [-1, 1])
    for (const z of [0.42, -0.42]) {
      const x = s * 0.22;
      b.tube([[x, 0.95, z], [x, 0.5, z + (z > 0 ? 0.02 : -0.07)], [x, 0.1, z]], [0.17, 0.085, 0.075], COAT, {}, 6, 1, SHADE).cyl(0.09, 0.1, 0.13, HOOF, { at: [x, 0, z] }, 5);
    }
  b.tube([[0, 1.12, 0.45], [0, 1.45, 0.72], [0.02, 1.72, 0.8]], [0.27, 0.19, 0.17], COAT, {}, 6, 2);
  head(b, { at: [0.04, 1.92, 0.88], rot: [0.08, 0.35, 0.06] }, true);
  b.blob(0.16, CREAM, { at: [0, 1.12, -0.68], scale: [0.95, 1.25, 0.7] }, { lump: 0.04 }).tube([[0, 1.24, -0.68], [0, 1.1, -0.86]], [0.07, 0.03], CREAM, {}, 5, 1);
}

function lying(b: Builder): void {
  const body: Round = { at: [0, 0.38, 0], size: [0.46, 0.38, 0.7] };
  b.blob(1, COAT, { at: body.at, scale: body.size }, { foot: '#f0d2b0', lump: 0.012, detail: 2 });
  spots(b, body);
  // Legs folded under.
  const fold = (path: readonly V3[]) => b.tube(path, [0.13, 0.09, 0.065], COAT, {}, 6, 1, SHADE).blob(0.085, HOOF, { at: path[2], scale: [1, 0.8, 1.2] }, { detail: 0, lump: 0 });
  for (const s of [-1, 1]) {
    fold([[s * 0.26, 0.24, 0.42], [s * 0.36, 0.11, 0.8], [s * 0.2, 0.08, 0.55]]);
    b.blob(0.27, COAT, { at: [s * 0.33, 0.27, -0.36], scale: [0.65, 0.95, 1.15] }, { foot: SHADE, lump: 0 });
    fold([[s * 0.42, 0.16, -0.4], [s * 0.5, 0.09, -0.12], [s * 0.46, 0.08, 0.08]]);
  }
  b.tube([[0, 0.5, 0.45], [0, 0.82, 0.68], [0, 1.05, 0.74]], [0.26, 0.18, 0.165], COAT, {}, 6, 2);
  head(b, { at: [0, 1.24, 0.8], rot: [0.1, -0.35, -0.08], scale: 0.95 });
  b.blob(0.14, CREAM, { at: [0, 0.42, -0.7], scale: [0.95, 1.1, 0.7] }, { lump: 0.04 });
}

export default {
  // Two spotted deer, tame enough to bow for a biscuit: a buck standing, a doe lying in the shade.
  draw: (b) => {
    b.group({ at: [-0.72, 0, -0.1], rot: [0, 0.25, 0] }, () => standing(b));
    b.group({ at: [0.72, 0, 0.3], rot: [0, -0.4, 0] }, () => lying(b));
  },
  solid: { w: 2.6, d: 2.2, z: 0.2 },
} satisfies Model;
