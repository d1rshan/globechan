import type { Model } from '../builder';

export default {
  // One long clipped hedge, with this week's pale young leaves on top.
  draw: (b) => {
    const n = 7;
    b.tube(
      Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * 0.92, 0.36, Math.sin(i * 1.3) * 0.05] as const),
      [0.3, 0.6, 0.52, 0.62, 0.53, 0.6, 0.3],
      '#97d391', { scale: [1, 0.95, 1] }, 8, 2, '#4f9f80'
    );
    for (let i = 0; i < 9; i++) {
      const at = [(i - 4) * 0.58, 0.84, Math.sin(i * 2.4) * 0.3] as const;
      for (const turn of [0.5, 3.4]) b.leaf(0.26, 0.15, '#d3efa6', { at }, { turn: turn + i, lift: 0.9, steps: 1, droop: 0.4, foot: '#a5da90' });
    }
  },
  solid: { w: 5.8, d: 1.1 },
} satisfies Model;
