import type { Model } from '../../../kit/builder';

export default {
  // A trained row: posts and wires, gnarled stocks, a hedge of leaves with fat bunches hanging below it.
  draw: (b) => {
    for (const x of [-2.45, 0, 2.45]) b.box(0.13, 1.35, 0.13, '#c39a76', { at: [x, 0, 0] }, 0);
    for (const y of [0.55, 1.27]) b.box(4.9, 0.04, 0.04, '#a57f60', { at: [0, y, 0] }, 0);
    for (const x of [-1.65, -0.55, 0.65, 1.7]) b.tube([[x, 0, 0], [x + 0.13, 0.32, 0.05], [x - 0.04, 0.75, 0]], [0.11, 0.06], '#9a785e', {}, 4, 1);
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.55;
      b.blob(0.37, i % 2 ? '#8fcf9f' : '#a6d99c', { at: [x, 1.05 + (i % 3) * 0.06, Math.sin(i * 2.1) * 0.05], scale: [1.05, 0.85, 0.7] }, { detail: 0, lump: 0.08, seed: i, foot: '#69b488' });
    }
    for (let i = 0; i < 10; i++) b.leaf(0.26, 0.32, '#c4e6a4', { at: [(i - 4.5) * 0.48, 1.18 + Math.sin(i * 1.7) * 0.12, i % 2 ? 0.2 : -0.2] }, { turn: (i % 2 ? 0 : Math.PI) + Math.sin(i) * 0.7, lift: 0.25, steps: 1, wide: 0.5 });
    // Three bunches a side: broad shoulders over a narrow tip.
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? 1 : -1;
      const x = (i - 2.5) * 0.78;
      b.blob(0.17, '#8d6fc0', { at: [x, 0.74, s * 0.27], scale: [1.1, 0.9, 0.9] }, { detail: 0, lump: 0.09, seed: i });
      b.blob(0.12, '#7a5cae', { at: [x + 0.02, 0.54, s * 0.28], scale: [0.9, 1.15, 0.9] }, { detail: 0, lump: 0.09, seed: i + 3 });
    }
  },
  solid: { w: 5, d: 0.5 },
} satisfies Model;
