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
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 5 - i; j++) {
          b.box(0.073, 0.064, 0.014, C.ink, { at: [0.17 - i * 0.17, 0.26 - j * 0.13, 0.022], rot: [0, 0, 0.32 * Math.sin(i + j)] }, 0);
        }
      }
      b.box(0.098, 0.098, 0.014, '#d76151', { at: [-0.17, -0.23, 0.022] }, 0);
    });
  },
});
