import type { Model } from '../builder';

export default {
  // A lantern on a bent arm, like a shepherd's crook, with flowers at its foot.
  draw: (b) => {
    const iron = '#5b678a';
    b.lathe([[0.26, 0], [0.24, 0.12], [0.12, 0.24], [0.09, 0.5]], iron, {}, 8);
    b.tube([[0, 0.2, 0], [0, 1.5, 0], [0, 2.5, 0], [0.16, 2.9, 0], [0.46, 2.94, 0], [0.6, 2.72, 0]], [0.075, 0.06, 0.055, 0.05, 0.05, 0.045], iron, {}, 6, 2);
    b.group({ at: [0.6, 2.12, 0] }, () => {
      b.cone(0.3, 0.24, iron, { at: [0, 0.46, 0] }, 8).ball(0.05, iron, { at: [0, 0.7, 0] }, 5);
      b.lathe([[0, 0], [0.15, 0.02], [0.23, 0.24], [0.2, 0.48]], '#fff0b8', {}, 8).cyl(0.16, 0.12, 0.07, iron, { at: [0, -0.04, 0] }, 8);
    });
  },
  solid: { r: 0.28 },
} satisfies Model;
