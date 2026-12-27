import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const NOODLE = '#f9df92';
const NOODLE_DEEP = '#efc968';
const RED = '#e8604c';
const NAVY = '#6f8fd0';
const BOWL = '#fdfbf5';

type V3 = readonly [number, number, number];
const cross = (a: V3, c: V3): V3 => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** A flat, wide noodle along a path; `side` is roughly the way it is wide. */
function noodle(b: Builder, path: readonly V3[], side: V3, color: string, w: number, thick: number, closed = true): void {
  const ring = [[1, -1], [1, 1], [-1, 1], [-1, -1], ...(closed ? [[1, -1]] : [])];
  b.loft(
    path.map((p, i) => {
      const [a, c] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]];
      const along = unit([c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
      const up = unit(cross(along, side));
      const across = unit(cross(up, along));
      return ring.map(([x, y]): V3 => [0, 1, 2].map((k) => p[k] + across[k] * x * w + up[k] * y * thick) as unknown as V3);
    }),
    color,
  );
}

/** The bowl stands tipped towards you, as in a shop window. */
const TIP = 0.24;
const BROTH = 1.3;

function bowl(b: Builder): void {
  b.cyl(1.22, 1.3, 0.6, C.woodDeep, { at: [0, -0.6, 0] }, 24);
  b.lathe([[0, 0], [1.02, 0], [1.05, 0.2], [1.55, 0.38], [2.02, 0.86], [2.27, 1.5], [2.31, 1.62], [2.22, 1.67], [2.12, 1.54], [1.98, 1.2]], BOWL, {}, 34);
  b.lathe([[2.07, 0.93], [2.27, 1.44]], RED, {}, 34);
  b.lathe([[1.08, 0.215], [1.13, 0.235]], RED, {}, 28);
  const square = (r: number): [number, number][] => [[-r, -r], [r, -r], [r, r], [-r, r]];
  b.ring(18, 2.165, () => void b.group({ at: [0, 1.185, 0.025], rot: [0.37, 0, 0] }, () => void b.relief(square(0.16), 0.03, '#fff1e4').relief(square(0.075), 0, RED, { at: [0, 0, 0.036] })));
  b.lathe([[2.08, BROTH], [1.2, BROTH + 0.02], [0, BROTH + 0.02]], '#dda05c', {}, 36);
  // Beads of oil on the broth.
  for (const [x, z, r] of [[-0.55, 1.68, 0.15], [0.42, 1.76, 0.1], [1.72, 0.55, 0.12], [-1.78, 0.35, 0.13]] as const) b.cyl(r, r, 0.02, '#f0be78', { at: [x, BROTH + 0.012, z] }, 8);
}

/** Loops of noodles lying in the broth. */
function nest(b: Builder): void {
  const loops = [[-0.75, 0.75, 0.75, 0.2], [0.7, 0.85, 0.7, 1.7], [0, 0.55, 0.95, 3.1], [-1.05, -0.45, 0.72, 4.4], [1.05, -0.4, 0.72, 5.3], [0.1, -0.95, 0.85, 0.9], [0.45, 0.05, 1, 5]] as const;
  for (const [i, [x, z, r, from]] of loops.entries())
    for (const lane of i % 3 ? [0] : [0, 1]) {
      const path = Array.from({ length: 17 }, (_, k): V3 => {
        const a = from + (k / 16) * 4.3;
        const d = r - lane * 0.2 + 0.055 * Math.sin(k * 1.9 + i);
        return [x + Math.cos(a) * d, BROTH + 0.05 + 0.11 * Math.sin((k / 16) * Math.PI) + (i % 3) * 0.035 + 0.04 * Math.sin(k * 1.9 + lane), z + Math.sin(a) * d];
      });
      noodle(b, path, [Math.cos(from), 0, Math.sin(from)], (i + lane) % 3 ? NOODLE : NOODLE_DEEP, 0.085, 0.05);
    }
}

/** A slab of simmered pork: fat along its edge and in a line through it. */
function pork(b: Builder, turn: number, tilt: number): void {
  b.group({ rot: [0, turn, 0] }, () =>
    void b.group({ at: [0, BROTH + 0.2, 1.3], rot: [tilt, 0.06, 0] }, () => {
      b.box(0.98, 0.17, 1.02, '#dba38b', {}, 0.08);
      b.box(1.0, 0.19, 0.2, '#fbe9d8', { at: [0, -0.01, 0.42] }, 0);
      b.box(0.9, 0.03, 0.12, '#f7dccb', { at: [0.02, 0.155, 0.1], rot: [0, 0.07, 0] }, 0);
      b.box(0.8, 0.03, 0.06, '#c98a74', { at: [-0.04, 0.155, -0.18], rot: [0, -0.08, 0] }, 0);
    }));
}

