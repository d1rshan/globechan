import { smooth } from '../../../geometry';
import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { archBand, archLine } from '../../../kit/parts/arches';
import { bunting, pennant } from '../../../kit/parts/flags';
import { fair, hull } from '../../../kit/parts/hull';

const STEP = ['#f3dcb8', '#f8e8cc'];
const WALL = '#efc79c';
const MARIGOLD = ['#ffab4a', '#ffd066'];
/** Where the river starts, in front of the last step. */
const RIVER = 2.1;

/** A temple tower: ribs that rise and curl in to a ribbed crown, the way they do along the Ganges. */
function shikhara(b: Builder, x: number, z: number, y: number, w: number, h: number, color: string, foot: string): void {
  b.group({ at: [x, y, z] }, () => {
    b.box(w * 1.2, 0.16, w * 1.2, C.marble, {}, 0).box(w, w * 0.85, w, color, { at: [0, 0.14, 0] }, 0.05);
    b.box(w * 1.18, 0.12, w * 1.18, C.marble, { at: [0, w * 0.85 + 0.1, 0] }, 0);
    archBand(b, w * 0.62, w * 0.78, 0.07, 0.08, C.marble, { at: [0, 0.14, w / 2] }, 3);
    b.relief(archLine(w * 0.5, w * 0.7, 3), 0.03, '#a8705a', { at: [0, 0.14, w / 2] }, '#e9a06f');
    b.group({ at: [0, w * 0.85 + 0.2, 0] }, () => {
      const rise = (r: number, k: number) => [[r, 0], [r * 1.02, h * k * 0.22], [r * 0.84, h * k * 0.52], [r * 0.52, h * k * 0.8], [r * 0.2, h * k]] as const;
      b.lathe(rise(w * 0.6, 1), color, { rot: [0, Math.PI / 4, 0] }, 4, foot);
      // Round ribs on the sides, and small copies of the tower leaning on it.
      for (let i = 0; i < 4; i++)
        b.group({ rot: [0, (i * Math.PI) / 2, 0] }, () => {
          b.lathe(rise(w * 0.24, 0.94), color, { at: [0, 0, w * 0.2] }, 7, foot);
          b.lathe([[w * 0.2, 0], [w * 0.2, h * 0.14], [w * 0.1, h * 0.32], [0, h * 0.4]], foot, { at: [0, 0, w * 0.44] }, 6);
          b.ball(w * 0.055, C.gold, { at: [0, h * 0.41, w * 0.44] }, 5);
        });
      b.lathe([[w * 0.16, 0], [w * 0.3, w * 0.08], [w * 0.3, w * 0.16], [w * 0.14, w * 0.24]], C.marble, { at: [0, h * 0.96, 0] }, 10);
      b.lathe([[w * 0.1, 0], [w * 0.15, w * 0.1], [w * 0.05, w * 0.2], [w * 0.08, w * 0.27], [0, w * 0.42]], C.gold, { at: [0, h * 0.96 + w * 0.22, 0] }, 7);
    });
  });
}

/** A big palm-leaf parasol, tilted over its platform. */
function parasol(b: Builder, x: number, y: number, z: number, r: number, tilt: number, color: string): void {
  b.group({ at: [x, y, z] }, () => {
    b.box(r * 1.3, 0.2, r * 1.1, C.wood, {}, 0).box(r * 1.1, 0.06, r * 0.9, color, { at: [0, 0.19, 0] }, 0);
    b.group({ at: [0, 0.2, -0.1], rot: [Math.abs(tilt) * 0.5, 0, tilt] }, () => {
      b.cyl(0.05, 0.06, 1.75, C.woodDeep, {}, 5);
      b.lathe([[r, 0], [r * 1.02, 0.07], [r * 0.62, 0.34], [r * 0.2, 0.52], [0, 0.56]], '#f3dca6', { at: [0, 1.4, 0] }, 12, '#dcb777');
      b.lathe([[0, 0.42], [r * 0.98, 0.01]], '#c99d62', { at: [0, 1.4, 0] }, 12);
      b.lathe([[r * 0.72, 0.3], [r * 0.56, 0.41]], color, { at: [0, 1.4, 0] }, 12);
      b.ball(0.09, color, { at: [0, 1.98, 0] }, 6);
    });
  });
}

