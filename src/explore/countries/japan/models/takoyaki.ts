import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { hull } from '../../../kit/parts/hull';
import { hoopRing } from '../../../kit/parts/ring';
import { on, type Round } from '../../../kit/parts/wrap';

const BALL = '#efb56f';
const TOAST = '#cd8743';
const SAUCE = '#9a5236';
const MAYO = '#fff6df';
const OCTO = '#ee7663';
const OCTO_DEEP = '#d95f55';
const SUCKER = '#ffc9bb';
const INDIGO = '#7186c9';

type V3 = readonly [number, number, number];

/** The counter's top. */
const TOP = 1.34;
/** The awning's: it slopes down to the front, from z = -1.32 to 0.4. */
const SLOPE = 0.27;
const roof = (z: number) => 3.78 - (z + 1.32) * Math.tan(SLOPE);

/** Like the kit's stall, but bigger and with room for a giant boat. */
function stall(b: Builder): void {
  b.box(4.6, 1.2, 1.34, '#b78f6c', { at: [0, 0, 0.14] }, 0);
  for (let i = 0; i < 9; i++) b.box(0.48, 1.02, 0.08, i % 2 ? C.wood : '#cda683', { at: [(i - 4) * 0.505, 0.1, 0.83] }, 0);
  b.box(4.94, 0.18, 1.74, C.marble, { at: [0, TOP - 0.18, 0.18] }, 0.08);
  /** A scallop of cloth hanging from y = 0. */
  const drop = (w: number, h: number): [number, number][] => [[-w / 2, 0], [w / 2, 0], ...[0, 0.6, 1.2, 1.94, 2.54, Math.PI].map((a): [number, number] => [(Math.cos(a) * w) / 2, -h - (Math.sin(a) * w) / 2])];
  for (let i = 0; i < 9; i++) b.relief(drop(0.535, 0.14), 0.07, i % 2 ? C.white : C.coral, { at: [(i - 4) * 0.535, TOP - 0.15, 0.88] });
  for (const s of [-1, 1]) {
    b.cyl(0.09, 0.1, 3.56, C.woodDeep, { at: [s * 2.2, 0, -1.12] }, 7).cyl(0.085, 0.095, 3.3, C.woodDeep, { at: [s * 2.2, 0, -0.34] }, 7);
    b.box(0.07, 0.95, 0.72, '#cda683', { at: [s * 2.2, 0.12, -0.75] }, 0);
  }
  b.box(4.4, 0.11, 0.11, C.woodDeep, { at: [0, 3.38, -1.12] }, 0);
  const wide = 5.04 / 9;
  for (let i = 0; i < 9; i++) {
    const [x, color] = [(i - 4) * wide, i % 2 ? C.white : C.coral];
    b.box(wide + 0.004, 0.14, 1.8, color, { at: [x, roof(-0.45) - 0.14, -0.45], rot: [SLOPE, 0, 0] }, 0);
    b.group({ at: [x, roof(0.4) - 0.02, 0.4] }, () => {
      b.relief(drop(wide, 0.2), 0.05, color);
      b.relief(drop(wide, 0.2), 0, color, { rot: [0, Math.PI, 0] });
    });
  }
}

/** One ball: toasted, with dark sauce running down, a loop of mayonnaise, green laver and curls of bonito. */
function ball(b: Builder, r: number, at: V3, turn: number, i: number): void {
  b.group({ at: [at[0], at[1] + r * 0.94, at[2]], rot: [0, turn, 0], scale: r }, () => {
    b.blob(1, BALL, { scale: [1.02, 0.95, 1.02] }, { foot: TOAST, seed: i, lump: 0.014, detail: 2 });
    const run = (t: number) => 0.68 - 0.36 * Math.max(0, Math.sin(t * 3 + i)) - 0.12 * Math.sin(t * 2 + i * 2);
    b.cap(1.035, run, SAUCE, {}, { sides: 14, rows: 3, puff: (_, d) => 1 + 0.03 * d });
    const top: Round = { size: [1.07, 1.02, 1.07] };
    // Squeezed on in loops, right over the top.
    const loops = [[-0.86, 0.1], [-0.62, 0.5], [-0.34, -0.42], [0, 0.5], [0.34, -0.42], [0.62, 0.48], [0.86, -0.1]] as const;
    b.tube(loops.map(([x, z]): V3 => [x * 1.12, Math.sqrt(1.02 - x * x - z * z) * 1.12, z * 1.12]), [0.05, 0.08, 0.08, 0.08, 0.08, 0.08, 0.05], MAYO, {}, 4, 3);
    for (const [t, u] of [[0.75, 0.55], [-0.55, 0.62], [0.05, 0.62], [2.4, 0.7], [-2.2, 0.75], [3.1, 0.6]] as const) b.leaf(0.19, 0.13, '#6fae6a', { at: on(top, t, u, 0) }, { turn: t, lift: -u * 0.9 - 0.1, steps: 1, droop: 0.3 });
    // Bonito: paper-thin, so it stands up and curls in the heat.
    for (const [x, z, t, h] of [[0.1, -0.12, 0.4, 0.74], [-0.3, 0.02, 2.4, 0.62], [0.34, -0.25, -1.3, 0.6]] as const) b.leaf(h, 0.42, i % 2 ? '#f7d3bd' : '#f0c2aa', { at: [x, 0.95, z] }, { turn: t + i, lift: 1.35, droop: 1.7, steps: 2, fold: 0.35 });
  });
}

