/** Strings of little flags, and a flag on a pole. */
import type { Builder } from '../builder';
import { C } from '../palette';

type V3 = readonly [number, number, number];

/** A string between two points that hangs down by `sag`, with `n` pennants in turn of these colours. */
export function bunting(b: Builder, from: V3, to: V3, n: number, sag: number, colors: readonly string[], size = 0.4): void {
  const on = (t: number): [number, number, number] => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t),
    from[2] + (to[2] - from[2]) * t,
  ];
  const turn = Math.atan2(-(to[2] - from[2]), to[0] - from[0]);
  b.tube([0, 0.25, 0.5, 0.75, 1].map(on), [0.025], C.white, {}, 3);
  for (let i = 0; i < n; i++)
    b.group({ at: on((i + 0.5) / n), rot: [0, turn, 0] }, () =>
      b.prism([[-size / 2, 0], [size / 2, 0], [0, size * 1.15]], 0.04, colors[i % colors.length], { rot: [Math.PI / 2, 0, 0] })
    );
}

/** A waving pennant on a pole with a gold tip, `h` tall; it flies towards +x. */
export function pennant(b: Builder, h: number, color: string, at: V3, size = 1, pole: string = C.woodDeep): void {
  b.group({ at }, () => {
    b.cyl(0.035 * size, 0.05 * size, h, pole, {}, 5).ball(0.08 * size, C.gold, { at: [0, h, 0] }, 6);
    // A flattened spindle: thick enough to be seen edge-on.
    const tail: V3[] = [[0, -0.3, 0], [0.4, -0.25, 0.4], [0.8, -0.36, -0.2], [1.25, -0.28, 0.2]];
    b.tube(tail, [0.28, 0.21, 0.13, 0], color, { at: [0.02, h, 0], scale: [size, size, size * 0.22] }, 4, 2);
  });
}
