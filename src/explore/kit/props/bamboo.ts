import type { Model } from '../builder';

export default {
  // A clump of thick, jointed stems that lean out, with leaves in sprays towards the top.
  draw: (b) => {
    ([[0, 0, 5.4, 0.1, 0.05], [0.42, 0.22, 4.7, 0.62, 0.3], [-0.4, 0.25, 4.9, -0.55, 0.35], [0.12, -0.42, 4.3, 0.25, -0.65], [-0.45, -0.25, 3.7, -0.7, -0.4]] as const).forEach(([x, z, tall, dx, dz], i) => {
      const at = (k: number) => [x + dx * k ** 2, tall * k, z + dz * k ** 2] as const;
      const ks = [0, 0.22, 0.24, 0.46, 0.48, 0.72, 0.74, 1];
      // Swollen at every joint.
      b.tube(ks.map(at), ks.map((k, j) => (j === 7 ? 0.03 : (j % 2 || !j ? 0.13 : 0.165) * (1 - k * 0.35))), i % 2 ? '#a6dca4' : '#c0e9ae', {}, 3, 1, '#7cc69a');
      for (const k of [0.64, 0.84, 1]) {
        const p = at(k);
        for (const s of [0, 1, 2]) b.leaf(1.2 - k * 0.2, 0.36, s % 2 ? '#9edda6' : '#bfeab2', { at: p }, { turn: k * 9 + i * 1.3 + s * 2.1, lift: 0.6, steps: 1, droop: 0.95, wide: 0.45, foot: '#6fc09a' });
      }
    });
    b.sway(0.005);
  },
  solid: { r: 0.75 },
} satisfies Model;
