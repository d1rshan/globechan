import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const WOOD = '#f7dfb9';
const INK = '#3a3444';

/** A turned wooden doll: a round head on a plain body, `h` tall to its neck, with painted flowers. */
function doll(b: Builder, x: number, z: number, h: number, r: number, paint: string, band: string, turn: number): void {
  b.group({ at: [x, 0.16, z], rot: [0, turn, 0] }, () => {
    b.lathe([[r, 0], [r * 0.95, h * 0.86], [r * 0.6, h]], WOOD, {}, 9);
    b.lathe([[r * 1.04, 0], [r * 1.005, h * 0.16]], band, {}, 9).lathe([[r * 1.0, h * 0.72], [r * 0.99, h * 0.86]], paint, {}, 9);
    // A chrysanthemum on its front, between two leaves.
    b.relief(Array.from({ length: 10 }, (_, i) => [Math.sin(i * 0.6283) * r * (i % 2 ? 0.5 : 0.36), h * 0.48 + Math.cos(i * 0.6283) * r * (i % 2 ? 0.5 : 0.36)] as const), 0, paint, { at: [0, 0, r * 1.0] });
    b.relief(Array.from({ length: 4 }, (_, i) => [Math.sin(i * 1.5708) * r * 0.15, h * 0.48 + Math.cos(i * 1.5708) * r * 0.15] as const), 0, C.butter, { at: [0, 0, r * 1.02] });
    const R = r * 1.2;
    b.group({ at: [0, h + R * 0.72, 0] }, () => {
      b.ball(R, WOOD, { scale: [1.06, 0.92, 1] }, 8);
      // Bobbed hair with a fringe, and a painted ribbon.
      b.cap(R * 1.13, (t) => 0.36 + 0.42 * Math.cos(t), INK, { scale: [1.06, 0.94, 1] }, { sides: 8, rows: 2 });
      b.box(R * 0.6, R * 0.16, R * 0.4, paint, { at: [0, R * 0.98, 0] }, 0);
      const flat = (w: number, up: number, color: string, x: number, y: number, z: number, turn: number) => b.relief([[-w, 0], [-w * 0.5, up], [w * 0.5, up], [w, 0], [0, up * 0.3]], 0, color, { at: [x * R, y * R, z * R], rot: [0, turn, 0], scale: R });
      for (const s of [-1, 1]) {
        flat(0.15, 0.09, INK, s * 0.38, 0.0, 0.97, s * 0.4);
        flat(0.1, 0.08, '#f3a9a0', s * 0.62, -0.26, 0.83, s * 0.65);
      }
      flat(0.09, -0.08, '#e0604f', 0, -0.3, 0.985, 0);
    });
  });
}

export default {
  // Three wooden dolls from the hot-spring towns of the north, big ones, on a plank by the road.
  draw: (b) => {
    b.box(2.5, 0.16, 1.1, C.wood, {}, 0);
    doll(b, -0.72, 0.02, 1.02, 0.33, '#e8604c', '#e8604c', 0.12);
    doll(b, 0.12, -0.12, 1.42, 0.38, '#e8604c', '#7f93d2', 0);
    doll(b, 0.86, 0.12, 0.74, 0.28, '#f0907f', '#74b98a', -0.15);
  },
  solid: { w: 2.5, d: 1.1 },
} satisfies Model;
