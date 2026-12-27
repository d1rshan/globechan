import { C } from '../../../kit/palette';
import { statue } from '../../../kit/parts/statue';

/** The poet with brush and half-unrolled paper, in the white robe of his portraits. */
export default statue({
  skin: '#f1be97',
  hair: { style: 'short', color: '#453949' },
  beard: 'long',
  dress: { kind: 'robe', color: C.marble, under: '#75abb7' },
  hands: { left: [0.63, 1.05, 0.61], right: [-0.74, 1.04, 0.55] },
  holds(b) {
    // Silken ribbon and the pin through his topknot.
    b.ball(0.26, '#453949', { at: [0, 2.95, -0.26], scale: [1.07, 1.18, 1] }, 12);
    b.cyl(0.283, 0.29, 0.1, C.tealDeep, { at: [0, 2.91, -0.26] }, 14);
    b.tube([[-0.47, 3.13, -0.26], [0.41, 3.01, -0.26]], [0.048, 0.028], C.gold);
    b.ball(0.087, C.teal, { at: [-0.46, 3.13, -0.26] }, 8);
    b.tube([[0, 2.99, -0.46], [-0.06, 2.72, -0.59], [0.04, 2.24, -0.74], [0.27, 1.9, -0.77], [0.49, 1.72, -0.59]],
      [0.064, 0.078, 0.065, 0.086, 0.024], C.tealDeep, {}, 6);
    // Brush, loaded with ink.
    b.group({ at: [-0.8, 1.06, 0.66], rot: [0.18, 0, 0.41] }, () => {
      b.cyl(0.049, 0.045, 0.96, C.woodDeep, { at: [0, -0.24, 0] }, 8);
      b.cyl(0.063, 0.069, 0.12, C.gold, { at: [0, -0.32, 0] }, 8);
      b.lathe([[0, -0.59], [0.087, -0.43], [0.061, -0.31], [0, -0.31]], C.ink, {}, 10);
    });
    b.group({ at: [0.44, 0.93, 0.8], rot: [0.17, -0.16, -0.12] }, () => {
      b.box(0.62, 0.89, 0.045, '#ffedc3', { at: [0, -0.45, 0] }, 0);
      for (const s of [-1, 1]) {
        b.cyl(0.068, 0.068, 0.7, C.sand, { at: [0.35, s * 0.45, 0], rot: [0, 0, Math.PI / 2] }, 10);
      }
      // Moonlight and mountain silhouettes, a miniature brush painting on silk.
      b.ball(0.125, '#edba5d', { at: [-0.105, 0.205, 0.024], scale: [1, 1, 0.04] }, 10);
      b.relief([[-0.28, -0.24], [-0.28, -0.06], [-0.21, 0.05], [-0.16, 0.02], [-0.08, 0.1], [0.025, -0.01], [0.12, 0.08], [0.28, -0.09], [0.28, -0.24]],
        0, '#73979a', { at: [0, 0, 0.031] }, '#d5dfcd');
      b.relief([[-0.28, -0.21], [-0.16, -0.09], [-0.05, -0.17], [0.11, 0.035], [0.18, -0.055], [0.225, -0.028], [0.28, -0.09], [0.28, -0.22], [0.18, -0.2], [0.04, -0.26]],
        0, C.ink, { at: [0, 0, 0.038] }, '#698180');
      for (const y of [-0.275, -0.317, -0.342]) {
        b.box(0.16, 0.009, 0.008, '#73979a', { at: [Math.sin(108 * y) * 0.07 - 0.064, y, 0.024] }, 0);
      }
      b.box(0.083, 0.086, 0.014, '#d76151', { at: [0.198, -0.334, 0.022] }, 0);
    });
  },
});
