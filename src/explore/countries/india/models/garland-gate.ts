import type { Model } from '../../../kit/builder';
import { pot } from '../../../kit/parts/building';

const MARIGOLD = ['#ffa24a', '#ffc861', '#ff8f5e'];

export default {
  // Marigolds strung over the road, as for a wedding or a festival. The road runs along z.
  // Tall enough that the camera behind you goes under it too.
  draw: (b) => {
    const flower = (i: number, x: number, y: number, z: number, r = 0.16) => b.ball(r, MARIGOLD[i % 3], { at: [x, y, z], scale: [1, 0.9, 1] }, 5);
    for (const s of [-1, 1]) {
      b.group({ at: [s * 3.3, 0, 0] }, () => {
        b.lathe([[0.62, 0], [0.62, 0.26], [0.46, 0.34], [0.36, 0.5], [0.28, 0.7]], '#fffaf0', {}, 12);
        b.lathe([[0.28, 0.6], [0.23, 2.8], [0.25, 4.75], [0.42, 5], [0.42, 5.2], [0, 5.2]], '#fff0d8', {}, 12);
        for (const y of [1.0, 4.55]) b.cyl(0.3, 0.3, 0.14, '#e8705a', { at: [0, y, 0] }, 12);
        // A garland wound round the pillar.
        for (let i = 0; i < 24; i++) flower(i, Math.sin(i * 0.6) * 0.31, 1.25 + i * 0.138, Math.cos(i * 0.6) * 0.31);
        b.group({ at: [0, 5.2, 0] }, () => pot(b, 0.32, '#ffc861'));
        b.group({ at: [s * 0.8, 0, 0.35] }, () => pot(b, 0.36, '#ffa24a'));
      });
    }
    // A painted beam, bowed like a bow, with a sun at its middle.
    const beam = (x: number) => 5.72 - (x / 3.3) ** 2 * 0.72;
    const line = [-3.3, -1.65, 0, 1.65, 3.3];
    b.tube(line.map((x) => [x, beam(x), 0] as const), [0.2, 0.2], '#fff0d8', {}, 8, 3);
    for (const z of [-0.17, 0.17]) b.tube(line.map((x) => [x, beam(x), z] as const), [0.07, 0.07], '#e8705a', {}, 4, 3);
    b.group({ at: [0, 5.95, 0] }, () => {
      b.cyl(0.5, 0.5, 0.2, '#ffd66e', { at: [0, 0, -0.1], rot: [Math.PI / 2, 0, 0] }, 16).cyl(0.32, 0.32, 0.28, '#e8705a', { at: [0, 0, -0.14], rot: [Math.PI / 2, 0, 0] }, 14);
      for (let i = 0; i < 9; i++) b.group({ rot: [0, 0, (i - 4) * 0.42] }, () => b.ball(0.13, MARIGOLD[i % 3], { at: [0, 0.56, 0] }, 6));
    });
    // Swags on both sides, between mango leaves.
    for (let k = 0; k < 4; k++) {
      const x0 = -3 + k * 1.5;
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        flower(k + (i % 2), x0 + t * 1.5, beam(x0 + t * 1.5) - 0.2 - Math.sin(t * Math.PI) * 0.56, 0.02);
      }
    }
    for (let k = 0; k < 5; k++) {
      const x = -3 + k * 1.5;
      for (let i = 0; i < 3; i++) flower(k + i, x, beam(x) - 0.42 - i * 0.24, 0.02, 0.15);
      for (const t of [-0.3, 0.3]) for (const z of [-0.12, 0.16]) b.leaf(0.5, 0.2, '#7cc48f', { at: [x + t * 0.5, beam(x) - 0.12, z], rot: [0, 0, t] }, { lift: -1.45, steps: 1, droop: 0.1 });
    }
  },
  solid: [{ x: -3.4, z: 0.1, r: 0.8 }, { x: 3.4, z: 0.1, r: 0.8 }],
} satisfies Model;
