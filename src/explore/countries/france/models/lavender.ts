import type { Model } from '../../../kit/builder';

const VIOLETS = ['#c3aef6', '#b09aec', '#d3c2fa', '#baa4f1'];
const DEEP = ['#a08ad8', '#8d78cb', '#ac96e0', '#9680d2'];

export default {
  // Four plants to a row: a low cushion each, and a loose fan of thick flower spikes.
  draw: (b) => {
    for (let i = 0; i < 4; i++) {
      b.group({ at: [(i - 1.5) * 1.24, 0, 0.07 * Math.sin(i * 2.4)], rot: [0, i * 1.9, 0], scale: [1, 1.09, 0.95, 1.05][i] }, () => {
        b.mound(0.6, (x, z) => 0.5 * (1 - Math.hypot(x, z) / 0.6), '#c2d8b8', {}, { rings: 1, around: 8, foot: '#8db09a' });
        for (let k = 0; k < 8; k++) {
          // Two stand in the middle, the others lean out around them, by turns more and less.
          const inner = k > 5;
          const turn = inner ? k * 3.1 : (k / 6) * Math.PI * 2;
          const lean = inner ? 0.14 : k % 2 ? 0.58 : 0.36;
          const long = (inner ? 0.9 : 0.74) + 0.1 * Math.sin(k * 3.1 + i * 2);
          const from = inner ? 0.06 : 0.17;
          // Thickest above the middle, like the real heads, and bowing out a little towards the tip.
          const at = (t: number, bow: number): [number, number, number] => {
            const [out, up] = [from + Math.sin(lean + bow) * long * t, 0.2 + Math.cos(lean + bow) * long * t];
            return [Math.sin(turn) * out, up, Math.cos(turn) * out];
          };
          b.tube([at(0, 0), at(0.6, 0), at(1, 0.06)], [0.05, 0.135, 0], VIOLETS[(k + i) % 4], {}, 4, 1, DEEP[(k + i) % 4]);
        }
      });
    }
    b.sway(0.03);
  },
} satisfies Model;
