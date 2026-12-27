import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

type Point = [number, number, number];
const bronze = '#73786d';
const shadow = '#584a40';
const iron = '#505464';
const wood = '#665752';
const end = Math.PI * 2;

type Section = readonly [height: number, radius: number, crack: number, opening: number];
// The gap meanders up from the rolled lip, narrowing into a hairline above the flare.
const skirt: Section[] = [
  [1.04, 1.63, 0.14, 0.024], [1.09, 1.75, 0.13, 0.028], [1.16, 1.77, 0.11, 0.027],
  [1.23, 1.73, 0.16, 0.028], [1.3, 1.66, 0.12, 0.022], [1.46, 1.49, 0.066, 0.026],
  [1.59, 1.37, 0.085, 0.033], [1.68, 1.3, 0.029, 0.036], [1.85, 1.22, -0.054, 0.032],
  [2.0, 1.16, -0.102, 0.027], [2.25, 1.09, -0.117, 0.023], [2.49, 1.05, -0.104, 0.018],
  [2.63, 1.03, -0.059, 0.01], [2.7, 1.025, -0.044, 0],
];
const crown: Section[] = [
  skirt[skirt.length - 1], [2.84, 1.015, -0.044, 0], [3, 1.008, -0.044, 0],
  [3.12, 0.997, -0.044, 0], [3.21, 0.95, -0.044, 0], [3.27, 0.84, -0.044, 0],
  [3.3, 0.63, -0.044, 0], [3.31, 0, -0.044, 0],
];

function rimPoint([y, radius, crack, gap]: Section, t: number, shift = 0): Point {
  const a = crack + gap + (end - gap * 2) * t;
  return [Math.sin(a) * (radius + shift), y, Math.cos(a) * (radius + shift)];
}

function soundBow(b: Builder) {
  const n = 52;
  const ring = (section: Section, shift = 0) => Array.from({ length: n + 1 }, (_, i) => rimPoint(section, i / n, shift));
  const inside = skirt.slice(0, 12).map((row) => ring(row, -0.18).reverse());
  b.loft(skirt.map((row) => ring(row)), bronze, {}, '#816447');
  b.loft(crown.map((row) => ring(row)), bronze, {}, '#8f806d');
  b.loft(inside, shadow);
  b.loft([ring(skirt[0], -0.18), ring(skirt[0])].reverse(), '#a68156');
  for (const side of [0, 1]) {
    b.loft(skirt.map((row) => {
      const seam = [rimPoint(row, side), rimPoint(row, side, -0.18)];
      return side ? seam.reverse() : seam;
    }), '#594539', {}, undefined, true);
  }

  for (const [y, radii, section, color] of [
    [1.175, 1.765, skirt[2], '#ae916d'], [1.527, 1.428, [0, 0, 0.075, 0.031], '#afa185'],
    [1.577, 1.385, [0, 0, 0.085, 0.033], '#9d9077'], [2.752, 1.022, crown[0], '#a29278'],
    [2.923, 1.013, crown[0], '#9e9078'], [3.084, 1, crown[0], '#9e9078'],
  ] as const) {
    const [, , crack, gap] = section;
    b.loft([
      ring([y - 0.018, radii + 0.003, crack, gap]),
      ring([y, radii + 0.021, crack, gap]),
      ring([y + 0.015, radii + 0.002, crack, gap]),
    ], color);
  }

  b.cyl(0.065, 0.07, 2.29, iron, { at: [0, 0.95, 0] }, 9);
  b.ball(0.16, '#5f554d', { at: [0, 1.13, 0], scale: [1, 1.35, 1] }, 9);
  // Spaced little impression strokes carry the scale and rhythm of the cast lettering around the shoulder.
  for (const [height, radius, count] of [[2.82, 1.02, 29], [2.997, 1.008, 31]] as const) {
    b.ring(count, radius, (i) => {
      if (i % 6 === 4) return;
      b.box(i % 3 === 0 ? 0.056 : 0.031, 0.045, 0.013, '#a89173', { at: [0, height + Math.sin(i) * 0.004, 0] }, 0);
    }, 0.04);
  }
  casterMark(b);
}

const letters = {
  A: [[0, 0, 0.5, 1], [0.5, 1, 1, 0], [0.2, 0.42, 0.8, 0.42]],
  D: [[0, 0, 0, 1], [0, 1, 0.73, 0.94], [0.73, 0.94, 1, 0.69], [1, 0.69, 1, 0.29], [1, 0.29, 0.73, 0.04], [0.73, 0.04, 0, 0]],
  N: [[0, 0, 0, 1], [0, 1, 1, 0], [1, 0, 1, 1]],
  O: [[0.18, 0, 0, 0.23], [0, 0.23, 0, 0.77], [0, 0.77, 0.18, 1], [0.18, 1, 0.82, 1], [0.82, 1, 1, 0.77], [1, 0.77, 1, 0.23], [1, 0.23, 0.82, 0], [0.82, 0, 0.18, 0]],
  P: [[0, 0, 0, 1], [0, 1, 0.8, 1], [0.8, 1, 1, 0.81], [1, 0.81, 0.84, 0.57], [0.84, 0.57, 0, 0.51]],
  S: [[0.95, 0.92, 0.19, 1], [0.19, 1, 0.02, 0.77], [0.02, 0.77, 0.91, 0.39], [0.91, 0.39, 0.94, 0.16], [0.94, 0.16, 0.74, 0], [0.74, 0, 0.02, 0.03]],
  T: [[0, 1, 1, 1], [0.5, 1, 0.5, 0]],
  W: [[0, 1, 0.22, 0], [0.22, 0, 0.5, 0.68], [0.5, 0.68, 0.78, 0], [0.78, 0, 1, 1]],
  ' ': [],
} as const;