/** One cut open, facing up and to the front: a crisp skin, soft inside, and the curl of octopus. */
function cut(b: Builder, r: number, at: V3): void {
  b.group({ at: [at[0], at[1] + r * 0.95, at[2]], rot: [1.02, 0.1, 0], scale: r }, () => {
    b.cap(1, () => 0.12, BALL, {}, { under: true, sides: 18, rows: 3, foot: TOAST });
    b.lathe([[1, 0.08], [1.01, 0.16], [0.93, 0.19], [0.88, 0.12]], TOAST, {}, 18);
    b.lathe([[0.94, 0.12], [0.6, 0.17], [0, 0.15]], '#fff0c4', {}, 18);
    b.blob(0.3, '#fff7dc', { at: [0.42, 0.13, -0.42], scale: [1.1, 0.4, 0.8] }, { lump: 0.1 });
    // The tentacle, curled up, its suckers showing.
    const curl = (k: number, out = 0): V3 => {
      const a = 2.5 - k * 5.6;
      const d = 0.6 - 0.42 * k + out;
      return [Math.cos(a) * d - 0.02, 0.27 + k * 0.1, -Math.sin(a) * d + 0.06];
    };
    b.tube([0, 0.16, 0.32, 0.48, 0.64, 0.8, 1].map((k) => curl(k)), [0.25, 0.24, 0.215, 0.19, 0.16, 0.13, 0.08], '#d9657f', {}, 8, 2);
    for (let i = 0; i < 7; i++) {
      const [x, y, z] = curl(0.03 + i * 0.115, 0.075 - i * 0.006);
      b.ball(0.088 - i * 0.006, '#ffe3e2', { at: [x, y + 0.2 - i * 0.014, z], scale: [1, 0.55, 1] }, 5);
    }
    for (const [x, z, c] of [[-0.68, 0.34, '#8fce83'], [0.68, 0.28, '#f0787c'], [0.1, 0.74, '#8fce83'], [0.62, -0.08, '#8fce83'], [-0.2, -0.75, '#f0787c']] as const) b.box(0.16, 0.08, 0.1, c, { at: [x, 0.13, z], rot: [0, x * 5, 0] }, 0);
  });
}

/** A tray folded from thin wood, like a little boat, 2 × `long` from end to end. */
function boat(b: Builder, long: number, wide: number): void {
  const ribs = [[-1, 0.4, 0.66, 0.2], [-0.8, 0.82, 0.48, 0.05], [-0.4, 1, 0.38, 0], [0, 1.02, 0.36, 0], [0.4, 1, 0.38, 0], [0.8, 0.82, 0.48, 0.05], [1, 0.4, 0.66, 0.2]].map(([z, w, top, keel]) => ({ z: z * long, w: w * wide, top, keel }));
  b.group({ rot: [0, Math.PI / 2, 0] }, () => {
    hull(b, ribs, '#f8e2b8', '#dfb981');
    for (const s of [-1, 1]) b.tube(ribs.map((r): V3 => [s * r.w, r.top, r.z]), [0.045, 0.045], '#fff0d0', {}, 4, 1);
    // Its ends, folded flat.
    for (const s of [-1, 1]) b.box(wide * 0.84, 0.48, 0.06, '#ecc994', { at: [0, 0.19, s * long * 0.985] }, 0);
  });
}

