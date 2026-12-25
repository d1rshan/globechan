import type { Builder } from '../builder';
import { C } from '../palette';

/** The counter: goods stand on it from z = -0.45 to 0.75, clear of the awning from about 0.1. */
export const COUNTER = { w: 3.9, y: 1.1 };

/**
 * A street stall, 4 wide: a counter with a scalloped cloth in front, a striped awning over its
 * back half (so the goods show from above) and a string of lights. `goods` go on the counter, from
 * y = 0. `cloth` is the counter's own colour, if not the awning's.
 */
export function stall(b: Builder, awning: string, goods: () => void, cloth: string = awning): void {
  const { w, y } = COUNTER;
  // Planks, in two tones.
  for (let i = 0; i < 9; i++) b.box(w / 9 - 0.03, y - 0.2, 0.1, i % 2 ? C.wood : '#cda683', { at: [(i - 4) * (w / 9 - 0.015), 0.08, 0.68] }, 0);
  b.box(w - 0.14, y - 0.2, 1.12, '#b78f6c', { at: [0, 0.08, 0.12] }, 0.05);
  b.box(w - 0.1, 0.14, 1.2, C.woodDeep, { at: [0, 0, 0.14] }, 0.05);
  b.box(w + 0.12, 0.15, 1.42, C.marble, { at: [0, y - 0.15, 0.15] }, 0.07);
  const drops = 9;
  for (let i = 0; i < drops; i++) {
    const x = (i - (drops - 1) / 2) * (w / drops);
    b.box(w / drops + 0.01, 0.2, 0.06, i % 2 ? C.white : cloth, { at: [x, y - 0.33, 0.77] }, 0);
    b.cyl(w / drops / 2, w / drops / 2, 0.06, i % 2 ? C.white : cloth, { at: [x, y - 0.32, 0.74], rot: [Math.PI / 2, 0, 0] }, 12);
  }
  // Behind it: posts, and a low back wall with a shelf's worth of shade.
  for (const x of [-1, 1]) {
    b.cyl(0.075, 0.085, 2.95, C.woodDeep, { at: [x * 1.8, 0, -0.92] }, 8).cyl(0.07, 0.08, 2.62, C.woodDeep, { at: [x * 1.8, 0, -0.3] }, 8);
    b.box(0.06, 0.75, 0.6, '#cda683', { at: [x * 1.8, 0.1, -0.62] }, 0);
  }
  b.box(3.6, 0.09, 0.09, C.woodDeep, { at: [0, 2.78, -0.92] }, 0);
  const n = 8;
  const width = 4.1 / n;
  b.group({ at: [0, 2.98, -1.08], rot: [0.27, 0, 0] }, () => {
    for (let i = 0; i < n; i++) {
      const color = i % 2 ? C.white : awning;
      const x = (i - (n - 1) / 2) * width;
      b.box(width + 0.005, 0.12, 1.5, color, { at: [x, 0, 0.75] }, 0);
      b.group({ at: [x, 0.07, 1.47], rot: [-0.27, 0, 0] }, () => {
        b.box(width + 0.005, 0.18, 0.07, color, { at: [0, -0.17, 0] }, 0).cyl(width / 2, width / 2, 0.07, color, { at: [0, -0.16, -0.035], rot: [Math.PI / 2, 0, 0] }, 12);
      });
    }
  });
  // Lights, on a string that sags between the posts.
  const sag = (k: number): [number, number, number] => [-1.8 + k * 3.6, 2.28 - Math.sin(k * Math.PI) * 0.16 - Math.abs(Math.sin(k * Math.PI * 2)) * 0.04, -0.12];
  b.tube([0, 0.25, 0.5, 0.75, 1].map(sag), [0.02, 0.02, 0.02, 0.02, 0.02], C.ink, {}, 4, 3);
  for (let i = 0; i < 6; i++) {
    const [x, h, z] = sag((i + 0.5) / 6);
    b.cyl(0.04, 0.05, 0.08, C.ink, { at: [x, h - 0.07, z] }, 6).ball(0.095, '#fff3c4', { at: [x, h - 0.14, z], scale: [1, 1.15, 1] }, 7);
  }
  b.group({ at: [0, y, 0] }, goods);
}

/** A chalkboard on legs, leaning back; `draw` goes on its face, from the board's middle. */
export function board(b: Builder, draw: () => void, at: readonly [number, number, number], turn = 0): void {
  b.group({ at, rot: [0, turn, 0] }, () => {
    b.box(0.72, 1.02, 0.07, C.woodDeep, { at: [0, 0, -0.32], rot: [0.24, 0, 0] }, 0);
    b.group({ rot: [-0.2, 0, 0] }, () => {
      b.box(0.78, 1.1, 0.08, C.wood, {}, 0.04).box(0.64, 0.84, 0.08, '#46566b', { at: [0, 0.18, 0.015] }, 0);
      b.group({ at: [0, 0.6, 0.06] }, draw);
    });
  });
}

/** A round stool. */
export function stool(b: Builder, color: string, at: readonly [number, number, number]): void {
  b.group({ at }, () => {
    b.ring(3, 0.17, () => void b.tube([[0, 0.5, 0], [0, 0, 0.09]], [0.045, 0.045], C.woodDeep, {}, 6, 1));
    b.cyl(0.27, 0.27, 0.08, C.wood, { at: [0, 0.46, 0] }, 12).ball(0.27, color, { at: [0, 0.55, 0], scale: [1, 0.36, 1] }, 14);
  });
}
