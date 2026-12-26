import type { Builder } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { statue } from '../../../kit/parts/statue';
import { line } from '../../../kit/parts/wrap';

const hair = '#a59a93';
const light = '#beb4ac';
const glow = '#aef2a6';

/** Loosely gathered up: a soft full roll round the face and a knot on the crown. */
function updo(b: Builder): void {
  const fit = { at: [0, 2.2, -0.01] as const, scale: [0.76, 0.72, 0.7] as const };
  b.cap(1.1, line([[0, 0.72], [0.55, 0.6], [1.05, 0.34], [1.35, 0.05], [1.8, -0.25], [3.2, -0.45]]), hair, fit, { puff: (t, d) => 1 + 0.13 * Math.sin(d * Math.PI * 0.85) + 0.015 * Math.cos(t * 11), sides: 30, rows: 6 });
  for (const s of [-1, 1]) {
    b.tube([[s * 0.04, 2.82, 0.5], [s * 0.34, 2.82, 0.46], [s * 0.64, 2.64, 0.32], [s * 0.8, 2.34, 0.12]], [0.05, 0.15, 0.15, 0.04], light, {}, 8, 3);
    // A wisp that has escaped.
    b.tube([[s * 0.66, 2.42, 0.42], [s * 0.76, 2.16, 0.36], [s * 0.72, 1.98, 0.38]], [0.04, 0.03, 0.008], hair, {}, 5);
  }
  b.ball(0.36, hair, { at: [0, 2.98, -0.24], scale: [1.15, 0.8, 1] }, 11);
  b.torus(0.25, 0.11, light, { at: [0, 3.06, -0.24], rot: [Math.PI / 2 - 0.3, 0, 0] });
}

/** A conical flask of something faintly glowing, held between her hands. */
function flask(b: Builder): void {
  b.group({ at: [0, 0.86, 0.7] }, () => {
    b.lathe([[0, 0], [0.26, 0], [0.29, 0.05], [0.19, 0.23]], glow, {}, 14);
    b.lathe([[0.19, 0.23], [0.09, 0.4], [0.085, 0.56], [0.12, 0.6], [0.07, 0.6]], '#e4f6f2', {}, 14);
    b.torus(0.19, 0.022, '#d9ffd0', { at: [0, 0.23, 0], rot: [Math.PI / 2, 0, 0] });
    b.ball(0.05, '#f4ffe9', { at: [-0.12, 0.09, 0.22], scale: [0.8, 1.4, 0.4] }, 8);
    // Its glow, rising in little motes.
    for (const [x, y, z, r] of [[0.02, 0.7, 0, 0.05], [-0.09, 0.82, 0.04, 0.035], [0.1, 0.9, 0.02, 0.028], [0.36, 0.3, 0.05, 0.03], [-0.37, 0.42, 0.03, 0.035]] as const) b.ball(r, '#c9fbb8', { at: [x, y, z] }, 5);
  });
}

/** White lace at the throat, a brooch, and her books and radium jars at her feet. */
function details(b: Builder): void {
  b.cyl(0.235, 0.255, 0.16, '#f4eee4', { at: [0, 1.46, 0.005] }, 16);
  b.ball(0.065, C.gold, { at: [0, 1.46, 0.27], scale: [1, 1.15, 0.6] }, 8);
  b.group({ at: [0.86, 0, 0.62], rot: [0, -0.3, 0] }, () => {
    for (const [i, c] of [C.coral, C.teal, C.butter].entries()) {
      b.box(0.56 - i * 0.05, 0.14, 0.44, c, { at: [0, i * 0.14, 0], rot: [0, i * 0.22 - 0.2, 0] }, 0);
      b.box(0.5 - i * 0.05, 0.08, 0.45, C.white, { at: [0.04, i * 0.14 + 0.03, 0.005], rot: [0, i * 0.22 - 0.2, 0] }, 0);
    }
  });
  for (const [x, z, h] of [[-0.95, 0.6, 0.34], [-0.72, 0.82, 0.24]] as const)
    b.cyl(0.13, 0.13, h, glow, { at: [x, 0, z] }, 12).cyl(0.14, 0.14, 0.07, C.rockDeep, { at: [x, h, z] }, 12);
}

export default statue({
  skin: '#f1cbae',
  hair: { style: 'bald', color: hair },
  dress: { kind: 'gown', color: '#4d4a68', under: '#6e6890' },
  hands: { left: [0.3, 1.05, 0.68], right: [-0.3, 1.05, 0.68] },
  holds: (b) => {
    updo(b);
    flask(b);
    details(b);
  },
});