/** The big octopus on the roof, with a twisted towel round its head, waving a takoyaki on a pick. */
function octopus(b: Builder): void {
  const head: Round = { at: [0, 0.95, 0], size: [0.84, 0.86, 0.76] };
  b.group({ at: [0, roof(-0.42) - 0.06, -0.42] }, () => {
    b.ball(1, OCTO, { at: head.at, scale: head.size }, 15);
    b.cyl(0.6, 0.78, 0.42, OCTO, { at: [0, 0.03, 0] }, 14);
    const legs = [[0.28, 1.08], [0.95, 1.2], [1.75, 1.15], [2.6, 0.95], [-2.6, 0.95], [-1.75, 1.15], [-0.28, 1.08]] as const;
    for (const [i, [t, reach]] of legs.entries()) {
      const out = (d: number, up: number): V3 => {
        const z = Math.cos(t) * d;
        return [Math.sin(t) * d, roof(z - 0.42) - roof(-0.42) + 0.06 + up, z];
      };
      b.tube([out(0.45, 0.3), out(0.8, 0.13), out(reach, 0.12), out(reach + 0.24, 0.24), out(reach + 0.14, 0.42)], [0.25, 0.21, 0.165, 0.12, 0.07], i % 2 ? OCTO_DEEP : OCTO, {}, 6, 2);
    }
    b.tube([[-0.5, 0.3, 0.25], [-0.98, 0.25, 0.42], [-1.35, 0.6, 0.45], [-1.2, 1.05, 0.45], [-1.38, 1.24, 0.45]], [0.23, 0.18, 0.14, 0.11, 0.07], OCTO, {}, 7, 2);
    for (const [x, y] of [[-1.2, 0.36], [-1.36, 0.66], [-1.21, 0.92]] as const) b.ball(0.06, SUCKER, { at: [x + 0.02, y, 0.575] }, 5);
    b.cyl(0.022, 0.022, 0.85, '#f3d9a8', { at: [-1.18, 0.95, 0.52], rot: [0, 0, 0.18] }, 5).ball(0.22, BALL, { at: [-1.34, 1.72, 0.52] }, 10).cap(0.228, (t) => 0.35 - 0.2 * Math.sin(t * 3), SAUCE, { at: [-1.34, 1.72, 0.52] }, { sides: 10, rows: 2 });
    // The towel, knotted at the side.
    const band = (k: number): V3 => on(head, k * Math.PI * 2, 0.5, 0.045);
    b.tube(Array.from({ length: 13 }, (_, i) => band(i / 12)), [0.085, 0.085], '#fdfbf5', {}, 6, 1);
    for (let i = 0; i < 12; i++) b.tube([on(head, i * 0.5236 - 0.1, 0.42, 0.12), on(head, i * 0.5236 + 0.1, 0.6, 0.12)], [0.035, 0.035], INDIGO, {}, 4, 1);
    const knot = on(head, 0.95, 0.5, 0.1);
    b.ball(0.12, '#fdfbf5', { at: knot }, 6);
    for (const [x, y] of [[0.3, 0.28], [0.38, -0.02]] as const) b.tube([knot, [knot[0] + x * 0.6, knot[1] + y * 0.8, knot[2] + 0.06], [knot[0] + x, knot[1] + y, knot[2] + 0.02]], [0.05, 0.085, 0.05], '#fdfbf5', {}, 5, 1);
    for (const s of [-1, 1]) {
      b.group({ at: on(head, s * 0.38, 0.05, -0.01), rot: [0, s * 0.38, 0] }, () => {
        b.ball(0.115, C.ink, { scale: [0.85, 1.25, 0.42] }, 8).ball(0.042, C.white, { at: [0.03, 0.055, 0.045], scale: [1, 1, 0.5] }, 5);
      });
      b.ball(0.12, '#f79b8d', { at: on(head, s * 0.75, -0.2, -0.02), rot: [0, s * 0.75, 0], scale: [1.15, 0.7, 0.4] }, 7);
    }
    hoopRing(b, 0.09, 0.055, '#f9a596', { at: on(head, 0, -0.2, 0.04), rot: [Math.PI / 2 + 0.2, 0, 0] }, 9);
  });
}

/** Two rows of round hollows in black iron: some full, some with batter, one waiting. */
function pan(b: Builder): void {
  b.box(1.42, 0.2, 1.3, C.rockDeep, {}, 0).box(1.56, 0.14, 1.42, '#5c6478', { at: [0, 0.18, 0] }, 0.05);
  for (let i = 0; i < 9; i++) {
    const [x, z] = [((i % 3) - 1) * 0.46, (Math.floor(i / 3) - 1) * 0.42];
    if (i === 8 || i === 6) b.cyl(0.19, 0.19, 0.02, '#414860', { at: [x, 0.315, z] }, 10);
    if (i === 8) continue;
    if (i === 6) b.cyl(0.165, 0.165, 0.02, '#fff0c4', { at: [x, 0.33, z] }, 10).box(0.09, 0.05, 0.08, '#d9657f', { at: [x, 0.345, z] }, 0);
    else b.ball(0.175, i % 2 ? BALL : '#e2a159', { at: [x, 0.37, z] }, 6);
  }
  b.tube([[0.48, 0.4, 0.4], [0.7, 0.75, 0.66]], [0.012, 0.02], C.rock, {}, 4, 1).cyl(0.04, 0.05, 0.26, '#c1604f', { at: [0.69, 0.73, 0.65], rot: [0.55, 0, -0.55] }, 6);
  for (const [k, [x, y, z]] of [[-0.3, 0.72, -0.2], [-0.18, 0.93, -0.22], [-0.32, 1.1, -0.2]].entries()) b.blob(0.16 - k * 0.032, C.white, { at: [x, y, z], scale: [1.1, 0.95, 0.9] }, { seed: k, lump: 0.05, foot: '#e6e6ef' });
}

