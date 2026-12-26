import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { cherryTree } from '../../../kit/parts/blossom';

const [WOOD, LIT, SHADE, DARK] = ['#cfa47d', '#ecd0a6', '#a57f60', '#8a6a54'];
const [STONE, STONE_LIT, STONE_DEEP] = ['#cdc6bf', '#e3ddd3', '#b4adab'];
const HALF = 1.15;
/** The tops of the piers, where the arches spring from. */
const SPRING = 2.2;
const PIERS = [-6.45, -2.15, 2.15, 6.45];

type Curve = (t: number) => readonly [x: number, y: number];

interface Span {
  /** Where people walk, from t = 0 to 1. */
  deck: Curve;
  /** The underside of its beams. */
  belly: Curve;
}

const middle = (from: number, to: number, rise: number): Span => {
  const x = (t: number) => from + (to - from) * t;
  const hump = (t: number) => Math.sin(Math.PI * t) ** 0.85;
  return {
    deck: (t) => [x(t), SPRING + 0.34 + rise * hump(t)],
    belly: (t) => [x(t), SPRING - 0.28 + (rise + 0.24) * Math.sin(Math.PI * t) ** 0.62],
  };
};
/** The first and last come down to the banks. `side` is which end. */
const end = (side: 1 | -1): Span => {
  const [x0, x1] = [side * 6.8, side * 10.7];
  const y = (t: number) => 0.32 + (SPRING + 0.02) * Math.cos((t * Math.PI) / 2) ** 0.9 + 0.62 * Math.sin(Math.PI * t) ** 1.1;
  // Always from left to right, so its faces look outwards.
  const u = (t: number) => (side > 0 ? t : 1 - t);
  return {
    deck: (t) => [x0 + (x1 - x0) * u(t), y(u(t))],
    belly: (t) => [x0 + (x1 - x0) * u(t), y(u(t)) - 0.42 + 0.1 * u(t)],
  };
};

/** A square beam that follows a curve: `up` is how far it's above it, z from `near` to `far`. */
function beam(b: Builder, top: Curve, bottom: Curve, near: number, far: number, color: string, steps: number, foot?: string): void {
  const at = Array.from({ length: steps + 1 }, (_, i) => i / steps);
  const edge = (c: Curve, z: number) => at.map((t) => [...c(t), z] as const);
  b.loft([edge(bottom, near), edge(top, near)], color, {}, foot).loft([edge(top, near), edge(top, far)], color, {}, foot);
  b.loft([edge(top, far), edge(bottom, far)], color, {}, foot).loft([edge(bottom, far), edge(bottom, near)], color, {}, foot);
}

const mix = (one: Curve, two: Curve, k: number, up = 0): Curve => (t) => {
  const [p, q] = [one(t), two(t)];
  return [p[0], p[1] + (q[1] - p[1]) * k + up];
};

