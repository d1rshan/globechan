import type { Builder, Model, Pose } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { hoopRing } from '../../../kit/parts/ring';
import { on, stroke, type Round } from '../../../kit/parts/wrap';

type V3 = readonly [number, number, number];

/** Painted paper with a light inside: pale and warm, brighter where the lamp is. */
const [PAPER, GLOW] = ['#fff6df', '#ffd894'];
const [RED, RED_GLOW] = ['#ff7c62', '#ffb084'];
const [BLUE, BLUE_GLOW] = ['#6fa8ec', '#bfe0ff'];
const [GOLD, GOLD_GLOW] = ['#ffd257', '#ffe9a0'];
const [SKIN, SKIN_GLOW] = ['#ffe7cc', '#ffc79a'];
const PURPLE = '#a893e2';
/** The thick brush lines between the colours: what makes it a Nebuta. */
const INK = '#343a56';
const BASE = '#4a4f68';
const FLOOR = 2.15;

const ink = (b: Builder, points: V3[], r = 0.09, ends = 0.4, steps = 2) => b.tube(points, points.map((_, i) => (i && i < points.length - 1 ? r : r * ends)), INK, {}, 4, steps);

/** A flat round dot of paint, facing +z. */
const dot = (b: Builder, r: number, color: string, at: V3, sides = 8, thick = 0) =>
  b.relief(Array.from({ length: sides }, (_, i) => [Math.sin((i / sides) * Math.PI * 2) * r, Math.cos((i / sides) * Math.PI * 2) * r] as const), thick, color, { at });

/** A fat sleeve with a dark hem, folds, and round crests on it. Along the points, `r` thick at each. */
function sleeve(b: Builder, points: V3[], r: number[], side: 1 | -1): void {
  b.tube(points, r, RED, {}, 12, 3, RED_GLOW);
  const n = points.length - 1;
  const [end, before] = [points[n], points[n - 1]];
  const way = [0, 1, 2].map((k) => end[k] - before[k]);
  const long = Math.hypot(...way);
  const [dx, dy, dz] = way.map((d) => d / long);
  // Turned so +y runs out of the sleeve.
  const pose: Pose = { at: end, rot: [Math.asin(dz), 0, -Math.atan2(dx, dy)] };
  b.group(pose, () => {
    hoopRing(b, r[n] * 0.98, 0.17, INK);
    b.lathe([[r[n] * 0.98, -0.42], [r[n] * 1.1, -0.36], [r[n] * 1.12, -0.1], [r[n] * 0.96, 0]], GOLD, {}, 12);
    b.lathe([[r[n] * 0.95, 0.05], [r[n] * 0.5, -0.25], [0, -0.3]], BLUE, {}, 12, BLUE_GLOW);
  });
  // White dots scattered over the red, as if brushed on.
  for (let i = 0; i < 7; i++) {
    const f = 0.25 + ((i * 0.37) % 1) * 1.3;
    const [k, a] = [Math.floor(f), i * 2.4];
    const rr = r[k] + (r[k + 1] - r[k]) * (f - k);
    const [x, y, z] = [0, 1, 2].map((j) => points[k][j] + (points[k + 1][j] - points[k][j]) * (f - k));
    b.blob(0.11, PAPER, { at: [x - side * dy * Math.sin(a) * rr * 0.6, y + Math.sin(a) * rr * 0.86, z + Math.cos(a) * rr] }, { detail: 0, lump: 0 });
  }
  // Folds, drawn round it.
  for (const k of [0.35, 0.72]) {
    const i = Math.min(n - 1, Math.floor(k * n));
    const f = k * n - i;
    const at = [0, 1, 2].map((j) => points[i][j] + (points[i + 1][j] - points[i][j]) * f);
    const rr = (r[i] + (r[i + 1] - r[i]) * f) * 1.02;
    ink(b, [-1.5, -0.6, 0.3, 1.2].map((a, j) => [at[0] + side * Math.sin(j * 1.4) * 0.22, at[1] + Math.sin(a) * rr, at[2] + Math.cos(a) * rr] as const), 0.1, 0.15);
  }
}

