import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const crust = '#dd9a4e';
const crustDeep = '#b97636';
const crumb = '#fbe8b8';
const flour = '#fdf3da';
const wall = '#f6e7cd';
const blue = '#5f8fb4';
const slate = '#8e98b8';

/** A baguette of length l lying along x, its middle at the origin of its own ground; scored and floured. */
function baguette(b: Builder, l: number, r: number): void {
  b.tube([[-l / 2, r, 0], [-l * 0.43, r, 0], [-l * 0.2, r * 1.02, 0], [l * 0.2, r * 1.02, 0], [l * 0.43, r, 0], [l / 2, r, 0]], [r * 0.3, r * 0.78, r, r, r * 0.78, r * 0.3], crust, {}, 7, 1, crustDeep);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * l * 0.19;
    const line = (dy: number): [number, number, number][] => [[x - l * 0.075, r * 1.65 + dy, r * 0.72], [x, r * 1.96 + dy, 0], [x + l * 0.075, r * 1.65 + dy, -r * 0.72]];
    b.tube(line(0), [r * 0.08, r * 0.3, r * 0.08], flour, {}, 4, 1);
  }
}

/** A crescent about 2s wide, curving back, ridged where the dough is rolled. */
function croissant(b: Builder, s: number): void {
  const radii = [0.05, 0.2, 0.17, 0.31, 0.26, 0.42, 0.26, 0.31, 0.17, 0.2, 0.05].map((r) => r * s);
  const at = (i: number): [number, number, number] => {
    const a = (i / 10 - 0.5) * 3.5;
    return [Math.sin(a) * s * 0.8, radii[5] * 0.9, (Math.cos(a) - 0.6) * s * 0.75];
  };
  b.tube(radii.map((_, i) => at(i)), radii, '#e6a650', {}, 8, 1, '#c4813a');
  // Golden seams between the rolls.
  for (const i of [2, 4, 6, 8]) {
    const [p, q] = [at(i - 0.12), at(i + 0.12)];
    b.tube([p, q], [radii[i] * 1.1, radii[i] * 1.1], '#f6c877', {}, 8, 1);
  }
}

