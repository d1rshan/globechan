import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const ASH = '#b2a697';
const BRICK = '#d4c7b2';
const TRIM = '#f4e5ca';
const TILE = '#577584';
const DEEP = '#5c5357';
const SPAN = 12;

/** The paving follows the skyline, dipping between towers and curling round the hills. */
function ridge(x: number) {
  const turn = (x * Math.PI) / SPAN;
  return { y: 4.2 + 1.07 * Math.cos(2 * turn) + 0.48 * Math.sin(turn) + 0.72 * Math.cos(turn) - 0.081 * x, z: 1.6 * Math.cos(turn) + 0.85 * Math.sin(2 * turn) };
}

function curtains(b: Builder): void {
  const xs = Array.from({ length: 49 }, (_, i) => (i - 24) / 2);
  type Point = readonly [number, number, number];
  for (const s of [-1, 1]) {
    const run = s > 0 ? xs : [...xs].reverse();
    // Viewed from outside, go left to right and then upwards.
    const course = (offset: number, lift: number, ground = false) => run.map((x): Point => {
      const { y, z } = ridge(x);
      return [x, ground ? -0.08 : y + lift, z + s * offset];
    });
    b.loft([course(1.49, 0, true), course(1.23, 0)], BRICK, {}, ASH);
    b.loft([course(1.24, -0.14), course(1.31, -0.08), course(1.31, 0.03), course(1.21, 0.09)], TRIM);
    b.loft([course(1.21, 0), course(1.21, 0.52), course(1.19, 0.57), course(0.96, 0.57), course(0.93, 0.52), course(0.93, 0)], BRICK);
    for (let i = -14; i <= 14; i++) {
      const x = i * 0.74;
      if (Math.abs(x) < 2.2 || Math.abs(x) > 10.1) continue;
      const { y, z } = ridge(x);
      const slope = (ridge(x + 0.25).y - ridge(x - 0.25).y) * 2;
      const bend = (ridge(x + 0.25).z - ridge(x - 0.25).z) * 2;
      b.group({ at: [x, y + 0.29, z + s * 1.07], rot: [0, -Math.atan(bend), 0] }, () => {
        b.box(0.49, 0.77, 0.32, BRICK, {}, 0);
        b.box(0.53, 0.11, 0.36, TRIM, { at: [0, 0.7, 0], rot: [0, 0, slope * 0.25] }, 0);
        b.box(0.13, 0.17, 0.02, ASH, { at: [0, 0.45, s * 0.16] }, 0);
      });
    }
  }
  b.loft(xs.map((x) => {
    const { y, z } = ridge(x);
    return [[x, y, z - 1.2], [x, y, z + 1.2]];
  }), '#b29c88');
}

function arch(b: Builder, w: number, h: number) {
  const line = (r: number): [number, number][] => [[r, 0], ...Array.from({ length: 9 }, (_, i): [number, number] =>
    [r * Math.cos(i * Math.PI / 8), h - w / 2 + r * Math.sin(i * Math.PI / 8)]), [-r, 0]];
  b.relief(line(w / 2), 0.04, TRIM);
  b.relief(line(w / 2 - 0.095), 0, DEEP, { at: [0, 0, 0.05] }, '#887161');
}