/** A big hand, its palm to +z and its fingers up. */
function hand(b: Builder, pose: Pose, fist: boolean): void {
  b.group(pose, () => {
    b.lathe([[0.36, -0.75], [0.33, -0.45], [0.42, -0.2]], SKIN, {}, 12, SKIN_GLOW);
    b.ball(0.56, SKIN, { scale: [1, 0.95, 0.6] }, 10);
    if (fist) {
      for (let i = 0; i < 4; i++) b.tube([[0.42, 0.3 - i * 0.21, 0.05], [0.3, 0.31 - i * 0.21, 0.42], [-0.1, 0.31 - i * 0.21, 0.5], [-0.3, 0.3 - i * 0.21, 0.36]], [0.13, 0.15, 0.15, 0.12], SKIN, {}, 6, 1);
      for (let i = 0; i < 3; i++) ink(b, [[0.3, 0.2 - i * 0.21, 0.5], [-0.15, 0.2 - i * 0.21, 0.6]], 0.03, 1);
      return;
    }
    ([[-0.42, 0.5, 0.95], [-0.15, 0.62, 1.2], [0.15, 0.6, 1.16], [0.42, 0.45, 0.92]] as const).forEach(([x, y, tip]) => {
      b.tube([[x * 0.9, 0.2, 0], [x * 1.15, y, 0.06], [x * 1.45, tip, 0.24]], [0.17, 0.165, 0.11], SKIN, {}, 7, 2, SKIN_GLOW);
      ink(b, [[x * 1.1 - 0.1, y - 0.02, 0.22], [x * 1.1 + 0.1, y - 0.02, 0.22]], 0.03, 1);
    });
    b.tube([[-0.35, -0.1, 0.1], [-0.72, 0.12, 0.2], [-0.92, 0.42, 0.32]], [0.2, 0.18, 0.12], SKIN, {}, 7, 2, SKIN_GLOW);
    // The lines of the palm.
    ink(b, [[-0.3, 0.1, 0.33], [0, -0.02, 0.37], [0.34, 0.12, 0.31]], 0.04, 0.3);
    ink(b, [[-0.16, 0.12, 0.34], [-0.1, -0.2, 0.35], [-0.18, -0.4, 0.27]], 0.04, 0.3);
  });
}

const HEAD: Round = { at: [0, 5.2, 0.95], size: [1.3, 1.36, 1.1] };

