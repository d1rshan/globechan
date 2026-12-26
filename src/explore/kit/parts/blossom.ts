/** Cherry blossom: the tree itself, for the prop and for models with one beside them. */
import type { Builder, Pose } from '../builder';

const BARK = '#a37f78';
const BARK_FOOT = '#7d5f62';
/** [sunny top, shaded underside]: from nearly white to rose, so a tree isn't one flat pink. */
const PINKS = [['#ffe9ef', '#f7b3c8'], ['#ffd9e4', '#f09fba'], ['#fff3f5', '#f9c3d3']] as const;

/** A wide, low cloud of blossom on a leaning, forked trunk. About 3.6 tall. */
export function cherryTree(b: Builder, pose: Pose = {}, petals = 2): void {
  b.group(pose, () => {
    b.tube([[0.1, -0.05, 0], [-0.1, 0.55, 0], [0.12, 1.1, 0.02], [0.75, 2, 0.12]], [0.36, 0.22, 0.18, 0.09], BARK, {}, 4, 1, BARK_FOOT);
    b.tube([[0, 0.8, 0], [-0.5, 1.35, 0.05], [-1, 2.1, 0.1]], [0.17, 0.14, 0.07], BARK, {}, 3, 1);
    ([[0.05, 2.72, 0, 0.98, 0], [1.12, 2.25, 0.25, 0.78, 1], [-1.15, 2.3, 0.1, 0.82, 1], [-0.15, 2.2, 0.82, 0.7, 2], [0.15, 2.3, -0.85, 0.74, 1]] as const).forEach(([x, y, z, r, tone], i) =>
      b.blob(r, PINKS[tone][0], { at: [x, y, z], rot: [0, i * 1.9, 0], scale: [1.1, 0.8, 1.05] }, { foot: PINKS[tone][1], seed: i + 2, lump: 0.075 })
    );
    // Fallen petals.
    for (let i = 0; i < petals; i++) {
      const [a, r] = [i * 2.4, 0.65 + (i % 4) * 0.3];
      b.leaf(0.17, 0.17, PINKS[1][0], { at: [Math.sin(a) * r, 0.04, Math.cos(a) * r] }, { turn: a * 2, steps: 1, droop: 0, wide: 0.55 });
    }
  });
}