function span(b: Builder, { deck, belly }: Span, planks: number): void {
  const n = 12;
  const steps = Array.from({ length: n + 1 }, (_, i) => i / n);
  const edge = (k: number, z: number) => steps.map((t) => [...mix(deck, belly, k)(t), z] as const);
  // Beams in layers, spread like a fan at the piers and close together at the top.
  for (const s of [1, -1]) {
    const [out, inner] = [s * (HALF - 0.04), s * (HALF - 0.3)];
    [0.1, 0.34, 0.56, 0.78, 1].forEach((k, i, all) => {
      if (i) b.loft(s > 0 ? [edge(k, out), edge(all[i - 1], out)] : [edge(all[i - 1], out), edge(k, out)], i % 2 ? WOOD : SHADE);
    });
    b.loft(s > 0 ? [edge(1, inner), edge(1, out)] : [edge(1, out), edge(1, inner)], SHADE);
    b.loft(s > 0 ? [edge(0.1, inner), edge(1, inner)] : [edge(1, inner), edge(0.1, inner)], DARK);
  }
  // Struts across underneath, seen from the bank.
  for (let i = 1; i < 6; i++) {
    const [x, y] = mix(deck, belly, 0.8)(i / 6);
    b.box(0.16, 0.16, HALF * 2 - 0.3, SHADE, { at: [x, y, 0] }, 0);
  }
  // Planks, each its own step.
  for (let i = 0; i < planks; i++) {
    const [p, q] = [deck(i / planks), deck((i + 1) / planks)];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    b.box(long * 0.97, 0.13, HALF * 2 + 0.24, i % 2 ? LIT : '#e3c194', { at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.05, 0], rot: [0, 0, Math.atan2(q[1] - p[1], q[0] - p[0])] }, 0);
  }
  // Railings that bounce along with it.
  for (const z of [HALF, -HALF]) {
    for (const [up, r] of [[0.72, 0.075], [0.4, 0.045]] as const) beam(b, mix(deck, deck, 0, up), mix(deck, deck, 0, up - r * 1.7), z + r, z - r, up > 0.5 ? WOOD : SHADE, up > 0.5 ? n : 8);
    for (let i = 0; i < 6; i++) {
      const [x, y] = deck((i + 0.5) / 6);
      b.box(0.1, 0.68, 0.1, WOOD, { at: [x, y, z] }, 0);
    }
  }
}

/** A stone pier, pointed at both ends like a boat to part the water. */
function pier(b: Builder, x: number, seed: number): void {
  b.group({ at: [x, 0, 0] }, () => {
    const plan = [[-0.62, -1.25], [0, -2], [0.62, -1.25], [0.62, 1.25], [0, 2], [-0.62, 1.25]] as const;
    const at = (i: number, k: number, y: number) => [plan[i % 6][0] * k, y, plan[i % 6][1] * k] as const;
    const [low, high, top] = [1.32, 1, SPRING - 0.3];
    for (let i = 0; i < 6; i++) {
      const [p, q] = [plan[i], plan[(i + 1) % 6]];
      const out = [p[0] + q[0], 0.2, p[1] + q[1]] as const;
      b.sheet([at(i, low, -0.1), at(i + 1, low, -0.1), at(i + 1, high, top), at(i, high, top)], i % 2 ? STONE : STONE_DEEP, out);
      // Big stones of every shape that stand out of the wall, in rows.
      const [mx, mz] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const wide = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const [nx, nz] = [Math.abs(q[1] - p[1]) / wide, Math.abs(q[0] - p[0]) / wide];
      const away = Math.abs(mx) * nx + Math.abs(mz) * nz;
      const turn = Math.atan2(Math.sign(mx) * nx, Math.sign(mz) * nz);
      const n = 2;
      b.group({ at: [mx * low, 0, mz * low], rot: [0, turn, 0] }, () =>
        b.group({ rot: [-Math.atan((away * (low - high)) / top), 0, 0] }, () => {
          for (let row = 0; row < 4; row++) {
            const k = low + ((high - low) * (row + 0.5)) / 4;
            const w = (wide * k) / n;
            const uneven = (row % 2 ? 0.13 : -0.13) * w;
            for (let j = 0; j < n; j++) {
              const x0 = (j - n / 2) * w + (j ? uneven : 0) + 0.035;
              const x1 = (j + 1 - n / 2) * w + (j < n - 1 ? uneven : 0) - 0.035;
              const y0 = (row * top) / 4 + 0.03;
              const y1 = y0 + top / 4 - 0.06;
              const c = 0.09 * Math.sin(row * 5 + j * 3 + i + seed);
              b.relief([[x0 + 0.05, y0], [x1 - 0.02, y0 + 0.02], [x1, y1 - 0.06 + c / 2], [x1 - 0.12, y1], [x0, y1 - 0.04 - c / 2]], 0.06 + Math.abs(c) / 2, (i + row * 2 + j + seed) % 3 ? STONE_LIT : '#d8cfc4');
            }
          }
        })
      );
    }
    b.prism(plan.map(([px, pz]) => [px * 1.12, pz * 1.08] as const), 0.3, STONE_LIT, { at: [0, top - 0.02, 0] });
    b.box(1, 0.5, HALF * 2 + 0.2, SHADE, { at: [0, top + 0.22, 0] }, 0).box(0.9, 0.12, HALF * 2 + 0.28, LIT, { at: [0, SPRING + 0.33, 0] }, 0);
    // Posts with onion tops, where two arches meet.
    for (const z of [HALF, -HALF]) b.box(0.2, 1, 0.2, SHADE, { at: [0, SPRING + 0.35, z] }, 0).lathe([[0.1, 0], [0.16, 0.1], [0.1, 0.24], [0, 0.34]], C.ink, { at: [0, SPRING + 1.33, z] }, 6);
    // Stones round its foot.
    for (let i = 0; i < 4; i++) b.blob(0.3, i % 2 ? STONE_LIT : STONE, { at: [Math.sin(i * 1.57 + 0.5) * 1.05, 0.02, Math.cos(i * 1.57 + 0.5) * 2.3], scale: [1.3, 0.5, 1] }, { detail: 0, seed: i + seed });
  });
}

