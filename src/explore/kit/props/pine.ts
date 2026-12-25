import type { Model } from '../builder';

const pine = (snowy: boolean): Model => ({
  draw: (b) => {
    b.tube([[0, -0.05, 0], [0, 0.5, 0], [0, 1.1, 0]], [0.28, 0.18, 0.16], '#a8806a', {}, 5, 1, '#86634f');
    // Soft skirts, one over the other, each tilted a little its own way. [height, radius, how tall]
    ([[0.55, 1.28, 1.35], [1.45, 1.02, 1.25], [2.3, 0.74, 1.3]] as const).forEach(([y, r, h], i) => {
      b.group({ at: [0, y, 0], rot: [0.05 * (i - 1), i * 0.9, 0.05 * (1 - i)] }, () => {
        b.lathe([[0, 0.16], [r * 0.8, -0.02], [r, 0.1], [r * 0.9, 0.3], [r * 0.45, h * 0.62], [r * 0.14, h * 0.96], [0, h]], ['#79c296', '#86cc9c', '#98d6a4'][i], {}, 8);
        // The snow lies just outside the same slope, further down on one side.
        if (snowy) b.lathe([[r * 0.8, 0.44], [r * 0.79, 0.52], [r * 0.5, h * 0.66], [r * 0.2, h * 1.0], [0, h * 1.06]], '#ffffff', { at: [0.03, 0, 0.02], rot: [0.09, 0, 0.05] }, 8);
      });
    });
    b.sway(0.005);
  },
  solid: { r: 0.45 },
});

export default { pine: pine(false), 'pine-snow': pine(true) };
