import type { Model } from '../../../kit/builder';

/** [x, z, height, turn, size] */
const CLUMP = [[-0.02, 0.2, 1.05, 0.05, 1], [-0.55, -0.05, 1.3, -0.35, 0.92], [0.55, 0, 1.2, 0.4, 0.95], [0.08, -0.35, 1.5, -0.05, 0.9]] as const;

export default {
  // Big heads on stout stems, all looking the same way, as they do.
  draw: (b) => {
    CLUMP.forEach(([x, z, h, turn, size], i) =>
      b.group({ at: [x, 0, z], rot: [0, turn, 0] }, () => {
        b.tube([[0, -0.03, 0], [0, h * 0.6, -0.08], [0, h, -0.04]], [0.06, 0.045], '#74b98a', {}, 3, 1);
        for (const s of [-1, 1]) b.leaf(0.45, 0.3, '#8fcf9f', { at: [0, h * (s > 0 ? 0.35 : 0.55), -0.06] }, { turn: s * (1.3 + i * 0.15), lift: 0.3, steps: 1, wide: 0.45 });
        // The head is built facing up, then tipped to face front.
        b.group({ at: [0, h, 0.02], rot: [1.35, 0, 0], scale: size }, () => {
          b.cone(0.2, 0.13, '#69b488', { at: [0, -0.02, 0], rot: [Math.PI, 0, 0] }, 6);
          for (let k = 0; k < 9; k++) b.leaf(0.45, 0.31, k % 2 ? '#ffd24a' : '#ffbf3a', { at: [0, k % 2 ? 0.015 : -0.005, 0] }, { turn: (k / 9) * Math.PI * 2, lift: 0.08, steps: 1, wide: 0.6 });
          b.lathe([[0.29, 0], [0.23, 0.09], [0, 0.12]], '#8a6248', {}, 7);
          b.lathe([[0.15, 0.1], [0, 0.15]], '#b07f52', {}, 6);
        });
      })
    );
    b.sway(0.02);
  },
} satisfies Model;
