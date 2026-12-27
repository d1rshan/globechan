import type { Builder } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { statue } from '../../../kit/parts/statue';
import { line } from '../../../kit/parts/wrap';

const steel = '#c3cada';
const shine = '#e6eaf4';
const dark = '#8f97b0';
const hair = '#4a3830';

const flat: [number, number, number] = [Math.PI / 2, 0, 0];

/** Plate over the figure: breastplate, shoulder pieces, a skirt of lames, knees and cuffs. */
function armour(b: Builder): void {
  b.lathe([[0.5, 0.8], [0.565, 0.86], [0.575, 1.08], [0.55, 1.28], [0.42, 1.47], [0.22, 1.56]], steel, { scale: [1, 1, 0.9] }, 16);
  // The ridge down the breastplate.
  b.tube([[0, 0.86, 0.52], [0, 1.1, 0.53], [0, 1.3, 0.49], [0, 1.46, 0.34]], [0.02, 0.045, 0.035, 0.02], shine, {}, 6);
  for (const [r, y, c] of [[0.6, 0.55, steel], [0.575, 0.66, shine], [0.55, 0.76, steel]] as const)
    b.lathe([[r + 0.03, y], [r, y + 0.04], [r - 0.06, y + 0.15]], c, { scale: [1, 1, 0.88] }, 16);
  b.torus(0.55, 0.05, C.gold, { at: [0, 0.85, 0], rot: flat, scale: [1, 0.9, 1] });
  b.torus(0.24, 0.085, shine, { at: [0, 1.51, 0], rot: flat });
  for (const s of [-1, 1]) {
    b.ball(0.27, shine, { at: [s * 0.47, 1.36, 0], scale: [1, 0.85, 1.05] }, 10).ball(0.235, steel, { at: [s * 0.54, 1.23, 0], scale: [1, 0.75, 1.05] }, 9);
    b.ball(0.045, C.gold, { at: [s * 0.52, 1.42, 0.26] }, 7);
    b.ball(0.15, shine, { at: [s * 0.23, 0.36, 0.16], scale: [1.1, 1, 0.8] }, 8);
    b.box(0.37, 0.2, 0.56, dark, { at: [s * 0.24, 0.005, 0.1], rot: [0, s * 0.18, 0] }, 0.1);
  }
}

/** Bobbed to the jaw with a straight fringe. */
function bob(b: Builder): void {
  const fit = { at: [0, 2.2, 0.01] as const, scale: [0.76, 0.72, 0.7] as const };
  b.cap(1.09, line([[0, 0.48], [0.55, 0.46], [0.95, 0.3], [1.15, -0.35], [1.6, -0.62], [3.2, -0.68]]), hair, fit, { puff: (t, d) => 1 + 0.07 * d * d * Math.min(1, Math.abs(t)) + 0.008 * Math.cos(t * 18), sides: 28, rows: 6 });
}

/** A tall white standard with two tails, thick enough to see from any side. */
function banner(b: Builder): void {
  const x = -0.82;
  b.cyl(0.06, 0.065, 3.55, C.woodDeep, { at: [x, 0, 0.45] }, 8);
  b.ball(0.11, C.gold, { at: [x, 3.6, 0.45] }, 9).cone(0.075, 0.28, C.gold, { at: [x, 3.66, 0.45] }, 8);
  b.cyl(0.045, 0.045, 1.05, C.gold, { at: [x, 3.45, 0.45], rot: [0, 0, Math.PI / 2] }, 8);
  const cloth: [number, number][] = [[0, 3.45], [-0.98, 3.45], [-1.06, 2.7], [-1.02, 1.75], [-0.74, 2.12], [-0.5, 1.9], [-0.28, 2.2], [0, 2.2]];
  for (const turn of [0, Math.PI]) {
    const s = turn ? -1 : 1;
    b.group({ at: [x, 0, 0.45], rot: [0, turn, 0] }, () => {
      b.relief(cloth.map(([px, py]) => [px * s, py]), 0.055, '#fffdf6');
      // Gold lilies and a border.
      for (const [px, py, k] of [[-0.55, 2.85, 1.35], [-0.25, 3.2, 0.7], [-0.8, 3.2, 0.7], [-0.27, 2.45, 0.7], [-0.8, 2.45, 0.7]] as const)
        b.group({ at: [px * s, py, 0.055] }, () => {
          b.relief([[0, -0.03 * k], [0.05 * k, 0.07 * k], [0, 0.19 * k], [-0.05 * k, 0.07 * k]], 0.018, C.gold);
          for (const side of [-1, 1]) b.relief([[side * 0.02 * k, -0.03 * k], [side * 0.14 * k, 0.03 * k], [side * 0.1 * k, 0.1 * k], [side * 0.07 * k, 0.04 * k]], 0.018, C.gold);
          b.box(0.19 * k, 0.04 * k, 0.02, C.gold, { at: [0, -0.06 * k, 0] }, 0);
        });
      b.box(0.94, 0.07, 0.02, C.gold, { at: [-0.49 * s, 3.33, 0.062] }, 0);
    });
  }
}

/** A sword standing point down under her left hand. */
function sword(b: Builder): void {
  b.group({ at: [0.66, 0, 0.56] }, () => {
    b.box(0.13, 0.82, 0.05, shine, { at: [0, 0.05, 0] }, 0.02).cone(0.075, 0.12, shine, { at: [0, 0.1, 0], rot: [Math.PI, 0, 0], scale: [1, 1, 0.4] }, 4);
    b.box(0.46, 0.09, 0.11, C.gold, { at: [0, 0.84, 0] }, 0.04).cyl(0.045, 0.045, 0.24, '#8a5f4c', { at: [0, 0.9, 0] }, 8);
    b.ball(0.08, C.gold, { at: [0, 1.17, 0] }, 9);
  });
}

export default statue({
  skin: '#f2c6a4',
  hair: { style: 'short', color: hair },
  dress: { kind: 'suit', color: steel, under: dark },
  hands: { left: [0.66, 1.08, 0.56], right: [-0.82, 1.2, 0.45] },
  x: 0.3,
  holds: (b) => {
    armour(b);
    bob(b);
    banner(b);
    sword(b);
  },
});
