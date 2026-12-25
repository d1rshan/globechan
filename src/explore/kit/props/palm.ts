import type { Model } from '../builder';

export default {
  draw: (b) => {
    const bark = '#c9a583';
    b.tube([[0, -0.1, 0], [0.12, 1.1, 0], [0.5, 2.5, 0], [1.15, 4, 0]], [0.34, 0.2, 0.16, 0.13], bark, {}, 6, 1, '#a27f66');
    // Rings where old leaves were.
    for (const [x, y, r] of [[0.07, 0.75, 0.24], [0.2, 1.5, 0.21], [0.42, 2.25, 0.19], [0.74, 3.05, 0.17]]) b.cyl(r, r * 0.88, 0.16, '#b48e70', { at: [x, y, 0], rot: [0, 0, -0.3] }, 6);
    b.group({ at: [1.15, 3.95, 0], rot: [0, 0, -0.2] }, () => {
      for (let i = 0; i < 8; i++) {
        const long = i % 2;
        b.leaf(long ? 2.4 : 2.1, 0.95, long ? '#93d596' : '#7cc890', { at: [0, 0.05, 0] }, { turn: (i / 8) * Math.PI * 2, lift: long ? 0.35 : 0.7, droop: long ? 2 : 1.7, fold: 0.26, steps: 3, wide: 0.45, foot: '#4fa381' });
      }
      b.leaf(1.3, 0.5, '#c0e8a0', {}, { turn: 0.9, lift: 1.25, droop: 0.9, steps: 2, foot: '#7cc890' }).leaf(1.2, 0.5, '#c0e8a0', {}, { turn: 3.6, lift: 1.2, droop: 0.9, steps: 2, foot: '#7cc890' });
      for (const [x, z] of [[0.2, 0.18], [-0.2, 0.14], [0.02, -0.24]]) b.blob(0.2, '#b98a63', { at: [x, -0.16, z] }, { foot: '#8f6549', lump: 0 , detail: 0 });
    });
    b.sway(0.006);
  },
  solid: { r: 0.35 },
} satisfies Model;