function head(b: Builder): void {
  b.ball(1, SKIN, { at: HEAD.at, scale: HEAD.size }, 18);
  for (const s of [-1, 1]) {
    // Wide eyes that look you in the face, under heavy brows.
    const eye = (color: string, r: number, out: number, pose: V3) => b.ball(r, color, { at: on(HEAD, s * 0.4, 0.08, out), rot: [0, s * 0.4, s * 0.22], scale: pose }, 9);
    eye(INK, 0.35, -0.03, [1.12, 0.78, 0.3]);
    eye('#ffffff', 0.3, 0, [1.08, 0.7, 0.36]);
    b.ball(0.17, GOLD, { at: on(HEAD, s * 0.36, 0.09, 0.055), rot: [0, s * 0.36, 0], scale: [1, 1.05, 0.4] }, 8);
    b.ball(0.095, INK, { at: on(HEAD, s * 0.355, 0.09, 0.1), rot: [0, s * 0.36, 0], scale: [1, 1.1, 0.4] }, 6);
    b.tube([on(HEAD, s * 0.13, 0.26, 0.05), on(HEAD, s * 0.38, 0.42, 0.07), on(HEAD, s * 0.72, 0.6, 0.04), on(HEAD, s * 0.95, 0.62, 0.02)], [0.1, 0.17, 0.15, 0.02], INK, {}, 7, 2);
    // Red face paint, in strokes that sweep up and out.
    stroke(b, HEAD, [[s * 0.62, 0.02], [s * 0.85, 0.12], [s * 1.12, 0.42]], 0.14, RED, 0.2);
    stroke(b, HEAD, [[s * 0.3, -0.2], [s * 0.65, -0.2], [s * 1.05, 0.06], [s * 1.25, 0.22]], 0.15, RED, 0.2);
    stroke(b, HEAD, [[s * 0.42, -0.5], [s * 0.75, -0.48], [s * 1.1, -0.2]], 0.13, RED, 0.2);
    b.ball(0.26, SKIN, { at: on(HEAD, s * 1.5, -0.02), scale: [0.5, 1.2, 0.8] }, 6);
    stroke(b, HEAD, [[s * 0.1, -0.2], [s * 0.24, -0.24], [s * 0.22, -0.12]], 0.05, INK, 0.4, 0.05);
  }
  b.ball(0.24, SKIN, { at: on(HEAD, 0, -0.12, 0.06), scale: [1.15, 0.85, 0.9] }, 8);
  stroke(b, HEAD, [[0, 0.16], [0, 0.5], [0, 0.75]], 0.12, RED, 0.3);
  // A firm mouth.
  stroke(b, HEAD, [[-0.4, -0.52], [-0.18, -0.42], [0, -0.45], [0.18, -0.42], [0.4, -0.52]], 0.08, INK, 0.4);
  stroke(b, HEAD, [[-0.22, -0.54], [0, -0.58], [0.22, -0.54]], 0.09, RED, 0.3);
  stroke(b, HEAD, [[-0.12, -0.8], [0, -0.82], [0.12, -0.8]], 0.08, INK, 0.4);

  // A wild mane, swept back and out, with a red band round it.
  b.cap(1.07, (t) => (Math.abs(t) < 1.1 ? 0.8 : Math.abs(t) < 1.45 ? 0.35 : -0.75), INK, { at: HEAD.at, scale: HEAD.size }, { sides: 20, rows: 4 });
  const [hx, hy, hz] = HEAD.at!;
  for (let i = 0; i < 13; i++) {
    const a = ((i - 6) / 6) * 2.15;
    const far = 2.25 + 0.42 * Math.sin(i * 2.6);
    const [x, y] = [Math.sin(a), Math.cos(a)];
    b.tube(
      [[hx + x * 0.75, hy + y * 0.75, hz - 0.35], [hx + x * 1.5, hy + y * 1.45, hz - 0.65], [hx + x * far + 0.1, hy + y * far * 0.86 - 0.12, hz - 0.75 - (i % 3) * 0.2]],
      [0.42, 0.36, 0], i % 3 === 1 ? '#5d6690' : INK, {}, 5, 2
    );
  }
  for (let i = 0; i < 5; i++) b.tube([[hx + (i - 2) * 0.36, hy + 0.6, hz - 0.8], [hx + (i - 2) * 0.55, hy - 0.5, hz - 1.35], [hx + (i - 2) * 0.66, hy - 1.9 - (i % 2) * 0.35, hz - 1.5]], [0.3, 0.34, 0], i % 2 ? '#5d6690' : INK, {}, 5, 2);
  b.tube([-1.5, -0.95, -0.4, 0, 0.4, 0.95, 1.5].map((t) => on(HEAD, t, 0.78 - Math.abs(t) * 0.12, 0.06)), [0.16, 0.18], RED, {}, 6, 1);
  b.cyl(0.36, 0.36, 0.14, GOLD, { at: on(HEAD, 0, 0.8, 0.07), rot: [Math.PI / 2 - 0.7, 0, 0] }, 14).ball(0.2, PAPER, { at: on(HEAD, 0, 0.8, 0.17), scale: [1, 1, 0.6] }, 8);
}

/** A breaking wave: a horn of water that curls over at its tip, edged in ink and foam. Curls towards +x. */
function wave(b: Builder, pose: Pose, foam = 4): void {
  b.group(pose, () => {
    const line: V3[] = [[-1, -0.3, 0], [-0.75, 0.6, 0.05], [-0.1, 1.35, 0.1], [0.6, 1.3, 0.12], [0.78, 0.8, 0.12], [0.45, 0.62, 0.12]];
    b.tube(line, [0.75, 0.6, 0.42, 0.3, 0.2, 0.1], BLUE, {}, 8, 2, BLUE_GLOW);
    ink(b, [[-0.45, -0.2, 0.62], [-0.32, 0.5, 0.56], [0.02, 0.95, 0.45], [0.42, 1.02, 0.36]], 0.075, 0.2);
    b.tube([[-0.95, -0.2, 0.7], [-0.82, 0.55, 0.62], [-0.3, 1.2, 0.48], [0.4, 1.36, 0.36]], [0.05, 0.11, 0.09, 0.02], PAPER, {}, 4, 2);
    for (let i = 0; i < foam; i++) {
      const [x, y] = ([[0.1, 1.72], [0.62, 1.62], [0.98, 1.2], [0.95, 0.72], [-0.4, 1.4]] as const)[i];
      b.blob(0.24 - i * 0.015, PAPER, { at: [x, y, 0.12] }, { detail: 0, foot: BLUE_GLOW, seed: i });
    }
  });
}

