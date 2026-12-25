import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { archBand, archLine } from '../../../kit/parts/arches';
import { bud, chhatri } from '../../../kit/parts/domes';
import { pennant } from '../../../kit/parts/flags';

const PINK = '#f6b59b';
const PINK_LIGHT = '#fbcab5';
const PINK_DEEP = '#e59a80';
const LIME = '#fff6ea';
const SCREEN = '#8fc9bf';
const SCREEN_DEEP = '#6caba3';
/** The back is painted yellow, as the real one is. */
const YELLOW = '#ffefc6';

const BAY = 1.56;
const FLOOR = 1.82;
const GROUND = 2.05;
/** Bays per floor, narrowing to the top: with a dome wherever nothing stands on them, a round crown. */
const FLOORS = [7, 7, 5, 5, 3];

/** A pointed window with a white frame and a screen to look out of unseen. */
function screened(b: Builder, w: number, h: number, pose: Parameters<Builder['group']>[0], bars = true): void {
  b.group(pose, () => {
    b.relief(archLine(w, h, 2), 0.06, LIME);
    b.relief(archLine(w - 0.15, h - 0.11, 2), 0, SCREEN, { at: [0, 0.03, 0.066] }, SCREEN_DEEP);
    if (!bars) return;
    b.relief([[-0.025, 0], [0.025, 0], [0.025, h * 0.85], [-0.025, h * 0.85]], 0, LIME, { at: [0, 0, 0.074] });
    b.relief([[-w * 0.38, h * 0.4], [w * 0.38, h * 0.4], [w * 0.38, h * 0.4 + 0.05], [-w * 0.38, h * 0.4 + 0.05]], 0, LIME, { at: [0, 0, 0.074] });
  });
}

/** One little bay to sit in and look out: three sides of windows, a foot that curls in and a domed top. */
function bay(b: Builder, x: number, y: number, z: number): void {
  b.group({ at: [x, y, z] }, () => {
    b.lathe([[0.18, 0.02], [0.68, 0.36]], PINK_DEEP, { rot: [0, Math.PI / 8, 0] }, 8);
    const plan = (k: number) => [[-0.68 * k, -0.1], [-0.68 * k, 0.24 * k], [-0.36 * k, 0.6 * k], [0.36 * k, 0.6 * k], [0.68 * k, 0.24 * k], [0.68 * k, -0.1]] as const;
    b.prism(plan(1.06), 0.1, LIME, { at: [0, 0.32, 0] });
    b.prism(plan(1), 1.02, PINK_LIGHT, { at: [0, 0.4, 0] });
    b.prism(plan(1.16), 0.09, LIME, { at: [0, 1.39, 0] });
    screened(b, 0.62, 0.88, { at: [0, 0.47, 0.6] });
    for (const s of [-1, 1]) screened(b, 0.4, 0.82, { at: [s * 0.52, 0.47, 0.42], rot: [0, s * 0.84, 0] }, false);
    b.lathe([[0.72, 0], [0.62, 0.2], [0.3, 0.38], [0, 0.44]], PINK, { at: [0, 1.46, 0] }, 8, PINK_DEEP);
    b.cone(0.08, 0.24, C.gold, { at: [0, 1.82, 0.12] }, 4);
  });
}