/** A clay lamp with its flame. */
function diya(b: Builder, x: number, y: number, z: number, s = 1): void {
  b.group({ at: [x, y, z], scale: s }, () => {
    b.lathe([[0.1, 0], [0.24, 0.12], [0.2, 0.13], [0, 0.08]], '#d98662', {}, 8);
    b.lathe([[0, 0.08], [0.09, 0.18], [0.05, 0.32], [0, 0.44]], '#ffb347', {}, 6, '#ffe58a');
  });
}

/** A rowing boat with pointed, raised ends, riding on the water. */
function boat(b: Builder, x: number, z: number, turn: number, color: string, foot: string, goods: () => void): void {
  b.group({ at: [x, 0.06, z], rot: [0, turn, 0] }, () => {
    const ribs = fair([[-1.5, 0.06, 0.66, 0.4], [-1, 0.38, 0.45, 0.02], [0, 0.52, 0.36, -0.06], [1, 0.38, 0.45, 0.02], [1.5, 0.06, 0.66, 0.4]].map(([d, w, top, keel]) => ({ z: d, w, top, keel })));
    b.group({ rot: [0, Math.PI / 2, 0] }, () => {
      hull(b, ribs, color, foot);
      for (const s of [-1, 1]) b.tube(ribs.filter((_, i) => i % 2 === 0).map((r) => [s * r.w, r.top, r.z] as const), [0.055], C.marble, {}, 5, 2);
    });
    b.prism([[-1.2, 0], [-0.85, 0.32], [0, 0.42], [0.85, 0.32], [1.2, 0], [0.85, -0.32], [0, -0.42], [-0.85, -0.32]], 0.1, C.wood, { at: [0, 0.06, 0] });
    for (const d of [-0.62, 0.62]) b.box(0.22, 0.06, 0.86, C.wood, { at: [d, 0.24, 0] }, 0);
    goods();
  });
}

/** A string of marigolds, hanging down in the middle. */
function garland(b: Builder, from: readonly [number, number, number], to: readonly [number, number, number], n: number, sag: number): void {
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const at = [0, 1, 2].map((k) => from[k] + (to[k] - from[k]) * t) as [number, number, number];
    at[1] -= sag * 4 * t * (1 - t);
    b.blob(0.13, MARIGOLD[i % 2], { at }, { detail: 0, lump: 0 });
  }
}