/** A red carp leaping out of the water on its left side, tail in the air. */
function carp(b: Builder): void {
  const line: V3[] = [[2.5, 2.7, 1.9], [3.1, 2.95, 1.7], [3.85, 3.15, 1.1], [4.45, 3.8, 0.5], [4.6, 4.75, 0.2]];
  b.tube(line, [0.3, 0.72, 0.8, 0.52, 0.2], '#ff7d5c', {}, 11, 2, GOLD_GLOW);
  for (const s of [0, 1]) b.group({ at: [4.6, 4.65, 0.2], rot: [0.1, -0.4, s ? -0.75 : 0.5] }, () => b.leaf(1.35, 0.85, RED, { rot: [-Math.PI / 2, 0, 0] }, { steps: 3, droop: 0.5, wide: 0.6, foot: GOLD }));
  b.ball(0.2, '#ffffff', { at: [2.98, 3.32, 2.3] }, 9).ball(0.11, INK, { at: [2.95, 3.35, 2.46] }, 7);
  ink(b, [[3.42, 2.45, 2.2], [3.62, 2.95, 2.2], [3.5, 3.5, 1.85]], 0.08, 0.2);
  // Red scales, big enough to count.
  for (const [t, turn] of [[0, -0.5], [0, 0.25], [0.4, -0.75], [0.4, 0], [0.4, 0.7], [0.8, -0.4], [0.8, 0.35], [1.25, -0.2], [1.25, 0.5]] as const) {
    const [i, f] = [2 + Math.floor(t), t % 1];
    const [x, y, z] = [0, 1, 2].map((k) => line[i][k] + (line[i + 1][k] - line[i][k]) * f);
    const r = 0.8 - t * 0.26;
    const at: V3 = [x + r * (0.72 * Math.cos(turn) - 0.55 * Math.sin(turn)) * 0.93, y + r * 0.62 * Math.sin(turn) * 1.1, z + r * 0.78 * Math.cos(turn)];
    b.blob(0.25 - t * 0.05, '#e85448', { at, rot: [-turn, 0.7, 0], scale: [1, 1.1, 0.35] }, { detail: 0, lump: 0 });
  }
  b.group({ at: [3.7, 2.75, 1.85], rot: [0.5, 0.5, -0.5] }, () => b.leaf(0.95, 0.65, RED, {}, { steps: 2, droop: 0.4, foot: GOLD }));
}

/** A big round crest, painted on paper: petals round a gold middle. */
function crest(b: Builder, r: number, pose: Pose): void {
  b.group(pose, () => {
    dot(b, r * 1.14, INK, [0, 0, 0], 16, 0.07);
    dot(b, r, PAPER, [0, 0, 0.085], 16);
    for (let i = 0; i < 6; i++) dot(b, r * 0.29, i % 2 ? PURPLE : BLUE, [Math.sin(i * 1.047) * r * 0.58, Math.cos(i * 1.047) * r * 0.58, 0.1]);
    dot(b, r * 0.27, GOLD, [0, 0, 0.115]);
  });
}

/** A haneto, a "jumper", mid-leap: a flowered hat, a summer robe, pink and red sashes. */
function dancer(b: Builder, pose: Pose, sash: string): void {
  b.group(pose, () => {
    b.tube([[-0.13, 0.75, 0], [-0.16, 0.4, 0.05], [-0.15, 0.06, 0]], [0.11, 0.1, 0.09], '#ffd9b8', {}, 6, 1).blob(0.15, C.white, { at: [-0.15, 0.08, 0.05], scale: [0.9, 0.6, 1.3] }, { detail: 0, lump: 0 });
    b.tube([[0.13, 0.78, 0], [0.24, 0.72, 0.34], [0.2, 0.4, 0.2]], [0.11, 0.11, 0.09], '#ffd9b8', {}, 6, 1).blob(0.15, C.white, { at: [0.2, 0.36, 0.2], scale: [0.9, 0.6, 1.3] }, { detail: 0, lump: 0 });
    b.lathe([[0, 0.6], [0.36, 0.6], [0.3, 0.95], [0.26, 1.2], [0.14, 1.42]], '#fffaf0', {}, 11, '#cfe2fb');
    b.cyl(0.32, 0.33, 0.2, sash, { at: [0, 0.88, 0] }, 11).tube([[0.1, 0.98, -0.3], [0.2, 0.75, -0.45], [0.12, 0.45, -0.5]], [0.1, 0.12, 0.05], sash, {}, 5, 1);
    for (const s of [-1, 1]) b.tube([[s * 0.2, 1.3, 0], [s * 0.5, 1.5, 0.05], [s * 0.6, 1.95, 0.1]], [0.12, 0.15, 0.1], '#fffaf0', {}, 7, 1).blob(0.12, '#ffd9b8', { at: [s * 0.61, 2.02, 0.1] }, { detail: 0, lump: 0 });
    b.ball(0.36, '#ffd9b8', { at: [0, 1.72, 0.02] }, 9);
    for (const s of [-1, 1]) dot(b, 0.055, INK, [s * 0.13, 1.72, 0.375], 7);
    b.lathe([[0.62, 1.86], [0.55, 1.94], [0.2, 2.2], [0, 2.24]], GOLD, {}, 12);
    for (let i = 0; i < 8; i++) b.blob(0.16, [RED, '#ff9fc0', PAPER, PURPLE][i % 4], { at: i ? [Math.sin(i * 0.898) * 0.42, 2.1, Math.cos(i * 0.898) * 0.42] : [0, 2.35, 0] }, { detail: 0, lump: 0.03 });
  });
}

