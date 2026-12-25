import type { Builder, Model } from '../builder';

const stem = (b: Builder, h: number) => b.tube([[0, -0.03, 0], [0, h, 0]], [0.035, 0.025], '#74b98a', {}, 3, 1);
const leaves = (b: Builder) => {
  for (const [turn, x, z] of [[0.7, 0.1, 0.1], [3.6, -0.15, 0], [5.4, 0.05, -0.12]]) b.leaf(0.26, 0.17, '#93d29a', { at: [x, 0, z] }, { turn, lift: 0.85, steps: 1, droop: 0.2, foot: '#69b488' });
};

/** Where the flowers of a clump stand: [x, z, height, tilt, turn]. */
const CLUMP = [[0, 0.06, 0.5, 0.25, 0.3], [0.3, -0.08, 0.36, 0.35, 1.6], [-0.27, -0.06, 0.4, 0.3, 4.4]] as const;

export default {
  // Round frilly heads in two layers.
  marigolds: {
    draw: (b) => {
      CLUMP.forEach(([x, z, h, tilt, turn], i) =>
        b.group({ at: [x, 0, z], rot: [0, turn, 0] }, () => {
          stem(b, h);
          b.group({ at: [0, h - 0.03, 0], rot: [tilt, 0, 0] }, () => {
            b.lathe([[0, -0.04], [0.18, 0.04], [0.13, 0.12]], i === 1 ? '#ffc861' : '#ffa24a', {}, 8);
            b.lathe([[0.13, 0.08], [0.1, 0.17], [0, 0.2]], i === 1 ? '#ffdf94' : '#ffbd68', {}, 6);
          });
        })
      );
      leaves(b);
      b.sway(0.03);
    },
  } satisfies Model,
  daisies: {
    draw: (b) => {
      CLUMP.forEach(([x, z, h, tilt, turn]) =>
        b.group({ at: [x, 0, z], rot: [0, turn, 0] }, () => {
          stem(b, h);
          b.group({ at: [0, h, 0], rot: [tilt, 0, 0] }, () => {
            for (let i = 0; i < 6; i++) b.leaf(0.2, 0.19, '#ffffff', {}, { turn: (i / 6) * Math.PI * 2, lift: 0.1, steps: 1, wide: 0.72, droop: 0.2, fold: 0, foot: '#e6e6fa' });
            b.cone(0.085, 0.07, '#ffd166', {}, 6);
          });
        })
      );
      leaves(b);
      b.sway(0.03);
    },
  } satisfies Model,
};
