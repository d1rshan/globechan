import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { fair, hull } from '../../../kit/parts/hull';

const ORANGE = '#ed633e';
const SUN = '#ff8650';
const OXIDE = '#bf4738';
const ROAD = 4.2;
const SPAN = 7.5; // Half the clear span

function tower(b: Builder, x: number): void {
  b.group({ at: [x, 0, 0] }, () => {
    b.box(1.95, 0.77, 4.55, C.stone, {}, 0.32);
    b.box(1.73, 0.23, 4.2, C.marble, { at: [0, 0.69, 0] });
    for (const s of [-1, 1]) {
      const z = s * 1.52;
      // Recessed flutes taper in steps, all the way up to the cable saddles.
      b.box(1.07, 3.4, 0.84, OXIDE, { at: [0, 0.86, z] }, 0.05);
      b.box(0.87, 11.22, 0.73, ORANGE, { at: [0, 0.85, z] }, 0.06);
      for (const a of [-1, 1]) {
        b.box(0.23, 10.92, 0.23, SUN, { at: [a * 0.33, 0.92, z + s * 0.29] }, 0.045);
        b.box(0.12, 7.22, 0.16, OXIDE, { at: [a * 0.395, 4.22, z] }, 0);
      }
      b.box(0.44, 10.98, 0.23, ORANGE, { at: [0, 0.92, z + s * 0.35] }, 0.04);
      b.box(0.6, 0.32, 0.56, OXIDE, { at: [0, 11.93, z] });
      b.ball(0.12, C.butter, { at: [0, 12.26, z] }, 7);
      b.tube([[0.03 * s, 1.1, z], [0.03 * s, 3.52, -z]], [0.16, 0.16], ORANGE, {}, 5, 1);
    }
    for (const y of [0.96, 3.46, 6.38, 8.21, 9.99, 11.56]) {
      b.box(0.66, 0.47, 2.65, OXIDE, { at: [0, y, 0] }, 0.05);
      b.box(0.74, 0.33, 2.65, ORANGE, { at: [0, y + 0.1, 0] }, 0);
      for (let i = -3; i <= 3; i++) {
        b.box(0.77, 0.34, 0.058, SUN, { at: [0, y + 0.085, i * 0.29] }, 0);
      }
      for (const s of [-1, 1]) {
        b.box(0.66, 0.58, 0.55, ORANGE, { at: [0, y - 0.32, s * 1.24], rot: [-s * 0.78, 0, 0] }, 0);
      }
    }
  });
}

function cables(b: Builder, z: number): void {
  for (const side of [-1, 1]) {
    for (const outer of [false, true]) {
      const count = outer ? 9 : 10;
      const curve = Array.from({ length: count + 1 }, (_, i) => {
        const t = i / count;
        const x = side * (outer ? SPAN + 5.7 * t : SPAN * t);
        const y = outer ? 4.15 + 7.9 * (1 - t) * (1 - 0.23 * t) : 5.12 + 6.93 * t * t;
        if (i < count && (i > 0 || (!outer && side === 1))) {
          b.cyl(0.04, 0.04, y - ROAD + 0.13, OXIDE, { at: [x, ROAD - 0.13, z] }, 5);
        }
        return [x, y, z] as const;
      });
      b.tube(curve, curve.map(() => 0.129), ORANGE, {}, 8, 2, OXIDE);
    }
  }
}

function headland(b: Builder, s: number): void {
  b.group({ at: [s * 13.5, 0, 0], rot: [0, s > 0 ? 0 : Math.PI, 0] }, () => {
    b.box(2.6, 4.04, 3.73, '#eac19a', { at: [0.46, 0, 0] }, 0.2);
    for (const z of [-1.54, 1.54]) {
      b.box(1.6, 4.64, 0.85, C.stone, { at: [-0.24, 0, z] });
      b.box(1.75, 0.22, 1.04, C.marble, { at: [-0.24, 4.55, z] });
    }
    // Concrete pilasters on the cut ends of the approaches.
    b.box(0.27, 0.32, 3.85, C.stone, { at: [1.68, 3.7, 0] }, 0.06);
    for (const z of [-1.41, -0.47, 0.47, 1.41]) {
      b.box(0.34, 3.84, 0.31, '#f3d9b1', { at: [1.67, 0, z] }, 0);
      b.box(0.4, 0.39, 0.46, C.stone, { at: [1.67, 3.37, z] }, 0);
    }
    for (let i = 0; i < 5; i++) {
      const x = 0.17 - (i % 2) * 1.37;
      const z = (i - 2) * 1.39;
      const h = (s > 0 ? 2.28 : 3.16) + Math.sin(i * 2.9 + s) * 0.87;
      b.lathe([[1.38, 0], [1.65, 0.48], [1.4, h * 0.67], [0.96, h], [0, h * 1.08]], '#e4b38d', { at: [x, 0, z], scale: [1, 1, 0.79] }, 9, '#b4816d');
      b.blob(1, i % 2 ? C.leaf : C.leafLight, { at: [x, h * 0.7, z], scale: [1.44, h * 0.49, 1.15] }, { foot: C.leafDeep, seed: i });
      b.blob(0.58, C.stone, { at: [x - 1.62, 0.48, z] }, { seed: i, detail: 0 });
    }
  });
}

