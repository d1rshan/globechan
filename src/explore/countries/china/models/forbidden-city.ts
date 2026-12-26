import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const RED = '#d95941';
const PANEL = '#a83832';
const BEAM = '#277e7d';
const GLAZE = '#ffb637';
const RIDGE = '#ffdb68';
const STEP = '#efe9dc';
const JADE = '#86d4bc';

/** Swept hips of the Hall of Supreme Harmony. The lower roof stops at the upper storey. */
function roof(b: Builder, top: boolean) {
  const w = top ? 6.32 : 7.24;
  const d = top ? 3 : 3.74;
  const end = top ? 1 : 0.45;
  const rise = top ? 2.25 : 0.99;
  const eave = top ? 5.82 : 4.24;
  for (let side = 0; side < 4; side++) {
    const short = side % 2;
    b.group({ at: [0, eave, 0], rot: [0, side * Math.PI / 2, 0] }, () => {
      const point = (u: number, v: number, lift = 0) => [
        u * ((short ? d : w) - v * d),
        rise * (0.38 * v + 0.62 * v * v) + 0.52 * (1 - v) * u ** 6 + lift,
        (short ? w : d) - v * d,
      ] as const;
      const line = (v: number, lift: number) => Array.from({ length: 13 }, (_, i) => point(i / 6 - 1, v, lift));
      const rows = Array.from({ length: 5 }, (_, i) => i * end / 4);
      b.loft(rows.map((v) => line(v, 0)), GLAZE, {}, '#f29227');
      b.loft(rows.map((v) => line(v, -0.18)).reverse(), PANEL);
      b.loft([line(0, -0.18), line(0, -0.06), line(0, 0)], RIDGE);
      const tiles = short ? 7 : 15;
      for (let i = 1; i < tiles; i++) {
        b.tube(rows.map((v) => point(2 * i / tiles - 1, v)), [0.047, 0.034], '#ffc44d', {}, 4, 1);
      }
      b.tube(rows.map((v) => point(1, v, 0.04)), [0.14, 0.1], RIDGE, {}, 7, 1);
      for (const v of [0, 0.13, 0.26]) {
        b.ball(0.135, RIDGE, { at: point(1, v, 0.19), scale: [0.8, v ? 1.28 : 1.88, 1] }, 5);
      }
    });
  }
  if (top) {
    b.tube([[-3.62, 8.55, 0], [-3.26, 8.18, 0], [3.26, 8.18, 0], [3.62, 8.55, 0]], [0.1, 0.19, 0.19, 0.1], RIDGE, {}, 8);
    for (const s of [-1, 1]) b.ball(0.25, GLAZE, { at: [s * 3.34, 8.33, 0], scale: [1.05, 1.48, 0.8] }, 8);
  }
}

/** Lacquered screens behind the colonnade, gold bosses on the central pair of doors. */
function facade(b: Builder, bays: number) {
  const wide = bays * 1.24;
  b.box(wide + 0.68, 0.63, 0.62, BEAM, { at: [0, 3.62, 0.18] }, 0);
  b.box(wide + 0.68, 0.09, 0.7, JADE, { at: [0, 3.93, 0.18] }, 0);
  for (let i = 0; i < bays; i++) {
    const x = (i - (bays - 1) / 2) * 1.24;
    b.group({ at: [x, 1.54, 0] }, () => {
      b.box(1.08, 1.96, 0.07, PANEL, {}, 0);
      b.box(0.88, 0.23, 0.08, RED, { at: [0, 0.18, 0.035] }, 0);
      b.box(0.95, 1.1, 0.06, '#664146', { at: [0, 0.61, 0.04] }, 0);
      for (const u of [-1, 0, 1]) {
        b.box(0.055, 1.13, 0.05, RED, { at: [u * 0.25, 0.59, 0.08] }, 0);
        b.box(0.96, 0.05, 0.04, RED, { at: [0, 1.13 + u * 0.27, 0.08] }, 0);
      }
      b.box(0.59, 0.1, 0.08, C.butter, { at: [0, 2.19, 0.46] }, 0);
      if (x === 0) for (const s of [-1, 1]) b.ball(0.061, RIDGE, { at: [0.14 * s, 0.49, 0.1] }, 5);
    });
  }
  for (let i = 0; i < bays; i++) {
    const x = (i - bays / 2) * 1.24 - (i === 0 ? 0.34 : 0);
    b.group({ at: [x, 1.48, 0.34] }, () => {
      b.cyl(0.15, 0.17, 2.22, RED, {}, 8);
      b.cyl(0.22, 0.24, 0.21, STEP, {}, 8);
      b.cyl(0.18, 0.17, 0.09, C.gold, { at: [0, 1.92, 0] }, 8);
      b.box(0.49, 0.17, 0.45, JADE, { at: [0, 2.03, 0] }, 0);
    });
  }
}

