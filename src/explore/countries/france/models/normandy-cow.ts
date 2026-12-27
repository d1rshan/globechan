import type { Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const [COAT, SHADE, BROWN, PINK, HOOF] = ['#fff4df', '#e0d3cc', '#a9714f', '#f6bcae', '#7d645e'];

export default {
  // A Normande: cream, splashed with brown, "spectacles" round its eyes, chewing on a tuft of grass.
  draw: (b) => {
    // Drawn a little large, then brought down to the traveller's height.
    b.group({ scale: 0.9 }, () => {
      const body = { at: [0, 0.92, -0.12] as const, scale: [0.94, 0.88, 1.42] as const };
      b.blob(0.62, COAT, body, { foot: SHADE, detail: 2, lump: 0.015 });
      // Patches, on the same stretched ball as the body: [pitch, yaw, size].
      b.group(body, () => {
        ([[-0.15, 1.75, 1.1], [-0.05, -1.25, 0.9], [-1.35, 0.3, 0.95], [-0.45, -2.6, 1], [0.1, 2.6, 0.75]] as const).forEach(([pitch, yaw, k], i) => {
          const shape = [[-0.5, -0.2], [-0.15, -0.42], [0.12, -0.24], [0.48, -0.12], [0.24, 0.4], [-0.28, 0.3]] as const;
          b.patch(0.625, shape.map(([x, y]) => [x * k, y * k] as const), BROWN, { rot: [pitch, yaw, i * 1.7] }, 0.022, 2);
        });
      });
      // Short sturdy legs on dark hooves.
      for (const s of [-1, 1])
        for (const z of [0.4, -0.66]) {
          b.tube([[s * 0.34, 0.75, z], [s * 0.36, 0.12, z + 0.02]], [0.2, 0.13], z < 0 && s > 0 ? BROWN : COAT, {}, 7, 1, SHADE);
          b.cyl(0.14, 0.16, 0.16, HOOF, { at: [s * 0.36, 0, z + 0.03] }, 7);
        }
      b.ball(0.24, PINK, { at: [0, 0.5, -0.45], scale: [1, 0.75, 1.1] }, 8);
      for (const s of [-1, 1]) b.cone(0.055, 0.15, PINK, { at: [s * 0.11, 0.37, -0.42], rot: [Math.PI, 0, 0] }, 5);
      b.tube([[0, 1.18, -0.93], [0.04, 0.9, -1.1], [0.1, 0.5, -1.08]], [0.07, 0.04], COAT, {}, 5, 2);
      b.blob(0.11, BROWN, { at: [0.11, 0.42, -1.08], scale: [0.9, 1.4, 0.9] }, { detail: 0 });

      // Neck, then the head, turned to see who's there.
      b.tube([[0, 0.95, 0.45], [0.04, 1.2, 0.72], [0.09, 1.32, 0.86]], [0.38, 0.27], COAT, {}, 8, 1, SHADE);
      b.group({ at: [0.11, 1.36, 0.94], rot: [0.06, 0.42, 0.05] }, () => {
        b.blob(0.36, COAT, { scale: [0.96, 1, 0.94] }, { foot: '#f1e4d6', detail: 2, lump: 0 });
        b.blob(0.25, PINK, { at: [0, -0.2, 0.28], scale: [1.12, 0.76, 0.85] }, { foot: '#e59f92', lump: 0 });
        b.group({ scale: [0.96, 1, 0.94] }, () => {
          for (const s of [-1, 1]) b.patch(0.362, [[-0.34, -0.28], [0.28, -0.32], [0.4, 0.18], [0, 0.42], [-0.34, 0.24]], BROWN, { rot: [-0.2, s * 0.6, 0] }, 0.012, 2);
        });
        // A brown forelock between the horns.
        b.blob(0.13, BROWN, { at: [0, 0.34, 0.08], scale: [1.2, 0.65, 1] }, { detail: 0, lump: 0.08 });
        for (const s of [-1, 1]) {
          b.ball(0.072, C.ink, { at: [s * 0.205, 0.075, 0.305], scale: [0.85, 1.15, 0.7] }, 7).ball(0.026, C.white, { at: [s * 0.215, 0.115, 0.355] }, 4);
          b.ball(0.03, '#b87f76', { at: [s * 0.1, -0.17, 0.49], scale: [1, 1.2, 0.5] }, 4);
          b.leaf(0.36, 0.3, BROWN, { at: [s * 0.3, 0.12, -0.06] }, { turn: (s * Math.PI) / 2, lift: 0.05, droop: 0.7, fold: 0.35, steps: 2 });
          b.tube([[s * 0.17, 0.3, -0.02], [s * 0.3, 0.42, -0.01], [s * 0.3, 0.55, 0.06]], [0.065, 0.015], '#e9c98f', {}, 5, 2);
        }
        // The grass sticks out of both corners of its mouth.
        for (const [turn, lift, len] of [[1.5, 0.25, 0.34], [1.15, -0.15, 0.3], [1.8, -0.05, 0.28], [-1.4, 0.05, 0.22]] as const)
          b.leaf(len, 0.09, '#7fc48a', { at: [Math.sign(turn) * 0.12, -0.27, 0.45] }, { turn, lift, droop: 0.9, steps: 2 });
      });
    });
  },
  solid: { w: 1.1, d: 1.9, z: 0.1 },
} satisfies Model;
