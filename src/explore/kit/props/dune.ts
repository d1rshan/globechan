import type { Model } from '../builder';

/** Long gentle side, crest, steep side, tapering off to both ends. */
const height = (x: number, z: number) => {
  const crest = 0.5 - x * x * 0.045;
  const side = z < crest ? Math.cos(Math.min(1, (crest - z) / 3.6) * Math.PI) : Math.cos(Math.min(1, (z - crest) / 1.7) * Math.PI);
  return Math.max(0, 1 - (x / 4.6) ** 2) * (side * 0.5 + 0.5) * 1.5 + Math.sin(z * 5 + x * 0.8) * 0.02 - 0.12;
};

export default {
  draw: (b) => void b.mound(4.6, height, '#fbf0d2', {}, { rings: 7, around: 24, foot: '#ecd7a6' }),
  solid: { w: 6.4, d: 3.6, z: -0.4 },
} satisfies Model;
