import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { hoopRing } from '../../../kit/parts/ring';

const WHITE = '#fffdf8';
const FOOT = '#dedcec';
const INK = '#4a5470';
const STEEL = '#aeb6cc';
const STEEL_DEEP = '#8f98b4';
const TOWER = '#f0907f';
const SMOKE = ['#fffaf4', '#f1edf7'];
const FOIL = '#f2c455';
const FOIL_DEEP = '#d99c3a';

/** A nozzle, wide end down, from its throat at y = 0. */
const nozzle = (b: Builder, r: number, x: number, y: number, z: number) =>
  b.lathe([[r * 0.8, -r * 1.3], [r, -r * 1.3], [r * 0.82, -r * 0.6], [r * 0.5, 0]], STEEL_DEEP, { at: [x, y, z] }, 10, INK);

/** The LVM3: a chunky core, a rounded nose wider than it, and a fat booster on either side. */
function launcher(b: Builder): void {
  nozzle(b, 0.42, -0.4, 0.05, 0);
  nozzle(b, 0.42, 0.4, 0.05, 0);
  b.cyl(0.92, 0.92, 7.3, WHITE, {}, 20);
  for (const [y, h, color] of [[0, 0.3, STEEL], [3.4, 0.12, STEEL], [5.35, 0.5, C.tangerine], [5.95, 0.14, INK], [6.9, 0.42, INK]] as const) b.cyl(0.94, 0.94, h, color, { at: [0, y, 0] }, 20);
  // The fairing: the lander is folded up in here.
  b.lathe([[0.92, 0], [1.16, 0.4], [1.2, 0.65], [1.2, 1.75], [1.08, 2.4], [0.8, 3], [0.42, 3.4], [0, 3.55]], WHITE, { at: [0, 7.3, 0] }, 20, FOOT);
  b.cyl(1.21, 1.21, 0.12, C.tangerine, { at: [0, 7.95, 0] }, 20);
  b.ball(0.13, C.tangerine, { at: [0, 10.86, 0] }, 7);
  // A round porthole-like badge with a moon on it.
  b.cyl(0.46, 0.46, 0.1, C.lilac, { at: [0, 8.7, 1.13], rot: [Math.PI / 2, 0, 0] }, 14);
  b.cyl(0.3, 0.3, 0.04, C.butter, { at: [0, 8.7, 1.22], rot: [Math.PI / 2, 0, 0] }, 12);
  b.cyl(0.25, 0.25, 0.03, C.lilac, { at: [0.13, 8.77, 1.245], rot: [Math.PI / 2, 0, 0] }, 12);
  // Its name on the core would be tiny: three stripes, saffron, white and green, stand for it.
  for (const [i, color] of [C.tangerine, WHITE, C.leafDeep].entries()) b.box(0.72, 0.2, 0.08, color, { at: [0, 4.75 - i * 0.2, 0.9] }, 0);
  b.ball(0.07, C.lilac, { at: [0, 4.65, 0.95], scale: [1, 1, 0.5] }, 6);

  for (const s of [-1, 1])
    b.group({ at: [s * 1.6, 0.1, 0] }, () => {
      nozzle(b, 0.5, 0, 0, 0);
      b.lathe([[0.62, 0], [0.7, 0.1], [0.7, 5.1], [0.6, 5.55], [0.34, 6.15], [0, 6.45]], WHITE, {}, 16, FOOT);
      for (const y of [0.12, 1.75, 3.35, 4.9]) b.cyl(0.72, 0.72, y === 4.9 ? 0.36 : 0.1, y === 4.9 ? C.tangerine : STEEL, { at: [0, y, 0] }, 16);
      b.ball(0.11, C.tangerine, { at: [0, 6.43, 0] }, 6);
      // Held to the core at two heights.
      for (const y of [1.2, 4.4]) b.box(0.4, 0.2, 0.34, INK, { at: [-s * 0.7, y, 0] }, 0);
    });
}

