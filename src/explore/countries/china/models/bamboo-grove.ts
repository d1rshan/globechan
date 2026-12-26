import type { Model } from '../../../kit/builder';

export default {
  draw: (b) => {
    const stalks = [[-0.55, -0.30, 4.1, -0.38], [-0.07, 0.22, 4.8, 0.28], [0.52, 0.05, 3.75, 0.4]];
    stalks.forEach(([x, z, height, lean], i) => {
      b.group({ at: [x, 0, z], rot: [i === 1 ? -0.08 : 0.09, 0, lean * -0.23] }, () => {
        const color = i === 1 ? '#82bc62' : '#619c64';
        b.cyl(0.062, 0.107, height, color, {}, 6);
        for (let j = 1; j < 5; j++) b.cyl(0.111 - j * 0.01, 0.115 - j * 0.01, 0.055, '#a6ca7a', { at: [0, height * j / 5, 0] }, 6);
        for (const [level, direction] of [[0.59, -1], [0.76, 1], [0.88, -1]]) {
          const y = height * level;
          b.tube([[0, y, 0], [direction * 0.37, y + 0.14, 0.12], [direction * 0.66, y + 0.32, 0.16]], [0.028, 0.023, 0.012], color, {}, 5, 1);
          for (let j = 0; j < 4; j++) {
            b.leaf(0.46 - j * 0.06, 0.12, j % 2 ? '#a9d47b' : '#70ae69', {
              at: [direction * (0.24 + j * 0.14), y + 0.07 + j * 0.071, 0.08 + j * 0.025],
            }, { turn: (j % 2 ? 1 : -0.4) + direction * 1.1, lift: 0.16, droop: 0.13, steps: 1 });
          }
        }
      });
    });
  },
  solid: { r: 0.67 },
} satisfies Model;