function base(b: Builder): void {
  b.box(8.6, 0.85, 4, BASE, { at: [0, 0.25, 0] }, 0).box(9.6, 0.24, 4.9, INK, { at: [0, FLOOR - 0.24, 0] }, 0).box(9.5, 0.14, 4.8, INK, { at: [0, 1.02, 0] }, 0);
  for (const s of [-1, 1]) for (const z of [-1.95, 1.95]) b.cyl(0.36, 0.36, 0.26, INK, { at: [s * 3, 0.36, z + (z > 0 ? 0 : -0.26)], rot: [Math.PI / 2, 0, 0] }, 9);
  b.box(8.7, 1, 4.1, '#ffbe6b', { at: [0, 1.1, 0] }, 0);
  // The deck is water: a pale sea with dark ripples.
  b.box(9.3, 0.3, 4.6, BLUE, { at: [0, FLOOR - 0.05, 0] }, 0.13);
  for (const [x, z, w] of [[0, 2, 1], [1.5, 1.75, 0.8], [-3.9, 0, 0.5], [0.2, -2.05, 0.9], [4, -0.9, 0.5]] as const) b.tube([[x - w, FLOOR + 0.24, z], [x - w * 0.3, FLOOR + 0.25, z - 0.13], [x + w * 0.3, FLOOR + 0.25, z + 0.1], [x + w, FLOOR + 0.24, z]], [0.02, 0.07, 0.02], x > 1 ? PAPER : INK, {}, 4, 2);
  // Lanterns all the way round.
  const lantern = (x: number, z: number, turn: number) =>
    b.group({ at: [x, 1.17, z], rot: [0, turn, 0] }, () => {
      b.lathe([[0.27, 0], [0.35, 0.36], [0.27, 0.72]], PAPER, { rot: [0, Math.PI / 6, 0] }, 6, GOLD);
      const mark = (w: number, y0: number, y1: number, color: string) => b.relief([[-w, y0], [w, y0], [w, y1], [-w, y1]], 0, color, { at: [0, 0, 0.31] });
      mark(0.13, 0.46, 0.55, RED);
      mark(0.045, 0.17, 0.4, INK);
    });
  for (let i = 0; i < 11; i++) for (const s of [1, -1]) lantern((i - 5) * 0.84, s * 2.2, s > 0 ? 0 : Math.PI);
  for (let i = 0; i < 4; i++) for (const s of [1, -1]) lantern(s * 4.52, (i - 1.5) * 0.94, (s * Math.PI) / 2);
  // The striped pole it's pushed by.
  for (let i = 0; i < 9; i++) b.cyl(0.09, 0.09, 0.83, i % 2 ? C.white : RED, { at: [(i - 4) * 0.83 + 0.415, 0.72, 2.07], rot: [0, 0, Math.PI / 2] }, 6);
}

