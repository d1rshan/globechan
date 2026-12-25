import type { Builder, Model } from '../builder';

const flower = (b: Builder, at: [number, number, number], color: string) =>
  b.group({ at }, () => {
    for (let i = 0; i < 5; i++) b.leaf(0.2, 0.15, color, {}, { turn: (i / 5) * Math.PI * 2, lift: 0.7, steps: 1, wide: 0.6, fold: 0 });
    b.cone(0.05, 0.12, '#ffe08a', {}, 5);
  });

export default {
  // A plump one with raised arms and a flower hat, and a round one at its foot.
  draw: (b) => {
    const [top, foot] = ['#9bd6a2', '#5caa86'];
    b.tube([[0, -0.1, 0], [0.02, 0.8, 0], [0, 1.55, 0], [0, 1.92, 0], [0, 2.06, 0]], [0.32, 0.4, 0.38, 0.26, 0], top, {}, 10, 1, foot);
    b.tube([[0.25, 0.75, 0], [0.62, 0.8, 0], [0.76, 1.15, 0], [0.77, 1.5, 0], [0.77, 1.62, 0]], [0.16, 0.18, 0.19, 0.15, 0], top, {}, 8, 1, foot);
    b.tube([[-0.25, 1.05, 0.05], [-0.56, 1.08, 0.05], [-0.68, 1.34, 0.05], [-0.68, 1.62, 0.05], [-0.68, 1.72, 0.05]], [0.13, 0.15, 0.16, 0.13, 0], top, {}, 8, 1, foot);
    flower(b, [0, 2.0, 0], '#ff9f8a');
    flower(b, [0.77, 1.56, 0], '#ffc861');
    b.blob(0.36, '#aedca0', { at: [0.55, 0.2, 0.6], scale: [1, 0.86, 1] }, { foot: '#6db58a', lump: 0.02 });
    flower(b, [0.55, 0.48, 0.6], '#ffd98a');
  },
  solid: { r: 0.45 },
} satisfies Model;
