import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { archBand, archLine, niche } from '../../../kit/parts/arches';
import { bud, chhatri, finial, onion } from '../../../kit/parts/domes';

const WHITE = '#fffcf2';
const CREAM = '#fff5e8';
const LILAC = '#e2ddf1';
const DEEP = '#cdc8e8';
/** The recesses' backs, warm at the foot, and the doors and windows in them. */
const SHADE = '#cbc6e8';
const GLOW = '#f6dcd6';
const NIGHT = '#a3a2d2';
const BLUSH = '#f3cdbf';
const SANDSTONE = '#eebfa8';

const TERRACE = 0.45;
/** Where the tomb and the minarets stand. */
const PLINTH = 1.95;
/** The tomb: a square with its corners cut off, `HALF` to a side and `CUT` to where the corner starts. */
const HALF = 4.75;
const CUT = 3.25;
const WALL = 5;
const DEPTH = 0.55;

/** A slim shaft on every edge, ending in a gold bud: they also hide where the walls meet. */
function shaft(b: Builder, x: number, z: number, h: number): void {
  b.lathe([[0.17, 0], [0.15, h]], WHITE, { at: [x, 0, z] }, 7);
  b.cyl(0.23, 0.15, 0.14, LILAC, { at: [x, h, z] }, 7);
  bud(b, 0.17, C.gold, { at: [x, h + 0.13, z] });
}

/** Two recesses, one above the other. */
function stacked(b: Builder, w: number, aw: number, pose: Parameters<Builder['group']>[0]): void {
  b.group(pose, () => {
    const look = { w, h: WALL / 2, arch: [aw, 1.85] as const, sill: 0.28, depth: DEPTH, wall: WHITE, band: LILAC, back: SHADE, glow: GLOW, steps: 3 };
    for (const y of [0, WALL / 2]) {
      niche(b, look, { at: [0, y, 0] });
      b.relief(archLine(aw * 0.5, 1.05, 3), 0.08, NIGHT, { at: [0, y + 0.28, 0] });
      b.box(w, 0.1, 0.06, BLUSH, { at: [0, y + WALL / 2 - 0.13, DEPTH] }, 0);
    }
  });
}

/** The great front arch: the same on all four sides. */
function pishtaq(b: Builder): void {
  const [w, h, front] = [3.7, 6.15, 1.25];
  b.group({ at: [0, 0, HALF - DEPTH] }, () => {
    niche(b, { w, h, arch: [2.35, 4.75], depth: front, wall: WHITE, band: LILAC, back: SHADE, glow: GLOW, steps: 7 });
    // The writing around it: a band of inlay, with gold on its inside.
    b.relief([[-1.66, 0], [-1.66, 5.75], [1.66, 5.75], [1.66, 0], [1.42, 0], [1.42, 5.5], [-1.42, 5.5], [-1.42, 0]], 0.04, DEEP, { at: [0, 0, front] });
    b.relief([[-1.4, 0], [-1.4, 5.48], [1.4, 5.48], [1.4, 0], [1.34, 0], [1.34, 5.42], [-1.34, 5.42], [-1.34, 0]], 0.03, C.gold, { at: [0, 0, front] });
    // Flowers in the corners over the arch.
    for (const s of [-1, 1]) {
      b.group({ at: [s * 0.95, 4.86, front + 0.02], rot: [Math.PI / 2, 0, 0] }, () => {
        b.ring(6, 0.05, () => b.leaf(0.32, 0.24, '#f0b3a2', { at: [0, 0.06, 0] }, { droop: -0.3, steps: 2, wide: 0.6 }));
        b.cyl(0.07, 0.09, 0.1, C.gold, { at: [0, 0.02, 0] }, 7);
      });
      b.leaf(0.4, 0.2, C.leafLight, { at: [s * 1.02, 4.68, front + 0.03], rot: [Math.PI / 2, 0, 0] }, { droop: -0.2, steps: 2 });
    }
    // Inside: a door below, a screened window above.
    b.group({ at: [0, 0, 0.03] }, () => {
      archBand(b, 1.3, 2.3, 0.12, 0.12, WHITE);
      b.relief(archLine(1.1, 2.15), 0.06, NIGHT);
      b.box(2.3, 0.14, 0.16, BLUSH, { at: [0, 2.5, 0.06] }, 0);
      archBand(b, 1.1, 1.45, 0.1, 0.12, WHITE, { at: [0, 2.72, 0] });
      b.relief(archLine(0.95, 1.33), 0.05, NIGHT, { at: [0, 2.72, 0] });
      for (const x of [-0.2, 0, 0.2]) b.box(0.05, 1.05, 0.04, LILAC, { at: [x, 2.76, 0.05] }, 0);
      for (const y of [3, 3.3, 3.6]) b.box(0.8, 0.05, 0.04, LILAC, { at: [0, y, 0.05] }, 0);
    });
    b.box(w + 0.16, 0.16, front + 0.14, LILAC, { at: [0, h - 0.1, front / 2] }, 0).box(w - 0.1, 0.16, front, WHITE, { at: [0, h + 0.06, front / 2] }, 0);
    for (const s of [-1, 1]) shaft(b, s * (w / 2), front, h + 0.3);
  });
}

