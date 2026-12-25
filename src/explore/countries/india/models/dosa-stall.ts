import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { bowl, steam, tumbler } from '../../../kit/parts/food';
import { board, stall, stool } from '../../../kit/parts/stall';

const crisp = '#f6bb5d';
const toast = '#e6a045';

/**
 * One dosa for the whole street: a thin crisp pancake rolled into a long cone, open at one end with the
 * potato showing, a point at the other, with the browned lace a griddle leaves.
 */
function giant(b: Builder): void {
  const [mouth, tip] = [1.42, -1.48];
  const [start, turns] = [-0.4, Math.PI * 2 + 0.8];
  const radius = (u: number) => 0.43 - 0.36 * u ** 0.85;
  /** A point on it: `u` along from the mouth to the tip, `a` round it (0 is the front, more goes up). Lies on y = 0. */
  const on = (u: number, a: number, out = 0): [number, number, number] => {
    // Each turn lies over the last one, so the loose edge stands off a little.
    const r = radius(u) * (0.92 + (0.1 * (a - start)) / turns) + out;
    // Cut at a slant, so you look into it, and not quite straight.
    const x = mouth + (tip - mouth) * u - (1 - u) ** 6 * (0.17 * Math.sin(a) + 0.035 * Math.sin(a * 5));
    return [x, radius(u) + Math.sin(a) * r, Math.cos(a) * r];
  };
  const sheet = (from: number, to: number, color: string, out = 0, rows = 8, inside = true) =>
    b.loft(Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: 23 }, (_, j) => on(from + ((to - from) * i) / rows, start + (j / 22) * turns, out))), color, {}, undefined, inside);
  // Its inside shows only near the mouth.
  sheet(0, 0.4, '#f7c469', 0, 4);
  sheet(0.4, 1, '#f7c469', 0, 4, false);
  // Its thin rims: toasted at the mouth, pale along the loose edge.
  const around = Array.from({ length: 23 }, (_, j) => on(0, start + (j / 22) * turns));
  b.tube(around, [0.028, 0.028], '#d98d3f', {}, 4, 1);
  b.tube(Array.from({ length: 13 }, (_, i) => on(i / 12.4, start + turns + 0.09 * Math.sin(i * 1.7), 0.004)), [0.024, 0.022, 0.012], '#ffe3a4', {}, 5, 2);
  // The lace: rings of brown flecks, as the batter was swirled out from what is now the tip.
  const fleck = (u: number, a: number, long: number, wide: number, color: string, out: number) =>
    b.loft([-1, -0.6, 0, 0.6, 1].map((v) => [-1, 0, 1].map((k) => on(u + v * wide + k * k * 0.008, a + k * long * Math.sqrt(1.02 - v * v), out))), color);
  for (let ring = 0; ring < 9; ring++) {
    const u = 0.08 + ring * 0.095;
    const n = 7 - (ring >> 1);
    for (let i = 0; i < n; i++) {
      const wobble = Math.sin(ring * 5.3 + i * 2.9);
      const a = -0.75 + ((i + 0.5 + wobble * 0.22) / n) * 5.4;
      fleck(u + wobble * 0.014, a, (0.24 + 0.1 * Math.sin(i * 4.1 + ring)) * (1 + ring * 0.05), 0.02 + 0.008 * wobble, (i + ring) % 3 ? '#e49a45' : '#c97a35', 0.007);
      if (i % 2) fleck(u + 0.047, a + 0.3, 0.13, 0.011, '#ffe0a0', 0.006);
    }
  }
  // Potato, with mustard seeds, peas and a curry leaf, spilling out of the mouth.
  for (const [x, y, z, r, c] of [[-0.12, 0.3, 0, 0.26, C.butter], [0.02, 0.2, 0.14, 0.17, '#ffdf85'], [0.04, 0.22, -0.13, 0.16, C.butter], [0.13, 0.13, 0.02, 0.14, '#ffdf85']] as const) b.blob(r, c, { at: [mouth + x, y, z] }, { seed: r * 40, foot: '#f0a94a', lump: 0.07 });
  for (const [x, y, z, c] of [[0.14, 0.36, 0.1, C.leafDeep], [0.17, 0.32, -0.1, C.coral], [0.25, 0.2, 0.06, C.leafDeep], [0.2, 0.28, 0.2, '#6b5148'], [0.13, 0.42, -0.02, '#6b5148']] as const) b.ball(0.036, c, { at: [mouth + x, y, z] }, 5);
}