function lantern(b: Builder, x: number): void {
  b.group({ at: [x, 2.28, 0.2] }, () => {
    b.cyl(0.02, 0.02, 0.3, C.ink, { at: [0, 0.6, 0] }, 4);
    // Paper over hoops.
    b.lathe([[0.13, 0], [0.24, 0.08], [0.23, 0.12], [0.29, 0.23], [0.27, 0.28], [0.3, 0.38], [0.24, 0.5], [0.13, 0.6]], '#ec6a5e', {}, 11);
    for (const y of [-0.05, 0.58]) b.cyl(0.15, 0.15, 0.08, '#5b5266', { at: [0, y, 0] }, 9);
  });
}

function back(b: Builder): void {
  // A split curtain, dyed with an octopus, and what the cook needs.
  for (let i = 0; i < 4; i++) b.box(1.02, 1.12 + (i % 2) * 0.04, 0.05, i % 2 ? '#7f93d2' : INDIGO, { at: [(i - 1.5) * 1.06, 2.2 - (i % 2) * 0.04, -1.14] }, 0);
  b.group({ at: [0, 2.75, -1.165], rot: [0, Math.PI, 0] }, () => {
    b.cyl(0.47, 0.47, 0.03, MAYO, { rot: [Math.PI / 2, 0, 0], at: [0, 0, 0] }, 16);
    b.ball(0.23, OCTO, { at: [0, 0.1, 0.03], scale: [1, 1, 0.2] }, 10);
    for (const x of [-0.24, -0.08, 0.08, 0.24]) b.tube([[x * 0.6, -0.02, 0.04], [x, -0.18, 0.045], [x * 1.35, -0.25, 0.04]], [0.07, 0.055, 0.03], OCTO, {}, 5, 1);
    for (const x of [-0.08, 0.08]) b.box(0.05, 0.08, 0.02, C.ink, { at: [x, 0.08, 0.07] }, 0);
  });
  b.box(1, 0.55, 0.62, '#cda683', { at: [-1.2, 0, -1.2] }, 0.04);
  for (const y of [0.1, 0.3]) b.box(1.04, 0.09, 0.66, C.wood, { at: [-1.2, y, -1.2] }, 0);
  for (const [x, r] of [[-1.2, 0.33]] as const) b.blob(r, '#c3e8a2', { at: [x, 0.62, -1.2], scale: [1, 0.85, 1] }, { foot: '#8fcf9f', lump: 0.08, seed: x * 5 });
  b.blob(0.42, '#fff3dc', { at: [1.25, 0.36, -1.2], scale: [0.95, 0.95, 0.7] }, { foot: '#e4cfb0', lump: 0.05 }).blob(0.17, '#fff3dc', { at: [1.25, 0.78, -1.2], scale: [1.2, 0.6, 0.8] }, { foot: '#e4cfb0' });
}

export default {
  draw: (b) => {
    stall(b);
    b.group({ at: [-1.55, TOP, 0.2] }, () => pan(b));
    b.group({ at: [0.78, TOP + 0.13, 0.42], rot: [0.17, -0.04, 0] }, () => {
      b.box(2.2, 0.36, 0.5, C.wood, { at: [0, -0.33, -0.5] }, 0).box(2.2, 0.16, 0.3, C.wood, { at: [0, -0.13, 0.2] }, 0);
      boat(b, 1.68, 0.92);
      const r = 0.45;
      const spots = [[-0.94, -0.36, 0.3], [0, -0.42, -0.2], [0.94, -0.36, 0.5], [-0.94, 0.42, -0.25], [0.94, 0.42, 0.15]] as const;
      for (const [i, [x, z, turn]] of spots.entries()) ball(b, r, [x, 0.06, z], turn, i);
      cut(b, r * 1.08, [0, 0.12, 0.5]);
    });
    octopus(b);
    for (const x of [-2.42, 2.42]) lantern(b, x);
    back(b);
  },
  solid: { w: 5, d: 2.7, z: -0.25 },
} satisfies Model;