/** A round wicker basket of baguettes standing on end. */
function basket(b: Builder, n: number, seed: number): void {
  b.lathe([[0, 0], [0.45, 0], [0.55, 0.35], [0.66, 0.85], [0.58, 0.85], [0.5, 0.7], [0, 0.7]], '#c9975f', {}, 12);
  for (const [r, y] of [[0.53, 0.25], [0.59, 0.53], [0.66, 0.87]] as const) b.torus(r, 0.06, '#b07f4d', { at: [0, y, 0], rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < n; i++) {
    const a = seed + (i / n) * Math.PI * 2;
    const [x, z] = [Math.sin(a), Math.cos(a)];
    // Upright, leaning out, scores turned to the front.
    b.group({ at: [x * 0.24, 1.55 + (i % 3) * 0.13, z * 0.24], rot: [z * 0.2, 0, -x * 0.22] }, () => {
      b.group({ rot: [Math.PI / 2, 0, 0] }, () => void b.group({ rot: [0, Math.PI / 2, 0], at: [0, -0.17, 0] }, () => baguette(b, 2.1, 0.17)));
    });
  }
}

function shop(b: Builder): void {
  b.box(4.6, 3.4, 1.5, wall, { at: [0, 0, -1] }, 0.1);
  b.box(4.75, 0.3, 1.65, '#cbbba3', { at: [0, 0, -1] }, 0).box(4.85, 0.22, 1.8, C.white, { at: [0, 3.35, -1] }, 0);
  // A grey mansard roof with a dormer, and a chimney.
  b.loft(
    [
      [[-2.35, 3.55, -0.15], [2.35, 3.55, -0.15], [2.35, 3.55, -1.85], [-2.35, 3.55, -1.85], [-2.35, 3.55, -0.15]],
      [[-1.95, 4.45, -0.5], [1.95, 4.45, -0.5], [1.95, 4.45, -1.5], [-1.95, 4.45, -1.5], [-1.95, 4.45, -0.5]],
    ],
    slate, {}, undefined, true,
  );
  b.box(4, 0.16, 1.1, '#a9b2cc', { at: [0, 4.42, -1] }, 0);
  b.box(0.45, 0.85, 0.45, C.terracotta, { at: [-1.45, 4.3, -1.1] }, 0).box(0.55, 0.14, 0.55, C.white, { at: [-1.45, 5.1, -1.1] }, 0);
  // The back and sides aren't blank: windows with shutters and flower boxes, and a back door.
  const window = (x: number, y: number, z: number, turn: number) =>
    b.group({ at: [x, y, z], rot: [0, turn, 0] }, () => {
      b.box(0.72, 0.88, 0.08, C.white, {}, 0).box(0.56, 0.72, 0.09, '#9ec7e0', { at: [0, 0.08, 0.01] }, 0);
      b.box(0.05, 0.72, 0.1, C.white, { at: [0, 0.08, 0.02] }, 0);
      for (const s of [-1, 1]) b.box(0.22, 0.88, 0.09, blue, { at: [s * 0.49, 0, 0] }, 0);
      b.box(0.82, 0.18, 0.2, C.woodDeep, { at: [0, -0.18, 0.1] }, 0);
      for (const [i, fx] of [-0.26, 0, 0.26].entries()) b.ball(0.13, i % 2 ? C.butter : C.coral, { at: [fx, 0.05, 0.12] }, 6);
    });
  window(-1.2, 2, -1.77, Math.PI);
  window(1.2, 2, -1.77, Math.PI);
  window(-2.32, 1.7, -1, -Math.PI / 2);
  window(2.32, 1.7, -1, Math.PI / 2);
  b.box(0.95, 1.9, 0.08, blue, { at: [0, 0.3, -1.76] }, 0).ball(0.07, C.gold, { at: [0.3, 1.2, -1.83] }, 7);
  // The shop front: a door, and a window with loaves on shelves.
  b.box(1.05, 2.45, 0.1, blue, { at: [-1.6, 0.05, -0.23] }, 0).box(0.72, 1.15, 0.05, '#bfe0f0', { at: [-1.6, 1.15, -0.17] }, 0);
  b.ball(0.08, C.gold, { at: [-1.24, 1, -0.14] }, 7);
  b.box(2.85, 1.75, 0.1, blue, { at: [0.6, 0.9, -0.23] }, 0).box(2.6, 1.5, 0.05, '#6c5a52', { at: [0.6, 1.02, -0.18] }, 0);
  for (const y of [1.55, 2.02]) {
    b.box(2.6, 0.06, 0.28, C.wood, { at: [0.6, y, -0.06] }, 0);
    for (let i = 0; i < 5; i++) {
      const x = -0.45 + i * 0.52;
      if (y > 1.8 || i % 2) b.ball(0.2, i % 2 ? crust : '#e8b168', { at: [x, y + 0.18, -0.04], scale: [1.1, 0.75, 0.6] }, 9).box(0.2, 0.03, 0.04, flour, { at: [x, y + 0.31, 0.04], rot: [0, 0, 0.5] }, 0);
    }
  }
}

function awning(b: Builder): void {
  const n = 9;
  const width = 4.7 / n;
  b.group({ at: [0, 3.22, -0.25], rot: [0.42, 0, 0] }, () => {
    for (let i = 0; i < n; i++) {
      const color = i % 2 ? C.white : C.coral;
      const x = (i - (n - 1) / 2) * width;
      b.box(width + 0.005, 0.12, 1.2, color, { at: [x, 0, 0.6] }, 0);
      b.group({ at: [x, 0.07, 1.2], rot: [-0.42, 0, 0] }, () => {
        b.box(width + 0.005, 0.16, 0.08, color, { at: [0, -0.15, 0] }, 0).cyl(width / 2, width / 2, 0.08, color, { at: [0, -0.14, -0.04], rot: [Math.PI / 2, 0, 0] }, 12);
      });
    }
  });
}

function counter(b: Builder): void {
  b.box(3.3, 0.92, 0.95, '#cda683', { at: [0, 0, 0.75] }, 0);
  for (let i = 0; i < 4; i++) b.box(0.68, 0.62, 0.05, C.wood, { at: [-1.17 + i * 0.78, 0.15, 1.23] }, 0);
  b.box(3.5, 0.14, 1.15, C.marble, { at: [0, 0.9, 0.77] }, 0);
  b.group({ at: [0, 1.04, 0.8] }, () => {
    b.box(1.6, 0.06, 0.9, '#8fb3cf', { at: [-0.85, -0.01, 0] }, 0);
    for (const [x, y, z, turn] of [[-1.22, 0.12, 0.14, 0.3], [-0.45, 0.12, 0.14, -0.3], [-0.84, 0.4, -0.24, 0]] as const) b.group({ at: [x, y, z], rot: [0.6, turn, 0] }, () => croissant(b, 0.46));
    // A loaf cut in two, so you see the soft inside.
    b.box(1.45, 0.07, 0.8, C.wood, { at: [0.78, 0, 0.02] }, 0);
    b.group({ at: [0.5, 0.07, -0.12], rot: [0, -0.85, 0] }, () => {
      b.tube([[-0.42, 0.24, 0], [-0.28, 0.27, 0], [0.22, 0.28, 0]], [0.1, 0.26, 0.28], crust, {}, 12, 2, crustDeep);
      b.cyl(0.235, 0.235, 0.03, crumb, { at: [0.245, 0.28, 0], rot: [0, 0, Math.PI / 2] }, 14);
      for (const [y, z, r] of [[0.33, 0.06, 0.045], [0.21, -0.08, 0.035], [0.26, 0.11, 0.025], [0.38, -0.07, 0.03]] as const) b.ball(r, '#e6c585', { at: [0.25, y, z], scale: [0.25, 1, 1] }, 6);
      for (const x of [-0.2, 0.04]) b.tube([[x - 0.08, 0.48, 0.16], [x, 0.56, 0], [x + 0.08, 0.48, -0.16]], [0.02, 0.06, 0.02], flour, {}, 5);
    });
    // The slice that came off, lying flat.
    b.group({ at: [1.18, 0.07, 0.12], rot: [0, -0.3, 0] }, () => {
      b.cyl(0.27, 0.28, 0.09, crust, {}, 14).cyl(0.22, 0.22, 0.02, crumb, { at: [0, 0.085, 0] }, 14);
      for (const [x, z] of [[0.07, 0.05], [-0.09, -0.03], [0.01, -0.1]] as const) b.cyl(0.03, 0.03, 0.012, '#e6c585', { at: [x, 0.095, z] }, 6);
    });
  });
}

function draw(b: Builder): void {
  b.box(5.6, 0.12, 3.9, '#e4d8c4', { at: [0, 0, 0] }, 0);
  shop(b);
  awning(b);
  counter(b);
  for (const [x, seed] of [[-2.25, 0.3], [2.25, 1]] as const) b.group({ at: [x, 0.1, 0.95] }, () => basket(b, 5, seed));
  // One giant loaf over the door for a sign, so you know the shop from across the square.
  for (const x of [-1.1, 1.1]) b.box(0.18, 0.7, 0.18, C.woodDeep, { at: [x, 4.45, -0.55] }, 0);
  b.group({ at: [0, 4.85, -0.55], rot: [0.35, 0, 0.12] }, () => baguette(b, 4.3, 0.42));
}

export default {
  draw,
  solid: [{ w: 4.8, d: 1.8, z: -1 }, { w: 3.5, d: 1.2, z: 0.77 }, { r: 0.65, x: -2.25, z: 0.95 }, { r: 0.65, x: 2.25, z: 0.95 }],
} satisfies Model;
