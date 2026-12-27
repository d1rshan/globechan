import type { Model } from '../../../kit/builder';

function pine(snow: boolean): Model {
  return {
    draw: (b) => {
      b.cyl(0.11, 0.18, 1.15, '#9c7c64', {}, 5);
      const green = ['#64a686', '#76b28e', '#8ac6a0'];
      const tiers = [[0.54, 1.04, 1.23], [1.44, 0.82, 1.14], [2.23, 0.61, 1.24]];
      tiers.forEach(([y, r, h], i) => {
        b.lathe([[0, 0.23], [r * 0.85, 0], [r, 0.16], [r * 0.63, h * 0.5], [0, h]], green[i], { at: [0, y, 0], rot: [i * 0.027, 0, -i * 0.035] }, 6);
        if (snow) b.lathe([[r * 0.67, h * 0.48], [r * 0.61, h * 0.55], [0, h * 1.02]], '#f0f4ef', { at: [0, y, 0], rot: [i * 0.027, 0, -i * 0.035] }, 6);
      });
    },
    solid: { r: 0.32 },
  };
}

export default {
  'ridge-pine': pine(false),
  'frost-pine': pine(true),
  'meadow-shrub': {
    draw: (b) => {
      for (const [x, z, r, color] of [[-0.46, -0.13, 0.48, '#94c88a'], [0.16, -0.22, 0.66, '#a8d48f'], [0.52, 0.1, 0.42, '#7ebd84'], [0.05, 0.36, 0.42, '#b5d88f']] as const) {
        b.blob(r, color, { at: [x, 0.36, z], scale: [1, 0.79, 1] }, { foot: '#6da47b', detail: 0, seed: x });
      }
    },
    solid: { r: 0.51 },
  },
  'scree-clump': {
    draw: (b) => {
      b.blob(0.58, '#d0cacf', { at: [-0.15, 0.24, 0], scale: [1.1, 0.79, 0.9] }, { foot: '#a39daa', detail: 0, seed: 3 });
      b.blob(0.32, '#ddd9d2', { at: [0.5, 0.12, 0.32], scale: [1, 0.68, 0.9] }, { foot: '#ab9fac', detail: 0, seed: 6 });
    },
    solid: { r: 0.58 },
  },
} satisfies Record<string, Model>;
