import type { Model } from '../../../kit/builder';

const STONE = '#ddd7cd';
const LOW = '#bdb5b0';
const LIGHT = '#ebe6dc';

/** A garden lantern (toro): six-sided, with a soft light inside and moss on its cap. */
export default {
  // Turned so that a flat side is in front.
  draw: (b) =>
    void b.group({ rot: [0, Math.PI / 6, 0] }, () => {
      b.lathe([[0.5, 0], [0.5, 0.14], [0.36, 0.26], [0.2, 0.34], [0.17, 0.7], [0.2, 1.06], [0.42, 1.26], [0.42, 1.36], [0, 1.36]], STONE, {}, 6, LOW);
      // The light box, lit on its four open sides.
      b.cyl(0.29, 0.27, 0.42, STONE, { at: [0, 1.35, 0] }, 6);
      for (const turn of [-1, 1, 3, 5]) b.group({ rot: [0, (turn * Math.PI) / 6, 0] }, () => b.sheet([[-0.09, 1.43, 0.25], [0.09, 1.43, 0.25], [0.09, 1.7, 0.262], [-0.09, 1.7, 0.262]], '#ffe7a0', [0, 0, 1]));
      // A wide cap with curled corners, and a jewel on top.
      b.lathe([[0.26, 1.78], [0.62, 1.8], [0.66, 1.92], [0.4, 2.02], [0.16, 2.2], [0, 2.22]], LIGHT, {}, 6, LOW);
      b.ring(6, 0.6, () => b.ball(0.1, LIGHT, { at: [0, 1.93, 0], scale: [1, 0.9, 1] }, 4));
      b.lathe([[0.1, 2.18], [0.16, 2.3], [0.1, 2.42], [0, 2.52]], STONE, {}, 6);
      b.blob(0.2, '#a9d99f', { at: [0.27, 2.02, 0.16], scale: [1.2, 0.4, 1], rot: [0.3, 0, -0.35] }, { detail: 0, foot: '#83c593' });
      b.blob(0.2, '#a9d99f', { at: [-0.4, 0.1, 0.25], scale: [1.2, 0.6, 1] }, { detail: 0, foot: '#83c593' });
    }),
  solid: { r: 0.5 },
} satisfies Model;
