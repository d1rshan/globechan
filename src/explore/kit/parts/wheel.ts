import type { Builder } from '../builder';
import { C } from '../palette';

/** A chunky wheel for a ride's moving parts: it turns around its middle. */
export function wheel(r: number, width: number, hub: string, tyre: string = C.ink) {
  const [w, half] = [r * 0.64, width / 2];
  return (b: Builder) =>
    // Turned lying down, then stood up. The tyre is fat and round, the hub a dish with a knob.
    void b.group({ rot: [0, 0, -Math.PI / 2] }, () => {
      b.lathe([[w, -half * 0.85], [r * 0.88, -half], [r, -half * 0.45], [r, half * 0.45], [r * 0.88, half], [w, half * 0.85]], tyre, {}, 16);
      for (const s of [-1, 1]) {
        b.group({ rot: [s < 0 ? Math.PI : 0, 0, 0] }, () => {
          b.lathe([[w * 1.04, half * 0.6], [w * 1.02, half * 0.98], [w * 0.7, half * 0.8], [0, half * 0.8]], hub, {}, 12);
          b.ball(w * 0.3, C.butter, { at: [0, half * 0.82, 0], scale: [1, 0.6, 1] }, 6);
          // Seen turning: a ring of bolts.
          b.ring(5, w * 0.62, () => b.box(w * 0.2, half * 0.2, w * 0.2, '#e3d3b1', { at: [0, half * 0.76, 0], rot: [0, 0.8, 0] }, 0));
        });
      }
    });
}
