import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const enamel = '#fffdf6';
const stripe = '#43465b';
const chrome = '#bbc3d1';
const nickel = '#888491';
const red = '#e46556';
const dolly = '#5c9aca';
const axis = 1.62;

function engine(b: Builder) {
  // F-1 combustion chamber and ribbed bell, with a dark interior.
  b.lathe([[0.327, 0], [0.362, 0], [0.36, 0.08], [0.26, 0.38], [0.14, 0.6], [0.19, 0.88], [0, 0.92]], nickel, {}, 16);
  b.lathe([[0, 0.55], [0.19, 0.42], [0.327, 0]], '#353344', {}, 16);
  for (const [r, y] of [[0.372, 0.026], [0.35, 0.145], [0.31, 0.269], [0.265, 0.39]]) {
    b.lathe([[r, y], [r - 0.03, y + 0.044]], '#d4c6b1', {}, 16);
  }
  b.ring(3, 0.18, () => b.tube([[0, 0.4, 0.099], [0, 0.68, 0.084], [0, 0.78, -0.04]], [0.031, 0.046, 0.048], C.bronze, {}, 5, 1));
}

// Thin panels which follow the curve of the tank, including the black roll markings.
function panel(b: Builder, r: number, y: number, h: number, wide: number, color: string, n = 6) {
  const arc = (a: number) => Array.from({ length: n + 1 }, (_, i) => {
    const angle = (i / n - 0.5) * wide;
    return [Math.sin(angle) * r, a, Math.cos(angle) * r] as const;
  });
  b.loft([arc(y), arc(y + h)], color);
}

function booster(b: Builder) {
  b.cyl(1, 1, 4.56, enamel, { at: [0, 0.88, 0] }, 24);
  engine(b);
  b.ring(4, 0.807, () => engine(b), Math.PI / 4);
  b.ring(4, 0, () => {
    panel(b, 1.012, 0.88, 1.62, Math.PI / 4, stripe);
    panel(b, 1.012, 5.02, 0.42, Math.PI / 4, stripe);
    // Fairings and the four swept stabilising fins between the roll marks.
    b.cyl(0.055, 0.31, 1.22, enamel, { at: [0, 0.81, 0.9] }, 10);
    b.prism([[0.81, 1.09], [1.62, 1.03], [1.02, 1.56], [0.8, 1.56]], 0.08, chrome, { at: [0.04, 0, 0], rot: [0, 0, Math.PI / 2] });
  }, Math.PI / 4);
  b.ring(2, 0, () => {
    // U, S, A run down the axis, as on the upright vehicle.
    for (const [i, letter] of ['U', 'S', 'A'].entries()) {
      const y = 2.65 - i * 0.36;
      const bar = (x: number, up: number, horizontal: boolean) => b.box(horizontal ? 0.23 : 0.054, horizontal ? 0.054 : 0.15, 0.036, red, { at: [x, y + up, 1] }, 0);
      if (letter !== 'U') { bar(0, 0.235, true); bar(0, 0.12, true); }
      if (letter !== 'A') bar(0, 0, true);
      bar(-0.09, 0.115, false);
      bar(0.09, 0.016, false);
      if (letter !== 'S') { bar(-0.09, 0.016, false); bar(0.09, 0.115, false); }
    }
    for (let i = 0; i < 7; i++) panel(b, 1.013, 3.74 + i * 0.082, 0.044, 0.79, red);
    b.group({ rot: [0, -0.22, 0] }, () => {
      panel(b, 1.025, 3.97, 0.306, 0.35, '#516997');
      for (const y of [4.035, 4.15]) {
        for (const t of [-0.1, 0, 0.1]) b.group({ rot: [0, t, 0] }, () => panel(b, 1.033, y, 0.051, 0.045, enamel, 1));
      }
    });
  });
  for (const y of [0.87, 2.99, 3.42, 5.39]) b.cyl(1.025, 1.025, 0.055, chrome, { at: [0, y, 0] }, 24);
}

