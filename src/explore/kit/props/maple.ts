import type { Model } from '../builder';

export default {
  // A Japanese maple in autumn: flat layers of leaves, like clouds, on a low, many-armed trunk.
  draw: (b) => {
    const [bark, foot] = ['#a3806f', '#7f6058'];
    b.tube([[0, -0.05, 0], [0.1, 0.5, 0], [-0.12, 1.1, 0.05], [-0.7, 1.75, 0.1]], [0.3, 0.2, 0.15, 0.07], bark, {}, 4, 1, foot);
    b.tube([[0.05, 0.6, 0], [0.5, 1.2, -0.05], [0.85, 2, 0]], [0.16, 0.12, 0.06], bark, {}, 3, 1);
    ([
      [-1, 1.85, 0.15, 0.86, '#ffa56c', '#e96a50'],
      [1.05, 2.1, 0.05, 0.82, '#ff9d72', '#e2614f'],
      [0.05, 2.05, 0.72, 0.74, '#ffbd74', '#f07c56'],
      [0.05, 2.25, -0.65, 0.78, '#ff9d72', '#e2614f'],
      [-0.05, 2.78, 0.02, 0.95, '#ff9f72', '#e8644f'],
    ] as const).forEach(([x, y, z, r, top, low], i) => b.blob(r, top, { at: [x, y, z], rot: [0, i * 1.7, 0], scale: [1.15, 0.64, 1.05] }, { foot: low, seed: i + 3, lump: 0.075 }));
    b.leaf(0.24, 0.2, '#ff9d72', { at: [0.8, 0.04, 0.7] }, { steps: 1, turn: 1, droop: 0 }).leaf(0.24, 0.2, '#ffc57e', { at: [-0.6, 0.04, 0.95] }, { steps: 1, turn: 3, droop: 0 });
    b.sway(0.006);
  },
  solid: { r: 0.45 },
} satisfies Model;
