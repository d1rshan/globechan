import type { Model } from '../builder';
import { FRESH, GREEN, puffs } from '../parts/nature';

export default {
  bush: {
    draw: (b) => {
      puffs(b, GREEN, [[0, 0.42, 0, 0.62], [0.55, 0.3, 0.14, 0.44]], 0.85);
      puffs(b, FRESH, [[-0.46, 0.3, 0.22, 0.42]], 0.85);
    },
  } satisfies Model,
  // Hydrangea-like balls of flowers over the leaves.
  'bush-flower': {
    draw: (b) => {
      puffs(b, GREEN, [[0, 0.4, 0, 0.64], [0.5, 0.28, 0.12, 0.42]], 0.85);
      const tones = ['#ffffff', '#c3ccff', '#ffe09a'];
      [[0.12, 0.86, 0.22], [-0.38, 0.62, 0.32], [0.58, 0.58, 0.3], [0.24, 0.46, 0.6], [-0.2, 0.72, -0.38], [0.62, 0.5, -0.2]].forEach(([x, y, z], i) =>
        b.ball(0.19, tones[i % 3], { at: [x, y, z] }, 6)
      );
    },
  } satisfies Model,
};