function upperStages(b: Builder) {
  // The gaps in the Rocket Park display reveal the five smaller J-2s, then a single one.
  const tank = (r: number, base: number, h: number, color: string) => b.cyl(r, r, h, color, { at: [0, base, 0] }, 24);
  const bell = () => b.lathe([[0, 5.54], [0.227, 5.54], [0.236, 5.56], [0.11, 5.84], [0.14, 6.02]], nickel, {}, 10);
  bell();
  b.ring(4, 0.58, bell, Math.PI / 4);
  tank(1, 5.97, 2.63, enamel);
  b.ring(4, 0, () => panel(b, 1.014, 5.99, 0.39, Math.PI / 4, stripe), Math.PI / 4);
  b.ring(2, 0, () => {
    for (let i = 0; i < 7; i++) panel(b, 1.012, 6.92 + i * 0.083, 0.045, 0.137, stripe, 2);
    for (const y of [7.54, 7.71, 7.88]) panel(b, 1.012, y, 0.048, 1.13, '#ebe6df');
    panel(b, 0.694, 10.1, 0.22, 0.33, chrome, 3);
    panel(b, 0.705, 10.15, 0.13, 0.19, stripe, 3);
  });
  tank(1.015, 8.26, 0.35, '#f4b641');
  b.cyl(0.25, 0.46, 0.38, stripe, { at: [0, 8.61, 0] });
  b.cyl(0.68, 0.96, 0.56, enamel, { at: [0, 8.84, 0] }, 24);
  tank(0.68, 9.39, 1.48, enamel);
  tank(0.696, 9.43, 0.18, stripe);
  tank(0.694, 10.77, 0.15, stripe);
  b.cyl(0.408, 0.68, 0.89, enamel, { at: [0, 10.9, 0] }, 24);
  tank(0.415, 11.78, 0.72, '#b08b72');
  tank(0.426, 11.83, 0.085, chrome);
  b.cyl(0.11, 0.421, 0.44, enamel, { at: [0, 12.49, 0] }, 24);
  b.ring(4, 0.12, () => {
    b.tube([[0, 12.72, 0.16], [0, 13.39, -0.03]], [0.025, 0.019], chrome, {}, 5, 1);
    b.tube([[0, 12.84, 0.12], [0.09, 13.37, -0.12]], [0.016, 0.016], chrome, {}, 4, 1);
  });
  tank(0.138, 13.34, 0.72, enamel);
  b.cyl(0.015, 0.14, 0.31, red, { at: [0, 14.06, 0] }, 12);
}

function cradle(b: Builder, x: number, r: number, wheels = false) {
  const paint = wheels ? dolly : stripe;
  const y = wheels ? 0.28 : 0;
  b.box(0.39, 0.22, r * 2.42, paint, { at: [x, y, 0] }, 0);
  if (wheels) b.box(0.43, 0.09, r * 2.08, '#88c3e8', { at: [x, y + 0.14, 0] }, 0);
  for (const s of [-1, 1]) {
    b.tube([[x, y + 0.1, s * r * 1.1], [x, axis - 0.07, s * r * 0.97]], [0.12, 0.092], paint, {}, 6, 1);
    b.tube([[x, y + 0.1, s * r * 0.95], [x, axis - r * 0.77, s * r * 0.54]], [0.07, 0.07], paint, {}, 5, 1);
    if (wheels) {
      b.box(1.08, 0.16, 0.42, paint, { at: [x, 0.27, s * 0.95] }, 0);
      for (const dx of [-0.37, 0, 0.37]) {
        const at = [x + dx, 0.174, s * 1.01 - 0.12] as const;
        b.cyl(0.175, 0.175, 0.24, stripe, { at, rot: [Math.PI / 2, 0, 0] }, 10);
        b.cyl(0.102, 0.102, 0.27, chrome, { at: [at[0], at[1], at[2] - 0.015], rot: [Math.PI / 2, 0, 0] }, 8);
      }
    }
  }
}

export default {
  draw(b) {
    b.group({ at: [7.18, axis, 0], rot: [0, 0, Math.PI / 2] }, () => {
      booster(b);
      upperStages(b);
    });
    cradle(b, 5.94, 1, true);
    cradle(b, 2.22, 1, true);
    cradle(b, 0.38, 1);
    cradle(b, -1, 1);
    cradle(b, -3.1, 0.68);
    cradle(b, -5.14, 0.41);
    cradle(b, -6.28, 0.136);
  },
  solid: [{ x: 2.85, w: 8.65, d: 2.55 }, { x: -3.2, w: 3.5, d: 1.57 }, { x: -6, w: 2.2, d: 0.8 }],
} satisfies Model;
