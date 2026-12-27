import type { Builder } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { statue } from '../../../kit/parts/statue';
import { on, stroke, type Round } from '../../../kit/parts/wrap';

const ROBE = '#bcd3e6';
const RED = '#e2674f';
const INK = '#4d4a5c';
const GREY = '#dedbe0';
const STRAW = '#f2d793';
const PAPER = '#fffaf0';

const HEAD: Round = { at: [0, 2.2, 0.03], size: [0.76, 0.72, 0.7] };

/** His wide straw hat, pushed back so the road and his face are clear. */
function hat(b: Builder): void {
  b.group({ at: [0, 2.55, -0.08], rot: [-0.2, 0, 0] }, () => {
    b.lathe([[0.5, 0.04], [1.08, -0.06], [1.1, 0], [0.6, 0.36], [0.13, 0.66], [0, 0.69]], STRAW, {}, 14, '#dcb669');
    // Two rows of stitching.
    for (const [r, y] of [[0.86, 0.172], [0.5, 0.435]] as const) b.lathe([[r + 0.035, y - 0.015], [r - 0.03, y + 0.045]], '#d0a255', {}, 14);
  });
  for (const s of [-1, 1]) b.tube([on(HEAD, s * 1.25, 0.25, 0.08), on(HEAD, s * 1.05, -0.5, 0.05), on(HEAD, s * 0.15, -1.0, 0.05)], [0.03, 0.03], RED, {}, 3, 1);
}

/** All he owns, tied up in a red cloth on his back, his sleeping mat rolled on top. */
function bundle(b: Builder): void {
  b.blob(0.42, RED, { at: [0, 0.98, -0.66], scale: [1.1, 0.88, 0.72] }, { foot: '#c1503f', lump: 0.02 });
  b.cyl(0.15, 0.15, 1.04, STRAW, { at: [0.52, 1.42, -0.6], rot: [0, 0, Math.PI / 2] }, 6);
  for (const s of [-1, 1]) b.cyl(0.17, 0.17, 0.09, RED, { at: [s * 0.26 + 0.045, 1.42, -0.6], rot: [0, 0, Math.PI / 2] }, 6);
}

/** The old pond's frog, sitting up. */
function frog(b: Builder): void {
  b.group({ at: [0.42, 0, 0.94], rot: [0, 0.1, 0] }, () => {
    b.blob(0.16, C.leaf, { at: [0, 0.13, 0], scale: [1.05, 0.85, 1.1] }, { foot: '#cfeab8', lump: 0 });
    for (const s of [-1, 1]) {
      b.blob(0.06, C.leaf, { at: [s * 0.09, 0.26, 0.08] }, { detail: 0, lump: 0 });
      b.box(0.035, 0.05, 0.03, C.ink, { at: [s * 0.09, 0.245, 0.13] }, 0);
    }
  });
}

/** On the road north: a straw hat, a tall staff, his bundle, and paper and brush out for a verse. */
export default statue({
  skin: '#f7cfaa',
  hair: { style: 'short', color: '#bdb9c4' },
  dress: { kind: 'robe', color: ROBE, under: '#fdf3df' },
  hands: { left: [0.56, 0.94, 0.6], right: [-0.98, 1.22, 0.5] },
  holds: (b) => {
    hat(b);
    bundle(b);
    // A thin moustache and a wisp of beard.
    for (const s of [-1, 1]) stroke(b, HEAD, [[s * 0.03, -0.32], [s * 0.36, -0.5]], 0.045, GREY, 0.6, 0.02);
    b.tube([on(HEAD, 0, -0.62, 0.0), on(HEAD, 0, -0.8, 0.07), [0, 1.42, 0.46]], [0.08, 0.1, 0.01], GREY, {}, 4, 1);
    // The bundle's straps, crossed on his chest.
    for (const s of [1, -1]) b.tube([[s * 0.36, 1.5, 0], [s * 0.24, 1.36, 0.38], [s * -0.08, 0.98, 0.5]], [0.075, 0.075], RED, {}, 4, 1);
    b.tube([[-1.06, 0, 0.62], [-1.04, 1.2, 0.6], [-1.08, 2.7, 0.56], [-0.98, 2.95, 0.54]], [0.065, 0.065, 0.075, 0.1], '#a8734a', {}, 5, 1);
    // A sheet with the first lines on it, held up, and the brush across it in the same hand.
    b.group({ at: [0.62, 0.86, 0.78], rot: [-0.28, 0.12, -0.06] }, () => {
      // On a red board, to stand out from his robe a long way off.
      b.box(0.8, 0.98, 0.05, RED, { at: [0, -0.07, -0.05] }, 0).box(0.66, 0.84, 0.045, PAPER, {}, 0);
      for (const [x, h] of [[0.19, 0.56], [0, 0.42], [-0.19, 0.26]] as const) b.box(0.06, h, 0.012, INK, { at: [x, 0.74 - h, 0.028] }, 0);
      b.tube([[-0.24, -0.06, 0.09], [0.36, 0.72, 0.09]], [0.035, 0.045], '#8a5a3c', {}, 5, 1).cone(0.075, 0.26, INK, { at: [0.35, 0.71, 0.09], rot: [0, 0, -0.655] }, 6);
    });
    // A stone with his verse cut in it.
    b.group({ at: [0.8, -0.01, -0.68], rot: [0, 0.6, 0] }, () => {
      // Its back too: a relief is open behind.
      const slab = [[-0.3, 0], [0.32, 0], [0.34, 0.6], [0.22, 1.08], [-0.08, 1.2], [-0.3, 0.92], [-0.35, 0.4]] as const;
      b.relief(slab, 0.24, '#b9b4c6', {}, '#9a94ab');
      b.relief(slab.map(([x, y]) => [-x, y] as const).reverse(), 0, '#b9b4c6', { rot: [0, Math.PI, 0] }, '#9a94ab');
      for (const [x, h] of [[0.12, 0.62], [-0.1, 0.46]] as const) b.box(0.07, h, 0.012, '#6b6680', { at: [x, 0.92 - h, 0.24] }, 0);
    });
    frog(b);
    // Summer grass.
    for (const [i, [x, z, turn]] of ([[-0.62, 0.92, -1.5], [-0.95, -0.7, -0.5]] as const).entries()) b.leaf(0.45 + (i % 3) * 0.08, 0.19, i % 2 ? '#9fd48a' : C.leafDeep, { at: [x, -0.01, z] }, { turn, lift: 1.25, droop: 0.95, steps: 2, wide: 0.3 });
  },
});
