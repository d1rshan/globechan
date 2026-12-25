import type { Model } from '../builder';

const soft = (d: number) => (d >= 1 ? 0 : Math.cos(d * Math.PI) * 0.5 + 0.5);
const hill = (x: number, z: number) => 4.6 * soft(Math.hypot(x + 0.6, z) / 6.6) + 2.4 * soft(Math.hypot(x - 3.4, z - 1.2) / 3.9);

/** Steps for the terraces: flat, then a short soft rise. */
const STEP = 0.85;
const terraced = (y: number) => {
  const t = y / STEP;
  return STEP * (Math.floor(t) + Math.min(1, (t % 1) * 0.35) + Math.max(0, (t % 1) - 0.72) * 2.7 * 0.86);
};

export default {
  hill: {
    draw: (b) => {
      b.mound(7.4, (x, z) => hill(x, z) - 0.12, '#c6eab0', {}, { rings: 7, around: 24, foot: '#c3e6c4' });
      // Flowers and a stone or two on its slopes.
      for (const [x, z, c] of [[1.8, 3.4, '#ffffff'], [2.4, 3.7, '#ffd66e'], [-3.2, 2.6, '#ffffff'], [-2.6, 3.2, '#ffc861'], [4.6, -1, '#ffffff'], [-1.2, -3.8, '#ffd66e']] as const)
        b.blob(0.16, c, { at: [x, hill(x, z) + 0.02, z] }, { detail: 0, lump: 0 });
      b.blob(0.6, '#d6d8e6', { at: [-2.9, hill(-2.9, 1.2), 1.2], scale: [1.2, 0.8, 1] }, { foot: '#a3a5c0', lump: 0.1 });
    },
    solid: [{ x: -0.6, r: 5.4 }, { x: 3.4, z: 1.2, r: 3.1 }],
  } satisfies Model,

  // Terraces of tea bushes winding round a hill.
  'tea-hill': {
    draw: (b) => {
      b.mound(7.4, (x, z) => terraced(hill(x, z)) - 0.1, '#cdeaa8', {}, { rings: 14, around: 26, foot: '#a9dba4' });
      const turns = 15;
      [0.55, 1.45, 2.3, 3.15, 4].forEach((y, k) => {
        // Walk outwards from the top until the slope is this low: a hedge along the contour.
        const ring = Array.from({ length: turns }, (_, i) => {
          const a = (i / (turns - 1)) * Math.PI * 1.9 + k * 1.3;
          let d = 0;
          while (d < 9 && hill(Math.sin(a) * d - 0.4, Math.cos(a) * d) > y) d += 0.1;
          return [Math.sin(a) * d - 0.4, y + 0.02, Math.cos(a) * d] as const;
        });
        b.tube(ring, [0.2, ...Array.from({ length: turns - 2 }, (_, i) => (i % 2 ? 0.46 : 0.38)), 0.2], k % 2 ? '#8fd08f' : '#7ec592', {}, 5, 1, '#4f9f80');
      });
    },
    solid: [{ x: -0.6, r: 5.6 }, { x: 3.4, z: 1.2, r: 3.3 }],
  } satisfies Model,
};