export default {
  draw: (b) => {
    base(b);
    // The body, in armour with gold bands, under a wide red robe.
    b.ball(1, BLUE, { at: [0, 3.3, 0.1], scale: [1.75, 1.6, 1.35] }, 12);
    const chest: Round = { at: [0, 3.3, 0.1], size: [1.75, 1.6, 1.35] };
    for (const up of [-0.35, -0.02]) stroke(b, chest, [[-0.9, up], [-0.4, up - 0.06], [0.4, up - 0.06], [0.9, up]], 0.13, GOLD, 0.8);
    for (const s of [-1, 1]) {
      stroke(b, chest, [[s * 0.1, -0.3], [s * 0.38, 0.1], [s * 0.6, 0.6]], 0.27, PAPER, 0.8);
      stroke(b, chest, [[s * 0.28, -0.42], [s * 0.6, 0.05], [s * 0.82, 0.6]], 0.13, INK, 0.6, 0.08);
    }
    const right: V3[] = [[-0.9, 3.7, -0.1], [-2, 4, 0.05], [-2.9, 4.9, 0.3]];
    const left: V3[] = [[0.9, 3.7, -0.1], [2.1, 4, 0.15], [3.05, 4.65, 0.75]];
    sleeve(b, right, [1.05, 1.1, 0.92], -1);
    sleeve(b, left, [1.05, 1.1, 0.9], 1);
    crest(b, 0.58, { at: [-2.05, 4.05, 1.12], rot: [-0.1, -0.2, 0] });
    crest(b, 0.58, { at: [1.95, 3.95, 1.2], rot: [-0.05, 0.15, 0] });
    head(b);

    // One hand reaches out, the other holds a sword over his head.
    hand(b, { at: [3.75, 5.75, 1.35], rot: [0.12, 0.05, -0.35], scale: 1.05 }, false);
    hand(b, { at: [-3.3, 6.1, 0.75], rot: [0, 0.15, 0.3], scale: 1.02 }, true);
    b.group({ at: [-3.35, 6.12, 1.05], rot: [0, 0.1, -Math.PI / 2 + 0.24] }, () => {
      b.cyl(0.12, 0.12, 1.5, PURPLE, { at: [0, -0.95, 0] }, 8).ball(0.17, GOLD, { at: [0, -0.98, 0] }, 7);
      b.cyl(0.36, 0.36, 0.13, GOLD, { at: [0, 0.6, 0] }, 12);
      b.tube([[0, 0.7, 0], [0.05, 2.4, 0], [0.3, 4.6, 0]], [0.22, 0.22, 0], '#e3f1ff', { scale: [1, 1, 0.45] }, 6, 2, '#a9cdf5');
    });

    // The sea breaks round him.
    wave(b, { at: [-3.5, 2.35, 1.25], scale: 1.15 });
    wave(b, { at: [-1.75, 2.2, 1.75], scale: 0.78 });
    carp(b);
    // And behind: waves, his crest on the robe.
    b.group({ rot: [0, Math.PI, 0] }, () => {
      b.ball(1, RED, { at: [0, 3.5, 0.35], scale: [2.35, 1.75, 1.2] }, 13);
      crest(b, 0.95, { at: [0, 3.35, 1.5], rot: [-0.05, 0, 0] });
      wave(b, { at: [-3.3, 2.3, 1.15], scale: 1.1 });
      wave(b, { at: [2.9, 2.25, 1.3], scale: [-0.95, 0.9, 0.95] });
    });

    dancer(b, { at: [-4.3, 0.12, 3.9], rot: [0, 0.3, 0] }, '#ff8fb2');
    dancer(b, { at: [2.5, 0, 4.1], rot: [0, -0.2, 0], scale: 0.96 }, RED);
    // The big drum they leap to.
    b.group({ at: [4.35, 0, 3.7], rot: [0, -0.35, 0] }, () => {
      for (const s of [-1, 1]) b.box(0.14, 0.75, 0.9, C.woodDeep, { at: [s * 0.4, 0, 0] }, 0);
      b.group({ at: [0, 1.15, -0.55], rot: [Math.PI / 2, 0, 0] }, () => {
        b.lathe([[0.55, 0], [0.74, 0.3], [0.74, 0.8], [0.55, 1.1]], '#d9694f', {}, 14).cyl(0.56, 0.56, 1.14, PAPER, { at: [0, -0.02, 0] }, 14);
        for (const y of [0.06, 0.98]) b.cyl(0.62, 0.62, 0.07, INK, { at: [0, y, 0] }, 14);
      });
      for (let i = 0; i < 3; i++) dot(b, 0.14, INK, [Math.sin(i * 2.09) * 0.2, 1.15 + Math.cos(i * 2.09) * 0.2, 0.585]);
    });
  },
  solid: [{ w: 9.8, d: 5.1 }, { x: -4.3, z: 3.9, r: 0.5 }, { x: 2.5, z: 4.1, r: 0.5 }, { x: 4.35, z: 3.7, r: 0.85 }],
} satisfies Model;