export default {
  draw: (b) => {
    [end(-1), middle(-6, -2.6, 1.75), middle(-1.7, 1.7, 2.05), middle(2.6, 6, 1.75), end(1)].forEach((s, i) => span(b, s, i % 4 ? 11 : 10));
    PIERS.forEach((x, i) => pier(b, x, i));
    for (const s of [-1, 1]) {
      // Trestles under the end arches, and the pebbled bank they land on.
      for (const [x, h] of [[7.9, 2], [9.1, 1.4]]) for (const z of [-0.8, 0.8]) b.cyl(0.12, 0.14, h, DARK, { at: [s * x, 0, z] }, 6);
      for (const z of [HALF, -HALF]) b.box(0.24, 1.15, 0.24, SHADE, { at: [s * 10.7, 0, z] }, 0).lathe([[0.12, 0], [0.18, 0.1], [0.12, 0.26], [0, 0.36]], C.ink, { at: [s * 10.7, 1.13, z] }, 6);
      b.box(0.9, 0.24, 2.3, STONE_LIT, { at: [s * 10.95, 0, 0] }, 0.08);
      for (let i = 0; i < 7; i++) b.blob(0.3 + 0.1 * Math.sin(i * 4), i % 2 ? C.stone : STONE, { at: [s * (8.4 + (i % 4) * 0.6), 0.04, (i % 2 ? -1 : 1) * (1.55 + (i % 3) * 0.35)], scale: [1.2, 0.55, 1] }, { detail: 0, seed: i });
    }
    // A flat boat, moored below the middle arch.
    b.group({ at: [0.2, 0.05, 3.5], rot: [0, 0.35, 0] }, () => {
      const rib = (z: number, w: number, y: number) => [[-w, y + 0.42, z], [-w * 0.8, y, z], [w * 0.8, y, z], [w, y + 0.42, z]] as const;
      b.loft([rib(-1.3, 0.3, 0.12), rib(-0.6, 0.45, 0), rib(0.6, 0.45, 0), rib(1.5, 0.16, 0.3)], WOOD, {}, SHADE, true);
      b.box(0.62, 0.08, 0.3, LIT, { at: [0, 0.28, -0.5] }, 0).box(0.7, 0.08, 0.3, LIT, { at: [0, 0.28, 0.35] }, 0);
      b.tube([[0.1, 0.35, -1.5], [0.2, 0.5, 1]], [0.035, 0.035], DARK, {}, 4, 1);
    });
    cherryTree(b, { at: [9.6, 0, -2.9], scale: 1.05 });
  },
  // The piers and the ramps: you can go under the arches.
  solid: [...PIERS.map((x) => ({ x, w: 1.7, d: 4.4 })), { x: -9.1, w: 4.6, d: 2.6 }, { x: 9.1, w: 4.6, d: 2.6 }, { x: 9.6, z: -2.9, r: 0.45 }],
} satisfies Model;