function toppings(b: Builder): void {
  for (const [turn, tilt] of [[0.5, 0.17], [1.38, 0.15], [2.3, 0.02], [-1.5, 0.16]] as const) pork(b, turn, tilt);
  // Fish cake with its pink swirl, standing against the pork.
  for (const [x, z, t] of [[-0.42, 1.38, 0.1], [-1.17, 0.92, -0.6]] as const)
    b.group({ at: [x, BROTH + 0.2, z], rot: [0.55, t, 0] }, () => {
      b.prism(Array.from({ length: 24 }, (_, i) => [Math.sin(i * 0.2618) * (0.4 + (i % 3 ? 0.05 : -0.02)), Math.cos(i * 0.2618) * (0.4 + (i % 3 ? 0.05 : -0.02))] as const), 0.13, C.white);
      const swirl = Array.from({ length: 8 }, (_, i): V3 => [Math.cos(i * 1.15) * (0.05 + i * 0.03), 0.135, Math.sin(i * 1.15) * (0.05 + i * 0.03)]);
      b.tube(swirl, [0.03, 0.045, 0.035], '#f28fa5', {}, 4, 2);
    });
  // Bamboo shoots.
  for (const [i, t] of [-2.25, -2.45, -2.62].entries()) b.box(0.2, 0.13, 0.95, i % 2 ? '#e3b873' : '#d5a35d', { at: [Math.sin(t) * 1.4, BROTH + 0.18 + i * 0.03, Math.cos(t) * 1.4], rot: [0.05, t + 0.25, 0] }, 0);
  // A heap of spring onion.
  for (let i = 0; i < 12; i++) {
    const [a, d] = [i * 2.4, 0.16 * Math.sqrt(i)];
    b.group({ at: [0.32 + Math.cos(a) * d, BROTH + 0.52 - d * 0.32, 0.72 + Math.sin(a) * d], rot: [0.5 * Math.sin(i * 3), a, 0.5 * Math.cos(i * 2)] }, () => {
      b.lathe([[0.13, 0], [0.15, 0.08], [0.09, 0.09], [0.08, 0.02]], i % 3 ? '#9fd48a' : '#74bb78', {}, 7);
    });
  }
}

/** Where the chopsticks hold the noodles. */
const LIFT = 5.05;

/** Lifted out of the bowl: a curtain of wavy noodles hanging over the chopsticks, which they hold up. */
function curtain(b: Builder): void {
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.195;
    const long = [0, 0.18, 0.05, 0.22, 0.1, 0.02, 0.2, 0.08][i];
    const wavy = (y: number, z: number): V3 => {
      const free = Math.min(1, (LIFT - y) * 1.6);
      return [x * (1 - 0.18 * free) + 0.075 * free * Math.sin(y * 5.4 + i * 1.3), y, z + 0.1 * free * Math.sin(y * 5.9 + i * 0.7)];
    };
    const [low, n] = [1.95 - long * 0.5, 12];
    const front = Array.from({ length: n }, (_, k) => wavy(low + ((LIFT - low) * k) / n, 0.2 + 0.1 * (1 - k / n)));
    const behind = Array.from({ length: n }, (_, k) => wavy(LIFT - ((LIFT - low) * (k + 1)) / n, -0.2 - (0.08 * k) / n));
    noodle(b, [...front, [x, LIFT + 0.07, 0.17], [x, LIFT + 0.16, 0], [x, LIFT + 0.07, -0.17], ...behind], [1, 0, 0], i % 3 === 1 ? NOODLE_DEEP : NOODLE, 0.082, 0.04);
  }
  for (const [z, up] of [[-0.075, 0], [0.085, 0.03]] as const)
    b.tube([[-1.05, LIFT - 0.2 + up, z], [0.4, LIFT + 0.02 + up, z * 1.1], [2.9, LIFT + 0.5 + up, z * 3.6]], [0.055, 0.075, 0.1], '#c65b4c', {}, 7, 1).tube([[2.45, LIFT + 0.415 + up, z * 3.15], [2.62, LIFT + 0.447 + up, z * 3.3]], [0.107, 0.108], C.gold, {}, 7, 1);
}

function spoon(b: Builder): void {
  b.group({ at: [-1.85, 1.62, -0.72], rot: [-0.36, -1.9, 0] }, () => {
    b.lathe([[0, 0], [0.24, 0.03], [0.36, 0.2], [0.33, 0.21], [0.2, 0.09], [0, 0.07]], '#f4f1f4', { at: [0, -0.2, -0.45], scale: [0.85, 1, 1.15] }, 14);
    b.tube([[0, -0.08, -0.12], [0, 0.06, 0.25], [0, 0.2, 0.55], [0, 0.32, 0.8]], [0.13, 0.095, 0.1, 0.12], '#f4f1f4', { scale: [1.25, 1, 1] }, 7, 2);
  });
}

