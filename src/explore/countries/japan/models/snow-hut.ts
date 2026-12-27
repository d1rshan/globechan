import type { Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const SNOW = '#fbfcfd';
const SHADE = '#c9d7ea';

/** The doorway, `k` times its size. */
const door = (k: number): [number, number][] => [[-0.62, 0], [0.62, 0], [0.64, 0.6], [0.5, 1.02], [0.22, 1.26], [-0.22, 1.26], [-0.5, 1.02], [-0.64, 0.6]].map(([x, y]) => [x * k, y * k]);

export default {
  // A kamakura: a dome of packed snow, lit from inside, with rice cakes toasting in the doorway.
  draw: (b) => {
    b.lathe([[1.7, 0], [1.76, 0.45], [1.66, 1.05], [1.4, 1.6], [0.98, 2.0], [0.5, 2.21], [0, 2.27]], SNOW, {}, 18, SHADE);
    b.group({ at: [0, 0, 1.28] }, () => {
      b.relief(door(1.36), 0.5, SNOW, {}, SHADE);
      b.relief(door(1.02), 0, '#ffb45e', { at: [0, 0, 0.506] }, '#ffe08f');
      b.relief(door(0.72), 0, '#ffe9a8', { at: [0, 0, 0.512] }, '#fff6d6');
      // Its glow on the snow.
      b.sheet([[-0.66, 0.02, 0.5], [0.66, 0.02, 0.5], [0.95, 0.02, 1.15], [-0.95, 0.02, 1.15]], '#ffefca', [0, 1, 0]);
      b.box(0.52, 0.26, 0.24, '#8f6a55', { at: [0, 0, 0.62] }, 0).box(0.42, 0.05, 0.16, '#ff8b52', { at: [0, 0.25, 0.62] }, 0);
      for (const x of [-0.12, 0.12]) b.box(0.17, 0.1, 0.16, C.white, { at: [x, 0.3, 0.62] }, 0);
    });
    // Snow shovelled up round it.
    for (const [x, z, r] of [[-1.42, 1.0, 0.5], [1.46, 0.95, 0.46]] as const) b.blob(r, SNOW, { at: [x, 0.12, z], scale: [1.2, 0.66, 1] }, { foot: SHADE, seed: x * 3 });
  },
  solid: { r: 1.75 },
} satisfies Model;