function goods(b: Builder): void {
  // Left: the griddle, with the next one sizzling.
  b.group({ at: [-1.38, 0, 0.2] }, () => {
    b.cyl(0.4, 0.44, 0.16, C.rockDeep, {}, 18).cyl(0.54, 0.5, 0.09, '#5c6478', { at: [0, 0.15, 0] }, 24);
    b.cyl(0.43, 0.43, 0.035, crisp, { at: [0, 0.235, 0] }, 22);
    for (const [r, c] of [[0.33, toast], [0.2, '#ffd083'], [0.09, toast]] as const) b.cyl(r, r, 0.012, c, { at: [0, 0.262 + (0.33 - r) * 0.05, 0] }, 16);
    b.tube([[0.24, 0.32, 0.18], [0.5, 0.42, 0.36], [0.72, 0.56, 0.5]], [0.028, 0.028, 0.035], C.woodDeep, {}, 6).box(0.24, 0.03, 0.2, C.rock, { at: [0.2, 0.28, 0.14], rot: [0, 0.6, 0.1] }, 0.01);
    steam(b, 0.66, { at: [-0.12, 0.42, -0.1] });
  });
  // The rest: the giant one on its banana leaf.
  b.group({ at: [0.58, 0.02, 0.16] }, () => {
    b.ball(1, C.leaf, { scale: [1.36, 0.035, 0.6], at: [0, 0.01, 0.02] }, 18).tube([[-1.34, 0.045, 0.02], [0, 0.06, 0.02], [1.38, 0.045, 0.02]], [0.02, 0.035, 0.03], C.leafLight, {}, 5);
    for (let i = 0; i < 7; i++) b.tube([[-1 + i * 0.32, 0.045, 0.06], [-0.9 + i * 0.32, 0.03, 0.5 - Math.abs(i - 3) * 0.045]], [0.012, 0.006], C.leafLight, {}, 4, 1);
    b.group({ at: [-0.03, 0.05, -0.17], rot: [0, -0.07, 0] }, () => giant(b));
  });
  bowl(b, 0.19, '#dcdfea', '#e0813f', { at: [0.02, 0.05, 0.6] });
  bowl(b, 0.19, '#dcdfea', '#fffaf0', { at: [0.46, 0.05, 0.63] });
  bowl(b, 0.16, '#dcdfea', '#a5d290', { at: [0.86, 0.05, 0.62] });
  for (const [x, z] of [[0.04, 0.62], [-0.04, 0.56], [0.48, 0.65], [0.42, 0.6]] as const) b.ball(0.026, x > 0.3 ? C.leafDeep : C.leafLight, { at: [x, 0.2, z], scale: [1.4, 0.6, 1] }, 5);
  tumbler(b, 0.3, '#e9c7a0', { at: [1.38, 0, 0.62] });
  tumbler(b, 0.3, '#e9c7a0', { at: [1.72, 0, 0.5] });
}

export default {
  draw: (b) => {
    stall(b, C.tangerine, () => goods(b), C.teal);
    stool(b, C.coral, [-1.6, 0, 1.2]);
    board(b, () => {
      // A dosa and two bowls in chalk, and what they cost.
      b.tube([[-0.24, 0.2, 0], [0.22, 0.26, 0]], [0.012, 0.075], C.butter, {}, 7, 1);
      for (const x of [-0.11, 0.11]) b.ball(0.055, C.white, { at: [x, 0.07, 0], scale: [1, 0.7, 0.4] }, 8);
      for (const [y, w] of [[-0.09, 0.42], [-0.19, 0.3], [-0.29, 0.38]] as const) b.box(w, 0.03, 0.015, y > -0.1 ? C.coral : C.white, { at: [0, y, 0] }, 0);
    }, [1.6, 0, 1.15], -0.18);
  },
  solid: [{ w: 4.1, d: 2, z: -0.1 }, { r: 0.3, x: -1.6, z: 1.2 }, { w: 0.8, d: 0.6, x: 1.6, z: 1.05 }],
} satisfies Model;