export default {
  draw: (b) => {
    b.box(13.9, 0.3, 4.6, PINK_DEEP, {}, 0.1).box(13.5, 0.16, 4.2, LIME, { at: [0, 0.24, 0] }, 0);
    const wide = (bays: number) => bays * BAY + 0.24;

    // The ground floor: arches along the street, a door in the middle, and shops' awnings.
    b.box(wide(7), GROUND, 3.4, PINK, { at: [0, 0.35, -0.25] }, 0);
    b.box(wide(7) + 0.3, 0.16, 3.7, LIME, { at: [0, 0.35 + GROUND - 0.1, -0.25] }, 0);
    for (let i = -3; i <= 3; i++) {
      if (i) screened(b, 0.86, 1.4, { at: [i * BAY, 0.42, 1.45] });
      for (const s of i === 3 ? [-1, 1] : [-1]) b.box(0.12, GROUND, 0.1, LIME, { at: [(i + s / 2) * BAY, 0.35, 1.45] }, 0);
    }
    archBand(b, 1.35, 1.8, 0.16, 0.18, LIME, { at: [0, 0.4, 1.45] }, 4);
    b.relief(archLine(1.1, 1.62, 4), 0.06, C.wood, { at: [0, 0.4, 1.45] }, C.woodDeep);
    b.box(0.05, 1.5, 0.05, C.woodDeep, { at: [0, 0.4, 1.5] }, 0);
    for (const x of [-0.13, 0.13]) b.ball(0.06, C.gold, { at: [x, 1.1, 1.54] }, 5);
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++) b.box(0.44, 0.08, 0.9, i % 2 ? LIME : s > 0 ? C.teal : C.tangerine, { at: [s * BAY * 2.5 + (i - 2.5) * 0.44, 1.98, 1.85], rot: [0.42, 0, 0] }, 0);

    FLOORS.forEach((bays, f) => {
      const y = 0.35 + GROUND + f * FLOOR;
      // Each floor stands back a little, more so behind, where it leaves a terrace.
      const [front, back] = [1.15 - f * 0.07, -1.95 + f * 0.42];
      const mid = (front + back) / 2;
      b.box(wide(bays), FLOOR, front - back, PINK, { at: [0, y, mid] }, 0);
      b.box(wide(bays) - 0.16, FLOOR - 0.1, 0.1, YELLOW, { at: [0, y, back] }, 0);
      b.box(wide(bays) + 0.24, 0.13, front - back + 0.24, LIME, { at: [0, y + FLOOR - 0.1, mid] }, 0);
      const above = FLOORS[f + 1] ?? 0;
      for (let i = 0; i < bays; i++) {
        const k = i - (bays - 1) / 2;
        const x = k * BAY;
        bay(b, x, y, front);
        // Where nothing stands on it: a dome of its own, so the crown is a curve.
        if (Math.abs(k) > (above - 1) / 2) {
          const size = above || k ? 1 : 1.3;
          b.group({ at: [x, y + FLOOR, front - 0.75], scale: size }, () => {
            b.lathe([[0.62, 0], [0.7, 0.3], [0.62, 0.62], [0.36, 0.9], [0.1, 1.06], [0, 1.1]], PINK_LIGHT, {}, 9, PINK_DEEP);
            bud(b, 0.12, C.gold, { at: [0, 1.04, 0] });
          });
        }
        // Behind: doors onto the terraces.
        screened(b, 0.8, 1.35, { at: [x, y + 0.06, back - 0.05], rot: [0, Math.PI, 0] }, k === 0);
      }
      // The terrace's low wall, on the floor below.
      if (!f) return;
      b.box(wide(bays), 0.34, 0.08, LIME, { at: [0, y, back - 0.36] }, 0);
      // Greenery hanging over it.
      for (const x of f % 2 ? [-1.9, 2.4] : [0.9]) b.blob(0.3, C.leaf, { at: [x, y + 0.36, back - 0.34], scale: [1.5, 0.8, 0.8] }, { foot: C.leafDeep, seed: x, lump: 0.12 });
    });
    // The back's ground floor: an arcade.
    b.box(wide(7) - 0.1, GROUND - 0.1, 0.1, YELLOW, { at: [0, 0.35, -1.97] }, 0);
    for (let i = -3; i <= 3; i++) {
      archBand(b, 1.2, 1.7, 0.12, 0.12, LIME, { at: [i * BAY, 0.4, -2.02], rot: [0, Math.PI, 0] }, 3);
      b.relief(archLine(1, 1.55, 3), 0.04, i ? '#e9b98a' : C.wood, { at: [i * BAY, 0.4, -2.02], rot: [0, Math.PI, 0] }, i ? PINK_DEEP : C.woodDeep);
    }

    // A tower at each end, with a pavilion on top.
    for (const s of [-1, 1]) {
      b.group({ at: [s * 6.15, 0.35, -0.35] }, () => {
        b.box(1.4, 6.4, 1.9, PINK, {}, 0);
        for (const y of [2, 4.1, 6.3]) b.box(1.58, 0.13, 2.08, LIME, { at: [0, y, 0] }, 0);
        for (const y of [0.35, 2.45, 4.6]) {
          screened(b, 0.7, 1.2, { at: [0, y, 0.95] });
          screened(b, 0.7, 1.2, { at: [0, y, -0.95], rot: [0, Math.PI, 0] }, false);
          screened(b, 0.7, 1.2, { at: [s * 0.7, y, 0], rot: [0, (s * Math.PI) / 2, 0] }, false);
        }
        chhatri(b, 0.72, { dome: PINK_LIGHT, shade: PINK_DEEP, post: LIME, trim: LIME, posts: 6, sides: 10 }, { at: [0, 6.42, 0] });
        pennant(b, 1.3, s > 0 ? C.butter : C.teal, [0, 8.75, 0], 0.85);
      });
    }
    pennant(b, 1.7, C.tangerine, [0, 0.35 + GROUND + 5 * FLOOR + 1.5, 0.1], 1.1);
  },
  solid: { w: 13.9, d: 4.6 },
} satisfies Model;
