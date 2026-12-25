import type { Builder, Footprint, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

type V3 = readonly [number, number, number];

const WHITE = '#fffdf6';
const BLUE = '#4f7fcf';
const BLUE_LOW = '#3f6dba';
const GLASS = '#6e8398';
const PANE = '#d3e8f6';
const NOSE = '#f1ebdf';
const LINE = '#cfcfdf';
const UNDER = '#7d8398';
const PLATFORM = '#efe6d6';
const PLATFORM_LOW = '#d5c8b5';
const STEEL = '#aab4c8';

/** The line bends away from us: `s` is how far behind the nose, `out` how far to the side we see. */
const BEND = 14;
const TURN = 0.3;
const END = 11.8;
const [OX, OZ] = [-3.5, 5.3];
const angle = (s: number) => TURN + s / BEND;
const spot = (s: number, out = 0, y = 0): V3 => {
  const a = angle(s);
  return [OX + BEND * (Math.cos(TURN) - Math.cos(a)) + Math.cos(a) * out, y, OZ - BEND * (Math.sin(a) - Math.sin(TURN)) + Math.sin(a) * out];
};
/** Draws something on the line, its +z towards the nose and +x towards us. */
const on = (b: Builder, s: number, out: number, y: number, fn: () => void) => b.group({ at: spot(s, out, y), rot: [0, -angle(s), 0] }, fn);

/** The body's outline at each distance from the nose: [s, half its width, bottom, top]. */
const SHAPE = [
  [0, 0.42, 1.2, 1.95], [0.07, 0.78, 1, 2.22], [0.25, 1.02, 0.92, 2.42], [0.6, 1.2, 0.85, 2.6], [1.1, 1.3, 0.75, 2.78],
  [1.35, 1.33, 0.7, 2.9], [1.75, 1.36, 0.62, 3.22], [2.15, 1.38, 0.58, 3.45], [2.8, 1.4, 0.56, 3.56], [3.4, 1.4, 0.56, 3.58],
] as const;
const shape = (s: number) => {
  const i = SHAPE.findIndex(([at]) => at >= s);
  if (i < 0) return SHAPE[SHAPE.length - 1];
  if (!i) return SHAPE[0];
  const k = (s - SHAPE[i - 1][0]) / (SHAPE[i][0] - SHAPE[i - 1][0]);
  return SHAPE[i].map((v, j) => SHAPE[i - 1][j] + (v - SHAPE[i - 1][j]) * k);
};
/** A point on the body: `turn` in degrees, 0 is the side we see, 90 the roof, 180 the platform side. */
const skin = (s: number, turn: number, lift = 0): V3 => {
  const [, w, low, top] = shape(s);
  const [c, n] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  const k = 2 / 2.9;
  return spot(s, Math.sign(c) * Math.abs(c) ** k * (w + lift), (low + top) / 2 + Math.sign(n) * Math.abs(n) ** k * ((top - low) / 2 + lift));
};
const steps = (from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
/** The body is made of flat pieces, so what's painted on it has the same edges, or it would sink in between them. */
const RIBS = [...SHAPE.map(([s]) => s), ...steps(4.4, END, 8)];
const TURNS = steps(-90, 270, 24);
const split = (points: readonly number[], grid: readonly number[]) => {
  const [from, to] = [points[0], points[points.length - 1]];
  return [...points, ...grid.filter((g) => g > from && g < to && points.every((p) => Math.abs(p - g) > 0.02))].sort((a, b) => a - b);
};
/** A point on those flat pieces. */
const flat = (s: number, turn: number, lift = 0): V3 => {
  const near = (grid: readonly number[], v: number) => {
    const i = Math.min(grid.length - 2, Math.max(0, grid.findIndex((g) => g > v) - 1));
    return grid[grid.length - 1] <= v ? [grid[grid.length - 2], grid[grid.length - 1], 1] : [grid[i], grid[i + 1], (v - grid[i]) / (grid[i + 1] - grid[i])];
  };
  const [s0, s1, k] = near(RIBS, s);
  const [t0, t1, m] = near(TURNS, turn);
  const mix = (p: V3, q: V3, by: number): V3 => [p[0] + (q[0] - p[0]) * by, p[1] + (q[1] - p[1]) * by, p[2] + (q[2] - p[2]) * by];
  return mix(mix(skin(s0, t0, lift), skin(s1, t0, lift), k), mix(skin(s0, t1, lift), skin(s1, t1, lift), k), m);
};
/** A piece of the body's skin. */
const patch = (b: Builder, along: readonly number[], turns: readonly number[], color: string, lift: number, foot?: string) =>
  b.loft(split(turns, TURNS).map((t) => split(along, RIBS).map((s) => flat(s, t, lift))), color, {}, foot);

function train(b: Builder): void {
  const CARS = [[0, 6.6], [6.9, END]];
  CARS.forEach(([from, to], i) => {
    patch(b, [from, to], TURNS, WHITE, 0);
    // The ends tuck in; the last one is closed.
    b.loft(TURNS.map((t) => [flat(to, t), i ? spot(to + 0.05, 0, 2.07) : flat(to, t, -0.35)]), i ? '#f1eef2' : LINE);
    if (i) b.loft(TURNS.map((t) => [flat(from, t, -0.35), flat(from, t)]), LINE);
  });
  patch(b, [6.55, 6.95], TURNS, UNDER, -0.16);
  // The nose's flat middle, under its round cover.
  on(b, 0, 0, 1.56, () => {
    b.ball(0.6, NOSE, { at: [0, 0, -0.05], scale: [1, 0.95, 0.52] }, 16);
    b.torus(0.6, 0.035, LINE, { at: [0, 0, 0] });
  });

  for (const s of [1, -1]) {
    const flip = (turns: readonly number[]) => (s > 0 ? turns : turns.map((t) => 180 - t).reverse());
    // The blue band, round at its front, and the skirt.
    const band = [[-9, 3.05], [-5, 2.72], [0, 2.56], [12, 2.45], [24, 2.56], [30, 2.76], [34, 3.1]] as const;
    const rows = (s > 0 ? [...band] : [...band].reverse()).map(([t, from]) => [from, ...split([3.4, 6.58], RIBS)].map((x) => flat(x, s > 0 ? t : 180 - t, 0.05)));
    b.loft(rows, BLUE);
    patch(b, [6.92, END - 0.01], flip([-9, 34]), BLUE, 0.03);
    for (const along of [[1.1, 6.58], [6.92, END - 0.01]]) patch(b, along, flip([-88, -42]), BLUE_LOW, 0.03);
    // Windows, small as an aeroplane's, and doors.
    const windows = [...steps(4.25, 6.2, 3), ...steps(7.4, 10.3, 5)];
    for (const x of windows) patch(b, [x - 0.18, x + 0.18], flip([4, 24]), PANE, 0.065);
    for (const x of [3.5, 11.1]) {
      patch(b, [x - 0.3, x + 0.3], flip([-38, 41]), WHITE, 0.062);
      patch(b, [x - 0.24, x + 0.24], flip([-34, 37]), '#5f8fdc', 0.075);
      patch(b, [x - 0.14, x + 0.14], flip([6, 24]), PANE, 0.09);
    }
    // A thin line under the roof.
    patch(b, [2.9, 6.58], flip([49, 52]), LINE, 0.02);
    patch(b, [6.92, END], flip([49, 52]), LINE, 0.02);

    // The windscreen, wrapped round the brow, and its corner panes.
    patch(b, [1.37, 2.1], flip([61, 87.5]), GLASS, 0.03, '#8ea6bb');
    patch(b, [1.42, 2.12], flip([37, 56]), GLASS, 0.03, '#8ea6bb');
    // A glint.
    patch(b, [1.5, 1.98], flip([75, 79]), '#b9cedd', 0.045);
    // Headlights in their hoods.
    const at = skin(0.36, s > 0 ? 6 : 174);
    b.group({ at: [at[0], at[1] - 0.02, at[2]], rot: [0, -TURN + s * 0.62, 0] }, () => {
      b.ball(0.235, C.white, { scale: [1.12, 1, 0.5] }, 11);
      b.ball(0.18, '#ffe08a', { at: [0, 0, 0.07], scale: [1.12, 1, 0.5] }, 10);
      b.ball(0.07, C.white, { at: [-0.05, 0.06, 0.15], scale: [1, 1, 0.4] }, 6);
    });
    // A little blush: the winkers.
    const cheek = skin(0.75, s > 0 ? -20 : 200);
    b.ball(0.1, C.coral, { at: cheek, scale: [1, 0.8, 1] }, 7);
  }

  // The plough under the nose, like a smile.
  const curve = steps(-90, 90, 10).map((q) => [1.35 * Math.sin((q * Math.PI) / 180), 1.35 - 1.2 * Math.cos((q * Math.PI) / 180) ** 0.8] as const);
  const row = (y: number, fwd: number, k: number) => curve.map(([o, s]) => {
    const middle = 1 - Math.abs(o) / 1.35;
    return spot(s - fwd * middle, -o * k, y + (y > 0.8 ? -0.12 * middle : 0));
  });
  b.loft([row(1.12, 0, 0.98), row(0.8, 0.12, 1.02), row(0.5, 0.2, 0.93)], BLUE, {}, BLUE_LOW);
  b.loft([row(1.12, -0.5, 0.7), row(1.12, 0, 0.98)], BLUE);

  // Wheels in the shade, and what's on the roof.
  for (const s of [2.5, 5.5, 8, 10.7]) {
    on(b, s, 0, 0.36, () => {
      for (const z of [-0.45, 0.45]) b.cyl(0.3, 0.3, 1.9, UNDER, { at: [-0.95, 0.24, z], rot: [0, 0, -Math.PI / 2] }, 11);
    });
  }
  for (const s of [4.2, 5.7, 10.6]) on(b, s, 0, 3.52, () => b.box(1.15, 0.2, 0.95, LINE, {}, 0.08));
  // The pantograph, up to the wire.
  on(b, 8.3, 0, 3.55, () => {
    b.box(1, 0.13, 1.1, STEEL, {}, 0.05);
    for (const x of [-0.32, 0.32]) b.tube([[x, 0.1, -0.35], [x * 0.7, 0.48, 0.35], [x, 0.84, -0.05]], [0.04, 0.04, 0.035], UNDER, {}, 5, 1);
    b.tube([[-0.75, 0.8, -0.05], [-0.5, 0.88, -0.05], [0.5, 0.88, -0.05], [0.75, 0.8, -0.05]], [0.045, 0.045, 0.045, 0.045], C.coral, {}, 5, 1);
  });
  // The back: a door to walk on through, and tail lights.
  on(b, END + 0.05, 0, 0, () => {
    b.group({ rot: [0, Math.PI, 0] }, () => {
      b.box(0.86, 1.95, 0.08, LINE, { at: [0, 0.85, 0.02] }, 0).box(0.66, 1.78, 0.08, BLUE, { at: [0, 0.9, 0.05] }, 0).box(0.36, 0.55, 0.06, PANE, { at: [0, 1.9, 0.08] }, 0);
      for (const x of [-0.72, 0.72]) b.ball(0.13, '#ef6f5e', { at: [x, 1.35, 0.03], scale: [1, 1, 0.5] }, 8);
      b.box(0.3, 0.25, 0.4, UNDER, { at: [0, 0.6, 0.15] }, 0);
    });
  });
}

function track(b: Builder): void {
  const along = steps(-1.5, END + 0.6, 11);
  const line = (out: number, y: number) => along.map((s) => spot(s, out, y));
  const bed = [[2.05, 0], [1.6, 0.24], [-1.6, 0.24], [-2.05, 0]].map(([o, y]) => line(o, y));
  b.loft(bed, '#d3cdc9', {}, '#bdb6b4');
  for (const [s, way] of [[-1.5, 1], [END + 0.6, -1]] as const) b.sheet([spot(s, 2.05), spot(s, 1.6, 0.24), spot(s, -1.6, 0.24), spot(s, -2.05)], '#bdb6b4', [-Math.sin(angle(s)) * way, 0, Math.cos(angle(s)) * way]);
  for (const s of steps(-1.2, END + 0.35, 17)) on(b, s, 0, 0.2, () => b.box(2.5, 0.11, 0.32, '#c0a48c', {}, 0));
  for (const o of [-0.85, 0.85]) {
    b.loft([line(o + 0.07, 0.28), line(o + 0.07, 0.42), line(o - 0.07, 0.42), line(o - 0.07, 0.28)], '#a9adc2');
    for (const [s, way] of [[-1.5, 1], [END + 0.6, -1]] as const) on(b, s, o, 0.28, () => b.box(0.14, 0.14, 0.02, '#a9adc2', { at: [0, 0, way * -0.005] }, 0));
  }
}

const NEAR = -1.72;
const FAR = -4.2;
const HIGH = 1.02;

/** A sign without words: a white board with the line and its next stops. */
function sign(b: Builder): void {
  for (const x of [-0.75, 0.75]) b.cyl(0.05, 0.06, 1.75, STEEL, { at: [x, 0, 0] }, 6);
  b.box(1.9, 0.85, 0.12, WHITE, { at: [0, 0.95, 0] }, 0.05);
  for (const z of [-1, 1]) {
    b.box(1.86, 0.17, 0.03, BLUE, { at: [0, 1.17, z * 0.065] }, 0);
    b.ball(0.13, C.tangerine, { at: [0, 1.255, z * 0.075], scale: [1, 1, 0.4] }, 9);
    for (const x of [-0.55, 0, 0.55]) b.box(x ? 0.3 : 0.62, 0.09, 0.02, C.ink, { at: [x, x ? 1.03 : 1.52, z * 0.065] }, 0);
  }
}

function station(b: Builder): void {
  const along = steps(2.2, END + 0.35, 8);
  const line = (out: number, y: number) => along.map((s) => spot(s, out, y));
  b.loft([line(NEAR - 0.12, 0), line(NEAR - 0.12, HIGH - 0.16)], PLATFORM_LOW).loft([line(NEAR, HIGH - 0.16), line(NEAR, HIGH), line(FAR, HIGH), line(FAR, 0)], PLATFORM, {}, PLATFORM_LOW);
  b.loft([line(NEAR - 0.12, HIGH - 0.16), line(NEAR, HIGH - 0.16)], PLATFORM_LOW);
  b.loft([line(NEAR - 0.38, HIGH + 0.02), line(NEAR - 0.66, HIGH + 0.02)], '#ffd66e');
  for (const [s, way] of [[2.2, 1], [END + 0.35, -1]] as const) b.sheet([spot(s, NEAR), spot(s, NEAR, HIGH), spot(s, FAR, HIGH), spot(s, FAR)], PLATFORM_LOW, [-Math.sin(angle(s)) * way, 0, Math.cos(angle(s)) * way]);
  // Steps up at the front end.
  on(b, 2.2, -3.05, 0, () => {
    for (let i = 0; i < 3; i++) b.box(1.7, HIGH * (0.75 - i * 0.25), 0.36, i % 2 ? PLATFORM : '#e2d7c6', { at: [0, 0, 0.18 + i * 0.36] }, 0);
  });

  // The roof: a long, gently folded one on posts, blue-grey with a white edge.
  const top = steps(3.6, END + 0.15, 7);
  const eave = (out: number, y: number) => top.map((s) => spot(s, out, y));
  b.loft([eave(NEAR - 0.05, 4.4), eave(-2.95, 4.2), eave(FAR - 0.35, 4.55)], '#a9bbd6');
  b.loft([eave(FAR - 0.35, 4.38), eave(-2.95, 4.04), eave(NEAR - 0.05, 4.24)], '#e8e4f0');
  b.loft([eave(NEAR - 0.05, 4.24), eave(NEAR - 0.05, 4.4)], WHITE).loft([eave(FAR - 0.35, 4.55), eave(FAR - 0.35, 4.38)], WHITE);
  for (const [s, way] of [[top[0], 1], [top[7], -1]] as const) {
    const out: V3 = [-Math.sin(angle(s)) * way, 0, Math.cos(angle(s)) * way];
    b.sheet([spot(s, NEAR - 0.05, 4.24), spot(s, NEAR - 0.05, 4.4), spot(s, -2.95, 4.2), spot(s, -2.95, 4.04)], WHITE, out);
    b.sheet([spot(s, -2.95, 4.04), spot(s, -2.95, 4.2), spot(s, FAR - 0.35, 4.55), spot(s, FAR - 0.35, 4.38)], WHITE, out);
  }
  for (const s of [4.6, 7.7, 10.8]) {
    on(b, s, -2.95, HIGH, () => {
      b.cyl(0.11, 0.14, 3.05, STEEL, {}, 8).cyl(0.2, 0.22, 0.2, UNDER, {}, 8);
      for (const x of [-1, 1]) b.tube([[0, 2.3, 0], [x * 0.75, 3.1 + (x < 0 ? 0.1 : 0), 0]], [0.07, 0.06], STEEL, {}, 5, 1);
    });
  }
  // Looking out over the back fence: the sign, a bench, a clock and flowers.
  on(b, 6.15, -3.15, HIGH, () => b.group({ rot: [0, Math.PI / 2, 0] }, () => sign(b)));
  on(b, 9.25, -3.1, HIGH, () => {
    b.group({ rot: [0, Math.PI / 2, 0] }, () => {
      for (let i = 0; i < 3; i++) {
        b.box(0.5, 0.12, 0.5, [C.tangerine, BLUE, C.tangerine][i], { at: [(i - 1) * 0.6, 0.38, 0] }, 0.05);
        b.box(0.5, 0.5, 0.11, [C.tangerine, BLUE, C.tangerine][i], { at: [(i - 1) * 0.6, 0.46, -0.24], rot: [-0.12, 0, 0] }, 0.05);
      }
      for (const x of [-0.6, 0.6]) b.box(0.1, 0.4, 0.4, STEEL, { at: [x, 0, 0] }, 0);
    });
  });
  on(b, 3.75, -2.95, HIGH, () => {
    b.cyl(0.05, 0.05, 0.4, STEEL, { at: [0, 2.68, 0] }, 5);
    b.group({ at: [0, 2.38, 0] }, () => {
      b.cyl(0.4, 0.4, 0.26, BLUE, { at: [0, 0, -0.13], rot: [Math.PI / 2, 0, 0] }, 16);
      for (const z of [-1, 1]) {
        b.cyl(0.33, 0.33, 0.03, WHITE, { at: [0, 0, z * 0.13 + (z < 0 ? -0.015 : -0.015)], rot: [Math.PI / 2, 0, 0] }, 16);
        b.box(0.045, 0.24, 0.02, C.ink, { at: [0, -0.02, z * 0.155] }, 0).box(0.045, 0.17, 0.02, C.ink, { at: [0, 0, z * 0.155], rot: [0, 0, -z * 1.9] }, 0);
      }
    });
  });
  // The fence, and azaleas along its foot.
  const rail = (y: number) => b.loft([line(FAR + 0.12, y), line(FAR + 0.12, y + 0.09), line(FAR + 0.04, y + 0.09), line(FAR + 0.04, y)], WHITE);
  rail(HIGH + 0.72);
  rail(HIGH + 0.36);
  for (const s of steps(2.4, END + 0.2, 9)) on(b, s, FAR + 0.08, HIGH, () => b.box(0.11, 0.84, 0.11, WHITE, {}, 0));
  steps(3, END, 7).forEach((s, i) => {
    const at = spot(s, FAR - 0.32);
    b.blob(0.5, i % 3 === 1 ? '#8fd0a0' : '#a3dba0', { at: [at[0], 0.4, at[2]], scale: [1.15, 0.85, 1] }, { foot: '#62b088', seed: i });
    for (const [dx, dy, dz] of [[0.15, 0.4, -0.25], [-0.3, 0.3, -0.12], [0.35, 0.18, -0.3]]) b.blob(0.13, i % 2 ? '#f7a9c0' : '#fbd0dc', { at: [at[0] + dx, 0.42 + dy, at[2] + dz] }, { detail: 0 });
  });
}

/** The posts that hold the wire, on our side's far edge. */
function wire(b: Builder): void {
  for (const s of [2.9, 10]) {
    on(b, s, -1.95, 0, () => {
      b.cyl(0.09, 0.12, 4.75, STEEL, {}, 7);
      b.tube([[0, 4.62, 0], [2, 4.62, 0]], [0.06, 0.05], STEEL, {}, 5, 1).tube([[0, 4.05, 0], [1.1, 4.6, 0]], [0.045, 0.045], STEEL, {}, 5, 1);
      b.cyl(0.07, 0.07, 0.2, C.coral, { at: [1.95, 4.44, 0] }, 6);
    });
  }
  b.tube(steps(-0.5, END + 0.5, 7).map((s) => spot(s, 0, 4.42)), [0.022, 0.022], UNDER, {}, 4, 1);
}

export default {
  draw: (b) => {
    track(b);
    station(b);
    wire(b);
    train(b);
  },
  // A row of circles along the bend.
  solid: [
    ...[[0.1, 0, 1.75], [1.9, -0.2, 1.9]].map(([s, out, r]): Footprint => ({ x: spot(s, out)[0], z: spot(s, out)[2], r })),
    ...steps(3.7, 10.9, 4).map((s): Footprint => ({ x: spot(s, -1.4)[0], z: spot(s, -1.4)[2], r: 3.1 })),
  ],
} satisfies Model;