function sailboat(b: Builder): void {
  const ribs = fair([
    { z: -0.99, w: 0.06, top: 0.35, keel: 0.13 },
    { z: -0.58, w: 0.38, top: 0.34, keel: 0 },
    { z: 0.23, w: 0.43, top: 0.37, keel: 0 },
    { z: 1.1, w: 0.01, top: 0.52, keel: 0.43 },
  ]);
  hull(b, ribs, C.white, C.tealDeep);
  b.ball(0.42, C.wood, { at: [0, 0.31, 0], scale: [1, 0.18, 2.01] }, 9);
  b.cyl(0.032, 0.04, 2.05, C.bronzeDeep, { at: [0, 0.26, 0] }, 6);
  for (const s of [-1, 1]) {
    b.ball(0.13, C.white, { at: [s * 0.49, 0.103, -0.29], scale: [0.69, 0.3, 6.23], rot: [0, -s * 0.28, 0] }, 7);
    const sail = (h: number, w: number) => [[0, h, 0], [0.14 * w, h, s * 0.4 * w], [0, h, s * w]] as const;
    b.loft([sail(0.58, 0.86), sail(0.87, 0.74), sail(s === 1 ? 1.86 : 2.22, 0.016)], C.white, {}, s === 1 ? C.butter : C.sand, true);
  }
}

export default {
  draw: (b) => {
    b.box(31, 0.43, 8, '#76c7da', { at: [0, -0.03, 0] }, 0.2);
    for (let i = 0; i < 22; i++) {
      const x = -10 + (i % 11) * 1.97;
      b.ball(0.16, i % 3 ? C.sea : C.white, { at: [x, 0.39, Math.cos(i * 2.82) * 3.37], scale: [3.8, 0.27, 0.73] }, 6);
    }
    b.group({ at: [-1.34, 0.29, 2.47], rot: [0, 1.1, 0] }, () => sailboat(b));
    b.box(30.4, 0.26, 2.86, ORANGE, { at: [0, ROAD - 0.26, 0] });
    b.box(30.35, 0.07, 2.55, '#747793', { at: [0, ROAD - 0.054, 0] }, 0);
    b.box(30.28, 0.018, 0.07, C.butter, { at: [0, ROAD + 0.009, 0] }, 0);
    for (const s of [-1, 1]) {
      tower(b, s * SPAN);
      headland(b, s);
      cables(b, s * 1.4);
      b.box(30.3, 0.16, 0.16, SUN, { at: [0, ROAD - 0.02, s * 1.36] }, 0.04);
      b.box(25.4, 0.15, 0.16, OXIDE, { at: [0, 3.25, s * 1.28] }, 0.042);
      for (let i = 0; i < 32; i++) {
        const x = (i - 15.5) * 0.78;
        const turn = i % 2 ? -1 : 1;
        b.box(0.127, 1.14, 0.13, ORANGE, { at: [x - turn * 0.4, 3.26, s * 1.28 + turn * 0.008], rot: [0, 0, -turn * 0.84] }, 0);
      }
      for (const x of [-10.3, -4.25, 4.25, 10.3]) {
        b.tube([[x, ROAD, s * 1.24], [x, 5.02, s * 1.24], [x, 5.16, s * 1.17], [x, 5.23, s * 0.88]], [0.062, 0.043, 0.043, 0.04], OXIDE, {}, 5, 1);
        b.ball(0.083, C.butter, { at: [x, 5.21, s * 0.85], scale: [1, 0.8, 1.57] }, 5);
      }
      for (let i = 0; i < 4; i++) {
        const x = s * (i * 5.77 - 7.03);
        b.box(0.95, 0.25, 0.46, [C.butter, C.marble, C.teal, C.coral][i], { at: [x, ROAD, s * 0.67] });
        b.box(0.56, 0.18, 0.41, '#aecde2', { at: [x - s * 0.065, ROAD + 0.19, s * 0.67] }, 0.065);
      }
    }
  },
  solid: { w: 31, d: 8 },
} satisfies Model;
