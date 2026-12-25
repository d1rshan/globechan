/** What food and drink stands share: steam, bowls, steel tumblers. */
import type { Builder, Pose } from '../builder';
import { C } from '../palette';

/** Soft puffs of steam curling up, about `h` high. */
export function steam(b: Builder, h: number, pose: Pose = {}): void {
  b.group(pose, () => {
    const puffs = [[0, 0, 0.23], [0.13, 0.24, 0.2], [-0.04, 0.42, 0.18], [-0.16, 0.62, 0.14], [-0.06, 0.8, 0.105], [0.04, 0.93, 0.06]] as const;
    puffs.forEach(([x, y, r], i) => b.blob(r * h, i < 2 ? '#f6f3f1' : C.white, { at: [x * h, y * h, 0], scale: [1.1, 0.95, 0.9] }, { seed: i, lump: 0.05, foot: '#e6e6ef' }));
  });
}

/** A round bowl, r wide at its rim, full of `fill`. */
export function bowl(b: Builder, r: number, color: string, fill: string, pose: Pose = {}): void {
  b.group(pose, () => {
    b.lathe([[0, 0], [r * 0.55, 0], [r * 0.85, r * 0.3], [r, r * 0.72], [r * 1.04, r * 0.78], [r * 0.9, r * 0.76], [r * 0.86, r * 0.6]], color, {}, 14);
    b.ball(r * 0.9, fill, { at: [0, r * 0.62, 0], scale: [1, 0.16, 1] }, 9);
  });
}

/** A steel tumbler standing in its little dish, with a frothy drink. */
export function tumbler(b: Builder, h: number, froth: string, pose: Pose = {}): void {
  b.group(pose, () => {
    b.lathe([[0, 0], [h * 0.42, 0], [h * 0.47, h * 0.22], [h * 0.53, h * 0.24], [h * 0.42, h * 0.2], [0, h * 0.1]], C.rock, {}, 11);
    b.lathe([[0, 0.05], [h * 0.25, 0.05], [h * 0.3, h * 0.94], [h * 0.37, h], [h * 0.28, h * 0.96]], '#dcdfea', {}, 11);
    b.ball(h * 0.29, froth, { at: [0, h * 0.95, 0], scale: [1, 0.3, 1] }, 8);
  });
}
