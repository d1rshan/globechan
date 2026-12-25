import type { Model } from '../builder';

export default {
  draw: (b) => {
    b.box(3, 0.24, 13, '#fffdf7', {}, 0.08).box(2.4, 0.03, 12.4, '#9fdce4', { at: [0, 0.225, 0] }, 0).box(1.7, 0.02, 11.6, '#8bd0e2', { at: [0, 0.25, 0] }, 0);
    b.cyl(0.62, 0.62, 0.1, '#fffdf7', { at: [0, 0.25, 0] }, 14).cyl(0.42, 0.42, 0.03, '#b9e8ee', { at: [0, 0.35, 0] }, 12);
    for (const [x, z] of [[-0.6, 3.6], [0.5, 4.4], [0.6, -3.4], [-0.5, -4.6]]) b.cyl(0.3, 0.3, 0.03, '#a3dba0', { at: [x, 0.27, z] }, 9);
  },
  solid: { w: 3, d: 13 },
} satisfies Model;
