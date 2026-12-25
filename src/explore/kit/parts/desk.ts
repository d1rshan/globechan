/** Small things people hold, or have about them: books, pens, a little bird. For statues and tables. */
import type { Builder, Pose } from '../builder';
import { C } from '../palette';

/** A closed book lying flat, its spine to -x. */
export function book(b: Builder, w: number, h: number, d: number, cover: string, pose: Pose = {}): void {
  b.group(pose, () => {
    b.box(w * 0.94, h * 0.7, d * 0.92, C.marble, { at: [0.02 * w, h * 0.15, 0] }, 0);
    for (const y of [0, h * 0.82]) b.box(w, h * 0.2, d, cover, { at: [0, y, 0] }, 0);
    b.box(h * 0.35, h * 1.02, d, cover, { at: [-w / 2 + h * 0.05, 0, 0] }, 0);
    b.box(h * 0.38, h * 1.04, d * 0.1, C.gold, { at: [-w / 2 + h * 0.05, -0.005, d * 0.28] }, 0);
  });
}

/** An open book, its pages facing up (+y) and its foot towards +z. */
export function openBook(b: Builder, w: number, d: number, cover: string, pose: Pose = {}): void {
  b.group(pose, () => {
    for (const s of [-1, 1])
      b.group({ rot: [0, 0, s * 0.2] }, () => {
        b.box(w / 2, 0.05, d, cover, { at: [(s * w) / 4, -0.04, 0] }, 0);
        b.box(w / 2 - 0.05, 0.08, d - 0.08, C.marble, { at: [s * (w / 4 - 0.01), 0, 0] }, 0.03);
        for (let i = 0; i < 4; i++) b.box(w * (i === 3 ? 0.2 : 0.32), 0.012, 0.02, C.rock, { at: [s * (w / 4 - 0.01) - (i === 3 ? w * 0.06 : 0), 0.075, d * (-0.27 + i * 0.17)] }, 0);
      });
  });
}

/** A feather pen: its nib at `at`, the feather up. */
export function quill(b: Builder, length: number, color: string, pose: Pose = {}): void {
  b.group(pose, () => {
    b.tube([[0, 0, 0], [0, length * 0.3, 0], [0.02, length * 0.65, 0], [0.09, length, 0]], [0.008, 0.02, 0.018, 0.005], C.marble, {}, 5);
    b.group({ at: [0.04, length * 0.64, 0], rot: [0, 0, -0.14], scale: [1, 1, 0.3] }, () => {
      b.ball(length * 0.3, color, { scale: [0.36, 1.1, 0.5] }, 8);
      b.ball(length * 0.2, C.white, { at: [0.03, -length * 0.06, 0], scale: [0.36, 1.1, 0.8] }, 8);
    });
  });
}

/** A round little songbird, standing on `at` and facing +z. */
export function bird(b: Builder, r: number, color: string, breast: string, pose: Pose = {}): void {
  b.group(pose, () => {
    b.ball(r, color, { at: [0, r * 1.1, 0], scale: [0.95, 0.95, 1.1] }, 9);
    b.ball(r * 0.8, breast, { at: [0, r * 0.92, r * 0.34], scale: [0.95, 0.9, 1] }, 8);
    b.ball(r * 0.68, color, { at: [0, r * 1.95, r * 0.3] }, 9);
    b.cone(r * 0.2, r * 0.45, C.tangerine, { at: [0, r * 1.9, r * 0.88], rot: [Math.PI / 2, 0, 0] }, 7);
    b.tube([[0, r * 1, -r * 0.7], [0, r * 1.35, -r * 1.5], [0, r * 1.75, -r * 2]], [r * 0.35, r * 0.28, r * 0.16], color, { scale: [1, 1, 1] }, 7);
    for (const s of [-1, 1]) {
      b.ball(r * 0.13, C.ink, { at: [s * r * 0.4, r * 2.08, r * 0.8] }, 5);
      b.ball(r * 0.6, color, { at: [s * r * 0.85, r * 1.15, -r * 0.15], rot: [0.4, 0, s * -0.12], scale: [0.4, 0.75, 1.15] }, 6);
      b.cyl(r * 0.07, r * 0.09, r * 0.35, C.tangerine, { at: [s * r * 0.3, 0, r * 0.1] }, 5);
    }
  });
}