function casterMark(b: Builder) {
  const mark = 'PASS AND STOW' as const;
  for (const [i, letter] of [...mark].entries()) {
    const angle = (i - (mark.length - 1) / 2) * 0.09;
    b.group({ at: [Math.sin(angle) * 1.05, 2.602, Math.cos(angle) * 1.05], rot: [0.075, angle, 0] }, () => {
      for (const [x, y, u, v] of letters[letter as keyof typeof letters]) {
        const a = (x - 0.5) * 0.061;
        const c = (u - 0.5) * 0.061;
        const thickness = 0.0046;
        b.sheet([[a, y * 0.092 - thickness, 0.005], [c, v * 0.092 - thickness, 0.005],
          [c + thickness, v * 0.092 + thickness, 0.005], [a + thickness, y * 0.092 + thickness, 0.005]],
        '#ad9677', [0, 0, 1]);
      }
    });
  }
}

function yoke(b: Builder) {
  // The squared elm rises over the shoulder ears and steps down at the two journals.
  const line = [[-1.91, 3.3], [-1.97, 3.44], [-1.94, 4.69], [-1.65, 4.74],
    [-0.39, 4.77], [-0.23, 4.83], [0.26, 4.83], [0.43, 4.77], [1.78, 4.77],
    [1.93, 4.72], [1.96, 3.42], [1.86, 3.33], [1.25, 3.33], [1.14, 3.63],
    [0.88, 3.72], [0.49, 3.84], [-0.57, 3.82], [-0.93, 3.71], [-1.17, 3.62], [-1.29, 3.33]] as const;
  b.prism(line.map(([x, y]) => [x, -y]), 0.55, wood, { at: [0, 0, -0.28], rot: [Math.PI / 2, 0, 0] });

  for (const face of [-1, 1]) {
    for (const [start, y, length] of [[-1.86, 4.59, 1.12], [-0.63, 4.43, 1.68], [0.7, 4.26, 1.14],
      [-1.86, 4.18, 0.89], [-1.8, 3.83, 0.66], [1.18, 3.74, 0.64], [-0.68, 4.62, 1.37]] as const) {
      const z = face * (face > 0 ? 0.275 : 0.285);
      b.tube([[start, y - 0.035, z], [start + length * 0.36, y, z], [start + length * 0.7, y - 0.025, z], [start + length, y + 0.021, z]],
        [0.004, 0.019, 0.012, 0.004], length > 1 ? '#796761' : '#574945', {}, 4, 1);
    }
    for (const s of [-1, 1]) {
      const z = face * 0.33;
      b.tube([[s * 0.63, 4.82, z], [s * 0.57, 4.38, z], [s * 0.43, 3.97, z], [s * 0.32, 3.61, z]],
        [0.054, 0.047, 0.054, 0.083], iron, {}, 7, 2);
      b.tube([[s * 0.33, 3.33, z * 0.85], [s * 0.39, 3.51, z], [s * 0.31, 3.65, z]],
        [0.14, 0.13, 0.11], '#6a625b', {}, 8, 2);
      b.ball(0.085, '#7a7380', { at: [s * 0.32, 3.62, z + face * 0.07], scale: [1, 1, 0.48] }, 7);
    }
  }
  for (const x of [-1.66, -1.2, -0.64, -0.19, 0.2, 0.64, 1.28, 1.72]) {
    const y = Math.abs(x) < 0.3 ? 4.82 : 4.74;
    b.box(0.21, 0.058, 0.24, '#706169', { at: [x, y, 0.03] }, 0);
    b.cyl(0.075, 0.08, 0.09, iron, { at: [x, y + 0.052, 0.03] }, 6);
  }

  for (const s of [-1, 1]) {
    b.cyl(0.31, 0.31, 0.16, '#796052', { at: [s * 1.93, 3.5, 0], rot: [0, 0, -s * Math.PI / 2] }, 18);
    b.cyl(0.135, 0.135, 0.29, '#767684', { at: [s * 2.01, 3.5, 0], rot: [0, 0, -s * Math.PI / 2] }, 12);
    b.cyl(0.16, 0.2, 3.34, iron, { at: [s * 2.22, 0.19, 0] }, 13);
    b.cyl(0.24, 0.29, 0.13, '#7b7778', { at: [s * 2.22, 0.18, 0] }, 13);
    b.cyl(0.195, 0.173, 0.19, '#777a83', { at: [s * 2.22, 3.38, 0] }, 13);
  }
}

export default {
  draw: (b) => {
    b.box(5.1, 0.13, 3.92, C.marbleShade, {}, 0.055);
    b.box(4.94, 0.105, 3.76, C.stone, { at: [0, 0.11, 0] }, 0.043);
    soundBow(b);
    yoke(b);
  },
  solid: { w: 5.08, d: 3.9 },
} satisfies Model;