/** The launch tower behind: chunky posts, crossed braces, floors, and arms that hold the rocket. */
function tower(b: Builder): void {
  const [w, d, h] = [0.95, 0.75, 10.6];
  b.group({ at: [0, 0.45, -2.45] }, () => {
    for (const x of [-w, w]) for (const z of [-d, d]) b.box(0.22, h, 0.22, TOWER, { at: [x, 0, z] }, 0);
    for (let i = 0; i < 6; i++) {
      const y = 0.15 + i * 2.05;
      b.box(w * 2 + 0.5, 0.16, d * 2 + 0.5, i % 2 ? '#fbd0c4' : WHITE, { at: [0, y, 0] }, 0);
      if (i === 5) continue;
      const lean = Math.atan2(2.05, w * 2);
      const len = Math.hypot(2.05, w * 2);
      for (const z of [-d, d]) b.box(len, 0.11, 0.1, TOWER, { at: [0, y + 1.05, z], rot: [0, 0, i % 2 ? lean : -lean] }, 0);
      const side = Math.hypot(2.05, d * 2);
      for (const x of [-w, w]) b.box(0.1, 0.11, side, TOWER, { at: [x, y + 1.05, 0], rot: [i % 2 ? Math.atan2(2.05, d * 2) : -Math.atan2(2.05, d * 2), 0, 0] }, 0);
    }
    // A lift with a lit window, and the crane on top.
    b.box(0.8, 1.2, 0.7, C.butter, { at: [0, 4.5, 0] }, 0.05).box(0.5, 0.5, 0.04, WHITE, { at: [0, 4.9, -0.37] }, 0);
    b.box(1.6, 0.75, 1.3, C.lilac, { at: [0, h - 0.1, 0] }, 0.08);
    b.box(0.3, 0.3, 3, C.tangerine, { at: [0, h + 0.65, 0.5] }, 0.05).box(0.5, 0.45, 0.5, INK, { at: [0, h + 0.55, -0.9] }, 0.05);
    b.cyl(0.05, 0.05, 0.9, INK, { at: [0, h + 1.05, -0.4] }, 5).ball(0.16, C.coral, { at: [0, h + 2, -0.4] }, 8);
    // Working platforms that swing around the rocket: wide enough to show on both sides of it.
    for (const [y, reach, x] of [[3.3, 1.5, 2.75], [6.5, 1.5, 2.45], [8.4, 1.05, 1.75]] as const) {
      b.box(x * 2 + 0.3, 0.26, 0.34, TOWER, { at: [0, y, 0.95] }, 0);
      for (const s of [-1, 1]) {
        b.box(0.34, 0.26, reach, TOWER, { at: [s * x, y, 1.05 + reach / 2] }, 0);
        b.box(0.62, 0.12, reach + 0.3, WHITE, { at: [s * x, y + 0.24, 1 + reach / 2] }, 0);
        b.box(0.05, 0.3, reach + 0.3, C.butter, { at: [s * (x + 0.27), y + 0.34, 1 + reach / 2] }, 0);
      }
    }
  });
}

/** Vikram, the lander: golden foil, blue solar panels and four little legs. */
function lander(b: Builder): void {
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      b.tube([[x * 0.3, 0.55, z * 0.3], [x * 0.56, 0.34, z * 0.56], [x * 0.72, 0.06, z * 0.72]], [0.055, 0.05, 0.045], FOIL_DEEP, {}, 5, 1);
      b.cyl(0.13, 0.16, 0.08, STEEL, { at: [x * 0.72, 0, z * 0.72] }, 8);
    }
  nozzle(b, 0.15, 0, 0.42, 0);
  const plan = (k: number) => [[-0.34, 0.56], [0.34, 0.56], [0.56, 0.34], [0.56, -0.34], [0.34, -0.56], [-0.34, -0.56], [-0.56, -0.34], [-0.56, 0.34]].map(([x, z]) => [x * k, z * k] as const);
  b.prism(plan(1), 0.62, FOIL, { at: [0, 0.42, 0] }).prism(plan(1.08), 0.08, WHITE, { at: [0, 1.02, 0] });
  for (const s of [-1, 1]) {
    b.box(0.07, 0.62, 0.78, C.lilac, { at: [s * 0.63, 0.42, 0], rot: [0, 0, s * 0.16] }, 0);
    for (const z of [-0.13, 0.13]) b.box(0.08, 0.6, 0.03, '#b4c0ff', { at: [s * 0.638, 0.43, z], rot: [0, 0, s * 0.16] }, 0);
  }
  b.ball(0.29, FOIL, { at: [0, 1.14, -0.05], scale: [1, 0.95, 1] }, 10);
  b.cyl(0.02, 0.02, 0.5, STEEL, { at: [0.34, 1.08, -0.28] }, 4).ball(0.06, C.coral, { at: [0.34, 1.6, -0.28] }, 6);
  b.lathe([[0.03, 0], [0.18, 0.1], [0.16, 0.1], [0, 0.04]], WHITE, { at: [-0.34, 1.1, 0.24], rot: [0.7, -0.4, 0] }, 8);
  // A face, since it has always looked like it wants one.
  for (const x of [-0.14, 0.14]) b.ball(0.05, INK, { at: [x, 0.8, 0.56], scale: [1, 1.25, 0.5] }, 6);
  b.torus(0.05, 0.016, INK, { at: [0, 0.76, 0.565], rot: [0, 0, Math.PI] }, Math.PI);
}

