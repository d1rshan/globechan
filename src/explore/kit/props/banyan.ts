import type { Model } from '../builder';
import { DEEP, GREEN, puffs } from '../parts/nature';

const BARK = '#b7957c';

export default {
  // Wide as a house, with roots hanging from its branches that turn into trunks.
  draw: (b) => {
    b.tube([[0, -0.1, 0], [0.1, 0.9, 0], [-0.05, 2, 0], [0.1, 3.4, 0]], [1.05, 0.55, 0.5, 0.4], BARK, {}, 9, 2, '#8b6d5e');
    b.ring(5, 0.5, (i) => b.tube([[0, 0.55, 0], [0, 0.2, 0.35], [0.1 * (i - 2), -0.08, 0.85]], [0.22, 0.17, 0.05], '#a5836d', {}, 5, 1), 0.3);
    for (const [x, z] of [[2.1, 0.5], [-2, 0.7], [0.4, -2]]) b.tube([[0, 1.9, 0], [x * 0.5, 2.6, z * 0.5], [x, 3.2, z]], [0.32, 0.24, 0.16], BARK, {}, 6, 1);
    // [x, z, thickness]: the thick ones have taken root.
    for (const [x, z, r] of [[2.2, 0.7, 0.13], [-2.1, 0.9, 0.15], [0.5, -2.1, 0.13], [1.3, 1.5, 0.07], [-1.1, 1.7, 0.06], [-1.8, -1, 0.07], [1.7, -1.1, 0.06]])
      b.tube([[x, 3, z], [x * 1.04, 1.5, z * 1.03], [x * 1.02, r > 0.1 ? -0.05 : 0.5, z * 1.05]], [r * 1.2, r * 0.8, r > 0.1 ? r * 1.7 : 0], '#c2a28a', {}, 5, 1);
    puffs(b, DEEP, [[1.9, 3.3, 0.6, 1.25], [-1.9, 3.3, 0.7, 1.3], [0.4, 3.2, -1.9, 1.3], [0.1, 3.3, 1.75, 1.2]], 0.72);
    puffs(b, GREEN, [[0, 4.1, 0, 1.85, 2], [1.5, 3.95, -0.7, 1.05], [-1.35, 4, -0.6, 1.1]], 0.74);
    b.sway(0.003);
  },
  solid: { r: 1.2 },
} satisfies Model;
