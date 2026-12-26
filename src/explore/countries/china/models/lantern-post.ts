import type { Model } from '../../../kit/builder';

export default {
  draw: (b) => {
    const wood = '#82655e';
    const gold = '#f4bc61';
    b.cyl(0.27, 0.32, 0.15, '#bdb3a9', {}, 9);
    b.cyl(0.085, 0.125, 3.1, wood, {}, 8);
    b.tube([[0, 3.02, 0], [0.4, 3.02, 0], [0.76, 3.16, 0]], [0.08, 0.062, 0.032], wood, {}, 7, 2);
    b.cyl(0.021, 0.021, 0.26, gold, { at: [0.59, 2.89, 0] }, 5);
    b.group({ at: [0.59, 2.52, 0] }, () => {
      b.ball(0.34, '#e47362', { scale: [1, 0.81, 1] }, 12);
      for (const a of [0, Math.PI / 3, 2 * Math.PI / 3]) {
        b.torus(0.327, 0.012, '#f49670', { rot: [0, a, 0], scale: [1, 0.81, 1] });
      }
      for (const y of [-0.255, 0.24]) b.cyl(0.13, 0.13, 0.055, gold, { at: [0, y, 0] }, 8);
      b.cyl(0.028, 0.043, 0.19, '#db574c', { at: [0, -0.415, 0] }, 6);
    });
  },
  solid: { r: 0.28 },
} satisfies Model;