function minaret(b: Builder): void {
  // All in one turn: a tapering shaft with three balconies.
  const line: [number, number][] = [[0.78, 0], [0.78, 0.3], [0.62, 0.42]];
  for (const [y, r] of [[2.7, 0.55], [5.1, 0.49], [7.45, 0.43]]) line.push([r, y - 0.3], [r + 0.3, y], [r + 0.3, y + 0.24], [r + 0.2, y + 0.06], [r - 0.02, y + 0.06]);
  b.lathe(line, WHITE, {}, 9);
  for (const [y, r] of [[0.5, 0.64], [2.95, 0.565], [5.35, 0.505]]) b.lathe([[r + 0.02, 0], [r + 0.01, 0.13]], BLUSH, { at: [0, y, 0] }, 12);
  b.arch(0.42, 0.95, NIGHT, { at: [0, 0.75, 0.53] }, 0.1);
  chhatri(b, 0.52, { dome: WHITE, post: WHITE, trim: LILAC, shade: LILAC, posts: 5, sides: 9 }, { at: [0, 7.5, 0] });
}

/** A round little tree in a pot, by the steps. */
function topiary(b: Builder, x: number, z: number): void {
  b.group({ at: [x, TERRACE, z] }, () => {
    b.lathe([[0, 0], [0.2, 0], [0.3, 0.32], [0.34, 0.32], [0.34, 0.42], [0, 0.42]], C.terracotta, {}, 8);
    b.blob(0.42, C.leafDeep, { at: [0, 0.72, 0] }).blob(0.28, C.leaf, { at: [0, 1.18, 0] });
  });
}