function table(b: Builder): void {
  b.box(5.4, 0.36, 4, C.woodDeep, { at: [0, 0, -0.1] }, 0);
  for (let i = 0; i < 4; i++) b.box(5.9, 0.24, 1.1, i % 2 ? '#d0a683' : '#c89b78', { at: [0, 0.34, (i - 1.5) * 1.105 - 0.05] }, 0.06);
  b.box(4.5, 0.1, 3.7, '#a9483f', { at: [0, 0.55, 0.05] }, 0).box(4.2, 0.04, 3.4, '#c25a4d', { at: [0, 0.63, 0.05] }, 0);
}

/** The shop behind: a short curtain with a bowl on it, seen from both sides, and a stove for cold mornings. */
function shop(b: Builder): void {
  const z = -2.5;
  for (const s of [-1, 1]) b.cyl(0.11, 0.13, 3.75, C.woodDeep, { at: [s * 2.65, 0, z] }, 8).box(0.5, 0.2, 0.7, C.wood, { at: [s * 2.65, 0, z] }, 0);
  b.cyl(0.075, 0.075, 5.9, C.wood, { at: [2.95, 3.55, z], rot: [0, 0, Math.PI / 2] }, 8);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 1.28;
    b.box(1.22, 1.3, 0.07, i % 2 ? '#7f9cd9' : NAVY, { at: [x, 2.2 - (i % 2) * 0.05, z] }, 0);
    for (const e of [-0.35, 0.35]) b.box(0.16, 0.24, 0.22, i % 2 ? '#7f9cd9' : NAVY, { at: [x + e, 3.44, z] }, 0);
  }
  for (const s of [-1, 1])
    b.group({ at: [0, 2.72, z + s * 0.035], rot: [0, s > 0 ? 0 : Math.PI, 0] }, () => {
      b.relief([[-0.62, 0.06], [0.62, 0.06], [0.5, -0.22], [0.26, -0.4], [-0.26, -0.4], [-0.5, -0.22]], 0.03, BOWL);
      for (const x of [-0.28, 0, 0.28]) b.tube([[x, 0.14, 0.02], [x + 0.07, 0.26, 0.02], [x - 0.05, 0.38, 0.02], [x + 0.03, 0.5, 0.02]], [0.04, 0.045, 0.02], BOWL, {}, 4, 1);
    });
  // A bench along the back, with the stove, its kettle and a crate.
  b.group({ at: [1.5, 0, z - 0.35] }, () => {
    b.lathe([[0.42, 0], [0.42, 0.12], [0.33, 0.16], [0.33, 0.62], [0.38, 0.66], [0.34, 0.74], [0, 0.76]], '#e9dfcd', {}, 14);
    b.lathe([[0.34, 0.26], [0.36, 0.4], [0.34, 0.52]], '#ffa65a', {}, 14);
    b.lathe([[0.2, 0.76], [0.27, 0.86], [0.23, 1.04], [0.08, 1.12], [0, 1.18]], C.rock, {}, 12).tube([[0.2, 0.88, 0], [0.34, 0.98, 0], [0.4, 1.08, 0]], [0.05, 0.035], C.rock, {}, 5, 1);
    b.tube([[-0.18, 1.02, 0], [-0.14, 1.28, 0], [0.14, 1.28, 0], [0.18, 1.02, 0]], [0.025, 0.025], C.woodDeep, {}, 4, 2);
  });
  b.group({ at: [-1.35, 0, z - 0.3] }, () => {
    b.box(1.15, 0.5, 0.62, '#f2c75f', {}, 0.05).box(1.19, 0.1, 0.66, '#e3b34b', { at: [0, 0.4, 0] }, 0);
    for (const x of [-0.36, -0.12, 0.12, 0.36]) b.lathe([[0.1, 0.3], [0.1, 0.62], [0.045, 0.78], [0.05, 0.88], [0, 0.88]], '#9c7a62', { at: [x, 0, 0] }, 7);
  });
}

export default {
  draw: (b) => {
    table(b);
    b.group({ at: [0, 0.95, 0.05], rot: [TIP, 0, 0] }, () => {
      bowl(b);
      nest(b);
      toppings(b);
      spoon(b);
    });
    b.group({ at: [-0.1, 0.35, -0.5] }, () => curtain(b));
    // Steam, beside the noodles.
    for (const [x, y, z, r, i] of [[1.3, 3.05, -0.85, 0.27, 1], [1.52, 3.36, -0.88, 0.2, 2], [1.42, 3.68, -0.88, 0.15, 3], [1.2, 3.9, -0.88, 0.1, 4]] as const) b.blob(r, C.white, { at: [x, y, z], scale: [1.1, 0.95, 0.9] }, { seed: i, lump: 0.05, foot: '#e6e6ef' });
    shop(b);
  },
  solid: { w: 5.9, d: 5.4, z: -0.5 },
} satisfies Model;
