import type { Model } from '../builder';

export default {
  // A tuft of blades bending outwards.
  draw: (b) => {
    for (const [turn, long, lean] of [[0.2, 0.66, 1.5], [1.9, 0.5, 1.3], [3.5, 0.58, 1.4], [4.9, 0.44, 1.2]])
      b.leaf(long, 0.2, '#b4e39c', { at: [Math.sin(turn) * 0.05, -0.02, Math.cos(turn) * 0.05] }, { turn, lift: lean, droop: 1, steps: 2, wide: 0.35, fold: 0.25, foot: '#69b488' });
    b.sway(0.05);
  },
} satisfies Model;
