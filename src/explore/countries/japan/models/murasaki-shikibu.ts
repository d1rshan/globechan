import type { Builder } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { statue } from '../../../kit/parts/statue';
import { on, type Round } from '../../../kit/parts/wrap';

const HAIR = '#3a3444';
const SHINE = '#50485f';
const ROBE = '#a893e2';
/** The robes under the outer one, from the outside in. */
const LAYERS = ['#e8a5bd', '#fdf6e3', '#9fd0b0', '#e8604c'] as const;

type V3 = readonly [number, number, number];
const HEAD: Round = { at: [0, 2.2, 0.03], size: [0.76, 0.72, 0.7] };

/** Robe over robe, spread round her on the floor: each one shows a little below the last. */
function robes(b: Builder): void {
  const deep: V3 = [1, 1, 0.84];
  b.lathe([[1.0, 0.2], [0.98, 0.3], [0.76, 0.62], [0.56, 1.02]], ROBE, { scale: deep, at: [0, 0, -0.04] }, 14, '#937cd4');
  LAYERS.forEach((color, i) => {
    const r = 1.05 + i * 0.035;
    const y = 0.21 - i * 0.052;
    b.lathe([[r, y - 0.055], [r - 0.13, y + 0.03]], color, { scale: deep, at: [0, 0, -0.04] }, 14);
    // The collars meet over her chest, each inside the last.
    if (i < 3) for (const s of [-1, 1]) b.tube([[s * (0.33 - i * 0.055), 1.5, 0.14], [s * (0.2 - i * 0.035), 1.3 + i * 0.045, 0.42 - i * 0.02], [0, 0.98 + i * 0.1, 0.52 - i * 0.025]], [0.05, 0.05], color, {}, 4, 1);
  });
}

/** Parted in the middle and combed straight down her back, to the floor. */
function hair(b: Builder): void {
  for (const s of [-1, 1]) {
    // Over the brow and down past her cheeks, tucked behind the shoulders.
    b.tube([on(HEAD, s * 0.02, 0.98, 0.05), on(HEAD, s * 0.66, 0.62, 0.07), on(HEAD, s * 1.2, 0.38, 0.06), on(HEAD, s * 1.48, -0.1, 0.04), [s * 0.7, 1.72, 0.13], [s * 0.6, 1.25, 0.24], [s * 0.58, 0.95, 0.3]], [0.05, 0.14, 0.18, 0.19, 0.17, 0.12, 0.07], HAIR, {}, 6, 1);
  }
  // One smooth fall, wider at the foot, its end cut straight.
  const rows = [[2.66, 0.46, -0.48, 0.24], [2.32, 0.88, -0.64, 0.7], [1.95, 0.88, -0.7, 0.74], [1.55, 0.72, -0.78, 0.6], [1.0, 0.6, -0.82, 0.26], [0.04, 0.8, -1.08, 0.24]] as const;
  const around = [-1, -0.72, -0.36, 0, 0.36, 0.72, 1];
  b.loft(rows.map(([y, w, z, bend]) => around.map((x): V3 => [-x * w, y, z + bend * x * x + 0.035 * Math.cos(x * 8.7)])).reverse(), HAIR, {}, SHINE, true);
  // Tied with white paper cord.
  b.box(0.34, 0.1, 0.08, C.white, { at: [0, 1.06, -0.86] }, 0);
  for (const s of [-1, 1]) b.leaf(0.36, 0.17, C.white, { at: [0, 1.11, -0.89], rot: [0, 0, s * -0.5] }, { turn: (s * Math.PI) / 2 + s * 0.4, lift: -0.2, steps: 1 });
}

/** Writing at a low desk, in the many robes of the court. */
export default statue({
  skin: '#f0c9a8',
  hair: { style: 'short', color: HAIR },
  dress: { kind: 'robe', color: ROBE, under: LAYERS[0] },
  hands: { left: [0.5, 0.92, 0.64], right: [-0.46, 1.02, 0.68] },
  holds: (b) => {
    robes(b);
    hair(b);
    // The desk: a sheet she is writing on, an ink stone, a finished book.
    b.box(1.9, 0.1, 0.52, '#b5654f', { at: [0, 0.6, 0.9] }, 0);
    for (const s of [-1, 1]) b.box(0.1, 0.6, 0.44, '#9c5343', { at: [s * 0.82, 0, 0.9] }, 0);
    b.box(0.66, 0.025, 0.42, '#fffaf0', { at: [-0.18, 0.7, 0.9], rot: [0, 0.08, 0] }, 0);
    for (const i of [0, 1]) b.box(0.03, 0.01, 0.3 - i * 0.05, HAIR, { at: [0.02 - i * 0.12, 0.725, 0.89], rot: [0, 0.08, 0] }, 0);
    b.box(0.22, 0.07, 0.3, '#5b5266', { at: [-0.74, 0.7, 0.9] }, 0);
    for (const [i, c] of ['#7f93d2', '#f2c1cd'].entries()) b.box(0.42, 0.09, 0.32, c, { at: [0.62, 0.7 + i * 0.09, 0.93], rot: [0, i * 0.2 - 0.1, 0] }, 0);
    b.tube([[-0.36, 0.76, 0.86], [-0.52, 1.36, 0.76]], [0.018, 0.034], '#d9b27c', {}, 5, 1).cone(0.034, 0.13, HAIR, { at: [-0.367, 0.785, 0.857], rot: [Math.PI, 0, 0.26] }, 5);
    // A sprig of purple flowers: that is what murasaki means.
    b.tube([[0.62, 0.88, 0.95], [0.9, 1.24, 1.0]], [0.018, 0.014], C.leafDeep, {}, 4, 1);
    for (const [x, y, z] of [[0.7, 1.06, 1.02], [0.9, 1.22, 1.0]] as const) b.blob(0.085, '#b08be8', { at: [x, y, z] }, { detail: 0, lump: 0, foot: '#8d6bd0' });
  },
});