/** Pragyan, the rover, just down the ramp. */
function rover(b: Builder): void {
  for (const s of [-1, 1]) {
    for (const z of [-0.26, 0, 0.26]) b.cyl(0.11, 0.11, 0.09, INK, { at: [s * 0.27 - 0.045, 0.11, z], rot: [0, 0, -Math.PI / 2] }, 8);
    b.box(0.04, 0.05, 0.56, STEEL, { at: [s * 0.23, 0.16, 0] }, 0);
  }
  b.box(0.42, 0.2, 0.56, FOIL, { at: [0, 0.18, 0] }, 0.04);
  b.box(0.04, 0.42, 0.52, C.lilac, { at: [0.2, 0.36, 0], rot: [0, 0, -0.25] }, 0);
  b.cyl(0.02, 0.02, 0.26, STEEL, { at: [-0.08, 0.36, 0.18] }, 4).box(0.22, 0.12, 0.12, WHITE, { at: [-0.08, 0.6, 0.18] }, 0.03);
  for (const x of [-0.13, -0.03]) b.ball(0.032, INK, { at: [x, 0.66, 0.245] }, 5);
}

export default {
  draw: (b) => {
    // The pad, with a pale rim and a hazard line.
    b.cyl(3.75, 3.95, 0.36, STEEL, {}, 28).cyl(3.6, 3.6, 0.1, '#e6e5f0', { at: [0, 0.32, 0] }, 28);
    b.ring(14, 3.3, (i) => b.box(0.5, 0.03, 0.26, i % 2 ? INK : C.butter, { at: [0, 0.415, 0] }, 0));
    b.box(3.2, 0.5, 1.9, STEEL_DEEP, { at: [0, 0.38, 0] }, 0.08).box(3.5, 0.18, 2.1, WHITE, { at: [0, 0.8, 0] }, 0.05);

    b.group({ at: [0, 1.6, 0] }, () => launcher(b));
    tower(b);

    // Steam rolling out from under it, low enough to see the rocket over: a few big soft billows, smaller ones at their feet.
    const billows = [[-1.85, 0.78, 1, 0.82], [-2.72, 0.66, 0.2, 0.7], [1.75, 0.72, 0.95, 0.74], [2.68, 0.7, -0.1, 0.76], [-0.62, 0.62, 1.5, 0.52]];
    billows.forEach(([x, y, z, r], i) => b.blob(r, SMOKE[i % 2], { at: [x, y, z], rot: [0, i * 1.3, 0], scale: [1.08, 0.9, 1] }, { foot: '#cfc9e4', seed: i, lump: 0.035, detail: 2 }));
    for (const [x, z, r] of [[-2.55, 1.25, 0.42], [-3.05, -0.5, 0.36], [-1.2, 1.95, 0.34], [2.95, -0.95, 0.4], [0.25, 1.55, 0.38], [1.05, 1.5, 0.4]]) b.ball(r, SMOKE[0], { at: [x, 0.42 + r * 0.55, z], scale: [1.1, 0.88, 1] }, 10);

    // A patch of moon at the front of the pad, with the lander and the rover on it.
    b.group({ at: [2.55, 0.36, 2.6] }, () => {
      b.lathe([[1.4, -0.36], [1.36, -0.1], [1.15, 0.08], [0, 0.12]], '#ececf5', {}, 18, '#c9c8dc');
      for (const [x, z, r] of [[-0.85, 0.55, 0.2], [0.95, 0.1, 0.17], [0.15, -0.95, 0.2]]) hoopRing(b, r, 0.07, '#d5d4e4', { at: [x, 0.08, z] }, 10);
      b.group({ at: [0.05, 0.1, -0.15], rot: [0, 0.35, 0], scale: 0.95 }, () => lander(b));
      b.group({ at: [-0.35, 0.09, 0.95], rot: [0, 0.75, 0], scale: 0.85 }, () => rover(b));
    });
  },
  solid: [{ r: 3.8 }, { x: 2.55, z: 2.6, r: 1.4 }],
} satisfies Model;
