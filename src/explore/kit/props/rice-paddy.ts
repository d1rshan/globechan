import type { Model } from '../builder';

export default {
  // A flooded field: still water in a low mud rim, with rows of young rice. Flat: you wade through it.
  draw: (b) => {
    const [w, d] = [5.6, 4.4];
    b.box(w, 0.06, d, '#a9d9ef', { at: [0, 0.01, 0] }, 0);
    for (const s of [-1, 1]) {
      b.box(w + 0.5, 0.17, 0.4, '#cdbb95', { at: [0, 0, (s * d) / 2] }, 0).box(0.4, 0.165, d, '#cdbb95', { at: [(s * w) / 2, 0, 0] }, 0);
      b.box(w + 0.34, 0.05, 0.2, '#b4dfa0', { at: [0, 0.155, (s * d) / 2] }, 0).box(0.2, 0.05, d, '#b4dfa0', { at: [(s * w) / 2, 0.15, 0] }, 0);
    }
    for (let row = 0; row < 5; row++)
      for (let i = 0; i < 6; i++) {
        const at = [(i - 2.5) * 0.86 + (row % 2 ? 0.1 : -0.1), 0.05, (row - 2) * 0.8] as const;
        for (const s of [0, 1]) b.leaf(0.6, 0.2, s ? '#c0ecb0' : '#a2dfa6', { at }, { turn: i * 1.7 + row * 2.3 + s * 3, lift: 1.4, steps: 1, droop: 0.3, foot: '#74c59c' });
      }
  },
} satisfies Model;