function terrace(b: Builder) {
  for (let i = 0; i < 3; i++) {
    const w = 15.4 - i * 0.9;
    const d = 9.2 - i * 0.92;
    b.box(w, 0.48, d, i ? STEP : C.stone, { at: [0, i * 0.51, 0] }, 0.06);
    b.box(w + 0.12, 0.11, d + 0.12, C.marble, { at: [0, i * 0.51 + 0.4, 0] }, 0);
    for (const s of [-1, 1]) {
      const y = i * 0.51 + 0.5;
      const z = d / 2 - 0.12;
      for (const sign of [-1, 1]) {
        for (const [from, to] of [[2.12, 3.57], [5.44, w / 2 - 0.12]]) {
          for (const x of [from, to]) b.box(0.16, 0.35, 0.16, C.marble, { at: [x * sign, y, s * z] }, 0);
          b.box(to - from, 0.1, 0.12, C.marble, { at: [(from + to) * 0.5 * sign, y + 0.22, s * z] }, 0);
        }
      }
      const x = s * (w / 2 - 0.12);
      for (const dz of [-0.5, 0, 0.5]) b.box(0.16, 0.35, 0.16, C.marble, { at: [x, y, z * dz] }, 0);
      b.box(0.12, 0.1, 2 * z - 0.1, C.marble, { at: [x, y + 0.22, 0] }, 0);
    }
  }
  for (const s of [-1, 1]) for (const x of [-4.5, 0, 4.5]) {
    for (let i = 0; i < 9; i++) b.box(x ? 1.62 : 3.96, 1.53 - i * 0.17, 0.25, i % 2 ? STEP : C.marble, { at: [x, 0, s * (3.75 + i * 0.17)] }, 0);
    if (x) continue;
    b.box(0.87, 0.13, 2.19, C.stone, { at: [0, 0.82, s * 4.53], rot: [s * Math.PI / 4, 0, 0] }, 0);
  }
}

export default {
  draw(b) {
    terrace(b);
    b.box(11.16, 2.68, 3.72, RED, { at: [0, 1.5, 0] }, 0);
    b.box(11.4, 1.58, 4.38, RED, { at: [0, 4, 0] }, 0);
    b.box(11.46, 0.53, 4.46, BEAM, { at: [0, 5.39, 0] }, 0);
    for (let side = 0; side < 4; side++) {
      const short = side % 2;
      b.group({ rot: [0, side * Math.PI / 2, 0] }, () => {
        b.group({ at: [0, 0, short ? 5.58 : 1.86] }, () => facade(b, short ? 3 : 9));
        const n = short ? 3 : 9;
        for (let i = 0; i < n; i++) {
          b.box(0.91, 0.42, 0.08, PANEL, { at: [(i - (n - 1) / 2) * 1.24, 4.92, short ? 5.7 : 2.19] }, 0);
        }
      });
    }
    b.box(1.66, 0.84, 0.15, RIDGE, { at: [0, 3.22, 2.55] }, 0.04);
    b.box(1.5, 0.69, 0.11, C.ink, { at: [0, 3.29, 2.61] }, 0);
    for (const x of [-0.43, 0, 0.43]) b.box(0.19, 0.19, 0.08, C.butter, { at: [x, 3.51, 2.67], rot: [0, 0, 0.78] }, 0);
    roof(b, false);
    roof(b, true);
    for (const s of [-1, 1]) {
      b.lathe([[0.34, 0], [0.28, 0.14], [0.46, 0.33], [0.45, 0.63], [0.39, 0.71], [0.49, 0.79], [0.48, 0.86], [0, 0.8]], C.gold, { at: [s * 3.11, 1.53, 2.98] }, 12, C.bronzeDeep);
    }
  },
  solid: { w: 15.4, d: 10.36 },
} satisfies Model;