export default {
  draw: (b) => {
    // The river laps at the last step.
    const bank = (k: number) => smooth([[-4.3, RIVER - 0.6], [4.3, RIVER - 0.6], [4.75, 2.7], [4.2, 3.8], [1.8, 4], [-0.2, 3.85], [-2, 4.05], [-4.2, 3.75], [-4.75, 2.6]], true, 3).map(([x, y]) => [x * k, RIVER + (y - RIVER) * k] as const);
    b.prism(bank(1.02), 0.05, C.sand).prism(bank(0.965), 0.08, C.river).prism(bank(0.86), 0.1, '#bfe4f7');

    // Broad steps, with platforms let into them.
    const [n, rise, run] = [7, 0.27, 0.5];
    for (let i = 0; i < n; i++) b.box(9, rise * (n - i), run + 0.06, STEP[i % 2], { at: [0, 0, RIVER - 0.3 - (n - 1 - i) * run] }, 0);
    const top = rise * n;
    // The terrace the temples stand on, a retaining wall under it.
    b.box(9, top + 0.02, 2.8, '#f8e4c4', { at: [0, 0, -2.6] }, 0.06);
    b.box(9.12, 0.14, 0.26, C.marble, { at: [0, top - 0.06, -1.27] }, 0.03);
    // Round bastions at the ends, as along the real riverfront.
    for (const s of [-1, 1]) {
      b.cyl(0.72, 0.8, 1.62, WALL, { at: [s * 4, 0, 0.55] }, 12).cyl(0.82, 0.82, 0.14, C.marble, { at: [s * 4, 1.6, 0.55] }, 12);
      for (let k = 0; k < 3; k++) b.box(0.6, 0.08, 0.04, C.coral, { at: [s * 4, 0.45 + k * 0.4, 1.33 - k * 0.015] }, 0);
    }

    // The back: a painted wall with arches, so there's something to see from the town.
    for (let i = 0; i < 5; i++) {
      b.group({ at: [(2 - i) * 1.72, 0.06, -3.98], rot: [0, Math.PI, 0] }, () => {
        b.relief(archLine(1.15, 1.5, 3), 0.08, C.marble);
        b.relief(archLine(0.88, 1.28, 3), 0, i % 2 ? '#e79a77' : '#f0b98a', { at: [0, 0.04, 0.085] }, '#c97c5e');
      });
    }

    // Three temples of different heights.
    shikhara(b, -2.75, -2.75, top, 1.55, 2.7, '#f6bf94', '#e39a77');
    shikhara(b, 0.15, -2.8, top, 1.95, 4, '#ffb09a', '#e88774');
    shikhara(b, 2.95, -2.75, top, 1.45, 2.3, '#fbdc9a', '#eebb74');
    pennant(b, 5.6, C.tangerine, [-1.32, top, -3.6], 1.2);
    pennant(b, 4.6, '#ffc247', [3.9, top, -3.6], 1.1);
    bunting(b, [-1.32, top + 5.1, -3.6], [3.9, top + 4.2, -3.6], 11, 1.1, [C.tangerine, C.butter, C.coral, C.white], 0.34);

    parasol(b, -2.5, rise * 4, 0.3, 1.05, 0.14, C.coral);
    parasol(b, 2.35, rise * 5, -0.2, 1, -0.16, C.teal);
    parasol(b, -4, 1.72, 0.55, 0.78, 0.08, C.tangerine);
    parasol(b, 4, 1.72, 0.55, 0.78, -0.1, C.lilac);

    // Marigolds over the temple doors and along the terrace.
    garland(b, [-4.3, top + 0.5, -1.21], [-1.6, top + 0.5, -1.21], 9, 0.18);
    garland(b, [1.8, top + 0.5, -1.21], [4.3, top + 0.5, -1.21], 9, 0.18);
    for (const x of [-4.3, -1.6, 1.8, 4.3]) b.box(0.16, 0.6, 0.16, C.marble, { at: [x, top, -1.27] }, 0);

    // Lamps on the steps, and floating off on leaves.
    for (const [x, i] of [[-1, 6], [-0.35, 6], [0.35, 6], [1, 6], [-0.75, 3], [0.75, 3], [3.2, 6], [-3.3, 6]]) diya(b, x, rise * (n - i), RIVER - 0.28 - (n - 1 - i) * run, 1.1);
    for (const [x, z] of [[-0.55, 2.85], [0.65, 3.3], [0.15, 2.5]]) {
      b.cyl(0.26, 0.2, 0.05, C.leaf, { at: [x, 0.1, z] }, 8);
      b.ring(5, 0.17, (i) => b.blob(0.07, MARIGOLD[i % 2], { at: [x, 0.16, z] }, { detail: 0, lump: 0 }));
      diya(b, x, 0.13, z, 0.75);
    }

    boat(b, -2.75, 2.95, 0.12, '#8fc3e6', '#5f93bd', () => {
      b.blob(0.2, MARIGOLD[0], { at: [0, 0.32, 0.05] }).blob(0.17, MARIGOLD[1], { at: [0.2, 0.3, -0.16] }).blob(0.16, C.coral, { at: [-0.2, 0.3, -0.12] });
      b.cyl(0.03, 0.03, 1.7, C.woodDeep, { at: [0.75, 0.3, 0.3], rot: [0.25, 0, 1.25] }, 4);
    });
    boat(b, 2.8, 2.95, -0.16, '#f7ab95', '#d97a66', () => diya(b, 0, 0.14, 0, 1.1));
  },
  solid: { w: 9.4, d: 8, z: 0 },
} satisfies Model;