function tower(b: Builder, x: number) {
  const { y, z } = ridge(x);
  const center = x === 0;
  const w = center ? 4.65 : 3.86;
  b.group({ at: [x, 0, z] }, () => {
    b.box(w, y, w, ASH, {}, 0.15);
    b.box(w + 0.16, 0.21, w + 0.16, TRIM, { at: [0, y - 0.2, 0] }, 0.05);
    b.box(w - 0.17, 2.06, w - 0.17, BRICK, { at: [0, y, 0] });
    b.box(w + 0.08, 0.22, w + 0.08, TRIM, { at: [0, y + 1.92, 0] }, 0.06);
    b.ring(4, w / 2, (side) => {
      for (const i of [-1, 0, 1]) {
        const door = !i && side % 2 === 1;
        b.group({ at: [i * w * 0.28, y + (door ? 0 : 0.5), -0.1] }, () => arch(b, door ? 1 : 0.74, door ? 1.72 : 1.14));
      }
      b.box(w - 0.3, 0.33, 0.32, BRICK, { at: [0, y + 2.1, -0.15] }, 0);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5 - 0.5) * (w - 0.32);
        b.box(0.47, 0.44, 0.36, BRICK, { at: [a, y + 2.38, -0.15] }, 0);
        b.box(0.53, 0.09, 0.42, TRIM, { at: [a, y + 2.78, -0.15] }, 0);
      }
      for (const s of [-1, 1]) {
        for (const [dx, dy] of [[0, 0], [0.44, 0], [0.26, 0.24], [0.58, 1.12]]) {
          b.box(0.4, 0.18, 0.05, dy ? '#c6b6a1' : BRICK, { at: [s * (w / 2 - 0.48 - dx), y - 1.86 + dy, 0] }, 0);
        }
      }
    });
    if (!center) return;
    for (const s of [-1, 1]) {
      b.group({ at: [0, y - 2.88, s * (w / 2 - 0.01)], rot: [0, s > 0 ? 0 : Math.PI, 0] }, () => {
        arch(b, 1.52, 2.38);
        for (let i = 0; i < 12; i++) {
          b.box(1.82, y - 2.82 - i * 0.27, 0.38, i % 2 ? BRICK : '#c4b7a0', { at: [0, 2.84 - y, 0.15 + i * 0.21] }, 0);
        }
      });
    }
    // A little tiled shelter stands above the central battlements.
    b.box(2.8, 1.46, 2.32, '#d5b89b', { at: [0, y + 2.1, 0] }, 0.07);
    for (const s of [-1, 1]) {
      b.group({ at: [0, y + 2.3, s * 1.15], rot: [0, s > 0 ? 0 : Math.PI, 0] }, () => arch(b, 0.86, 1.14));
      b.box(3.65, 0.2, 1.87, TILE, { at: [0, y + 3.91, s * 0.8], rot: [s * 0.47, 0, 0] }, 0.06);
      b.relief([[-1.28, 0], [0, 0.82], [1.28, 0]], 0.14, BRICK, { at: [s * 1.28, y + 3.48, 0], rot: [0, s * Math.PI / 2, 0] });
    }
    for (const s of [-1, 1]) {
      for (let i = -5; i <= 5; i++) {
        b.tube([[i * 0.33, y + 4.48, 0], [i * 0.33, y + 3.66, 1.64 * s]], [0.072, 0.072], '#7796a4', {}, 5, 1);
      }
    }
    b.tube([[-1.99, y + 4.63, 0], [-1.64, y + 4.44, 0], [1.64, y + 4.44, 0], [1.99, y + 4.63, 0]], [0.12, 0.16, 0.16, 0.12], C.ink);
  });
}

export default {
  draw(b) {
    curtains(b);
    for (const x of [-SPAN, 0, SPAN]) tower(b, x);
    // Overlapping green ridges keep the wall's foundations buried even in the valleys.
    for (let i = -4; i <= 4; i++) {
      const x = i * 3;
      const { y, z } = ridge(x);
      const h = y * 0.68;
      b.blob(1, i % 2 ? C.leaf : '#81c38c', { at: [x, -0.1, z], scale: [4.22, h, i ? 4.15 : 3.38] }, { foot: '#519e81', lump: 0.045, seed: i, detail: 2 });
      for (const s of [-1, 1]) {
        const a = x + Math.sin(i * 4 + s);
        for (const [dx, dz, r] of [[0, 0, 0.92], [-0.89, -0.3, 0.66], [0.75, 0.37, 0.55]]) {
          b.blob(r, dz ? '#80c181' : '#519e78', { at: [a + dx + (i ? 0 : 1.13), Math.min(r, h * 0.32), z + s * ((i ? 3.34 : 2.66) + dz)], scale: [1.28, 1.45, 1.12] }, { foot: '#488766', seed: x + dx });
        }
      }
    }
  },
  solid: Array.from({ length: 9 }, (_, i) => {
    const x = (i - 4) * 3;
    return { x, z: ridge(x).z, r: x ? 4.18 : 4.8 };
  }),
} satisfies Model;