export default {
  draw: (b) => {
    // The red sandstone terrace, and the marble one with blind arches all along.
    b.box(18, TERRACE, 18, SANDSTONE, {}, 0.1).box(17.3, 0.05, 17.3, '#f8ddcf', { at: [0, TERRACE - 0.02, 0] }, 0);
    b.box(15.6, PLINTH - TERRACE, 15.6, CREAM, { at: [0, TERRACE, 0] }, 0.05);
    b.box(15.95, 0.16, 15.95, WHITE, { at: [0, PLINTH - 0.14, 0] }, 0.05);
    for (let i = 0; i < 4; i++) {
      b.group({ rot: [0, (i * Math.PI) / 2, 0] }, () => {
        for (let k = -5; k <= 5; k++) {
          if (i === 0 && Math.abs(k) < 2) continue;
          b.relief(archLine(0.92, 1.12, 2), 0.05, LILAC, { at: [k * 1.17, TERRACE + 0.08, 7.79] });
          b.relief(archLine(0.7, 0.95, 2), 0.07, CREAM, { at: [k * 1.17, TERRACE + 0.08, 7.79] });
          b.box(0.24, 0.24, 0.06, BLUSH, { at: [k * 1.17, TERRACE + 0.3, 7.84], rot: [0, 0, Math.PI / 4] }, 0);
        }
        // The low wall around the top, open at the steps.
        for (const s of [-1, 1]) {
          const [from, to] = [i === 0 ? 1.45 : 0, 6.9];
          b.box(to - from, 0.12, 0.14, WHITE, { at: [(s * (from + to)) / 2, PLINTH + 0.3, 7.72] }, 0);
          b.box(to - from, 0.24, 0.07, LILAC, { at: [(s * (from + to)) / 2, PLINTH + 0.06, 7.72] }, 0);
          for (let x = from; x < to; x += 1.36) if (x) b.box(0.2, 0.52, 0.22, WHITE, { at: [s * x, PLINTH, 7.72] }, 0);
        }
      });
    }
    for (let i = 0; i < 5; i++) b.box(2.5, (PLINTH - TERRACE) * (1 - i / 5), 0.3, i % 2 ? CREAM : WHITE, { at: [0, TERRACE, 7.9 + i * 0.22] }, 0);
    for (const s of [-1, 1]) {
      b.relief([[0, 0], [0, 1.62], [0.15, 1.62], [1.3, 0.45], [1.3, 0]], 0.24, WHITE, { at: [s * 1.38 - 0.12, TERRACE, 7.7], rot: [0, -Math.PI / 2, 0] });
      topiary(b, s * 2.1, 8.4);
    }

    b.group({ at: [0, PLINTH, 0] }, () => {
      const inner = HALF - DEPTH;
      const k = CUT - DEPTH * Math.tan(Math.PI / 8);
      b.prism([[-k, inner], [k, inner], [inner, k], [inner, -k], [k, -inner], [-k, -inner], [-inner, -k], [-inner, k]], WALL, DEEP);
      const side = CUT - 1.75;
      const corner = (HALF - CUT) * Math.SQRT2;
      const out = (HALF + CUT) / Math.SQRT2;
      for (let i = 0; i < 4; i++) {
        b.group({ rot: [0, (i * Math.PI) / 2, 0] }, () => {
          pishtaq(b);
          for (const s of [-1, 1]) {
            stacked(b, side, 0.98, { at: [s * (1.75 + side / 2), 0, inner] });
            shaft(b, s * CUT, HALF - 0.04, WALL + 0.5);
          }
        });
        b.group({ rot: [0, (i * Math.PI) / 2 + Math.PI / 4, 0] }, () => {
          stacked(b, corner, 1.2, { at: [0, 0, out - DEPTH] });
          chhatri(b, 1, { dome: WHITE, post: WHITE, trim: LILAC, shade: LILAC, posts: 6, sides: 13 }, { at: [0, WALL + 0.2, 3.75] });
        });
      }
      // The cornice and the roof.
      const eight = (s: number, c: number) => [[-c, s], [c, s], [s, c], [s, -c], [c, -s], [-c, -s], [-s, -c], [-s, c]] as const;
      b.prism(eight(HALF + 0.1, CUT + 0.05), 0.2, LILAC, { at: [0, WALL - 0.02, 0] });
      b.prism(eight(HALF - 0.05, CUT), 0.22, WHITE, { at: [0, WALL + 0.16, 0] });
      // The drum, with a band of flowers, and the great dome.
      b.lathe([[2.75, 0], [2.75, 0.3], [2.35, 0.42], [2.35, 1.75], [2.55, 1.85], [2.55, 2], [2.3, 2.1]], WHITE, { at: [0, WALL + 0.3, 0] }, 28);
      b.ring(18, 2.34, (i) => b.box(0.34, 0.34, 0.08, i % 2 ? BLUSH : DEEP, { at: [0, WALL + 1.36, 0], rot: [0, 0, Math.PI / 4] }, 0));
      const dome = WALL + 2.3;
      onion(b, 2.8, WHITE, { at: [0, dome, 0] }, 32, 2, '#efe2e8');
      b.torus(2.34, 0.12, C.gold, { at: [0, dome + 0.08, 0], rot: [Math.PI / 2, 0, 0] });
      // An upside-down lotus on top, then the finial.
      b.ring(9, 0.3, () => b.leaf(0.95, 0.5, BLUSH, { at: [0, dome + 5, 0], rot: [0.25, 0, 0] }, { droop: 0.45, steps: 2, wide: 0.6 }));
      finial(b, 1.9, { at: [0, dome + 4.85, 0] }, C.gold, 10);
    });

    // A line of inlay in the floor.
    for (const s of [-1, 1]) b.box(12.6, 0.04, 0.2, BLUSH, { at: [0, PLINTH, s * 6.5] }, 0).box(0.2, 0.04, 12.6, BLUSH, { at: [s * 6.5, PLINTH, 0] }, 0);

    // They lean out a little, as the real ones do, to fall away from the tomb.
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        b.cyl(1.05, 1.1, PLINTH - TERRACE + 0.1, WHITE, { at: [x * 7.1, TERRACE, z * 7.1], rot: [0, Math.PI / 8, 0] }, 8);
        b.group({ at: [x * 7.1, PLINTH, z * 7.1], rot: [z * 0.035, 0, -x * 0.035] }, () => minaret(b));
      }
  },
  solid: { w: 18, d: 18 },
} satisfies Model;
