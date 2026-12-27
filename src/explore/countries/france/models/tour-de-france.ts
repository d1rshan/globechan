import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { bunting } from '../../../kit/parts/flags';
import { FRESH, GREEN, puffs } from '../../../kit/parts/nature';

type V3 = readonly [number, number, number];

const JERSEY = '#ffd43f';
const JERSEY_LOW = '#f0b32e';
const SKIN = '#f3c3a0';
const NAVY = '#3f4a72';
const FRAME = '#3fa9b8';
const ROAD = '#a9adbd';

/* The road: up from the left in front, round the hairpin on the right and back up behind. */
const HALF = 0.92;
const BEND = 1.55;
const [LEFT, RIGHT] = [-3.7, 1.7];
const STRAIGHT = RIGHT - LEFT;
const LENGTH = STRAIGHT * 2 + Math.PI * BEND;
const SLOPE = 0.17;
const rise = (s: number) => 0.3 + s * SLOPE;

/** A point `s` along the road and `out` from its middle, to the outside of the bend. */
function road(s: number, out: number, up = 0): V3 {
  const y = rise(s) + up;
  if (s < STRAIGHT) return [LEFT + s, y, BEND + out];
  if (s > LENGTH - STRAIGHT) return [LEFT + LENGTH - s, y, -BEND - out];
  const a = (s - STRAIGHT) / BEND;
  return [RIGHT + Math.sin(a) * (BEND + out), y, Math.cos(a) * (BEND + out)];
}

function hill(b: Builder) {
  const n = 24;
  const all = Array.from({ length: n + 1 }, (_, i) => (i / n) * LENGTH);
  const edge = (out: number, up = 0) => all.map((s) => road(s, out, up));
  b.loft([edge(HALF), edge(-HALF)], ROAD);
  // White lines along both sides, and kerbs of turf.
  for (const s of [-1, 1]) b.loft([edge(s > 0 ? HALF - 0.1 : -HALF + 0.19, 0.012), edge(s > 0 ? HALF - 0.19 : -HALF + 0.1, 0.012)], C.white);
  // The slopes: outside down to the ground, inside from the road above to the one below.
  const grass = '#b2dda0';
  const low = '#7fbf8c';
  const foot = all.map((s, i): V3 => {
    const [x, , z] = road(s, HALF + 0.55 + rise(s) * 0.22 + 0.1 * Math.sin(i * 1.7));
    return [i === 0 || i === n ? x - 0.7 : x, 0, z];
  });
  const belly = all.map((s, i): V3 => {
    const [x, , z] = road(s, HALF + 0.3 + rise(s) * 0.1 + 0.06 * Math.sin(i * 2.3));
    return [i === 0 || i === n ? x - 0.32 : x, rise(s) * 0.55, z];
  });
  b.loft([foot, belly, edge(HALF)], grass, {}, low);
  const inside = edge(-HALF);
  const half = n / 2;
  const below = inside.slice(0, half + 1);
  const above = inside.slice(half).reverse();
  const between = below.map((p, i): V3 => [p[0] + 0.05, p[1] * 0.42 + above[i][1] * 0.58 + 0.12 * Math.sin((i / half) * Math.PI), (p[2] + above[i][2]) / 2]);
  b.loft([below, between, above], grass, {}, low);
  // The cut end on the left.
  const top: V3[] = [road(LENGTH, HALF), above[0], between[0], below[0], road(0, HALF)];
  const mid = top.map(([x, y, z], i): V3 => (i === 0 ? belly[n] : i === 4 ? belly[0] : [x - 0.32, y * 0.55, z]));
  const ground = top.map(([x, , z], i): V3 => (i === 0 ? foot[n] : i === 4 ? foot[0] : [x - 0.7, 0, z]));
  b.loft([ground, mid, top], grass, {}, low);
}

/** Paint on the road, `s` along it: drawn flat with +y uphill. */
function onRoad(b: Builder, s: number, out: number, fn: () => void) {
  const [x, y, z] = road(s, out, 0.012);
  b.group({ at: [x, y, z], rot: [0, 0, Math.atan(SLOPE)] }, () => b.group({ rot: [0, -Math.PI / 2, 0] }, fn));
}

/** A racing bike facing +z, its wheels on y = 0, and its rider up on the pedals. */
function racer(b: Builder) {
  const R = 0.62;
  const [front, back]: [V3, V3] = [[0, R, 0.92], [0, R, -0.86]];
  for (const at of [front, back]) {
    b.group({ at, rot: [0, Math.PI / 2, 0] }, () => {
      b.torus(R - 0.055, 0.058, C.ink);
      // The deep rim, as a flat hoop.
      b.lathe([[R - 0.19, -0.03], [R - 0.08, -0.05], [R - 0.08, 0.05], [R - 0.19, 0.03], [R - 0.19, -0.03]], C.coral, { rot: [Math.PI / 2, 0, 0] }, 18);
      for (let i = 0; i < 5; i++) b.box(0.03, (R - 0.16) * 2, 0.022, '#e8ecf4', { at: [Math.sin((i * Math.PI) / 5) * (R - 0.16), -Math.cos((i * Math.PI) / 5) * (R - 0.16), 0], rot: [0, 0, (i * Math.PI) / 5] }, 0);
    });
    b.cyl(0.075, 0.075, 0.2, '#dfe4ee', { at: [0.1, R, at[2]], rot: [0, 0, Math.PI / 2] }, 8);
  }
  const pedals: V3 = [0, 0.6, -0.1];
  const [seat, head]: [V3, V3] = [[0, 1.3, -0.4], [0, 1.36, 0.58]];
  const bar = (points: V3[], r = 0.055, color = FRAME) => b.tube(points, [r, r], color, {}, 6, 1);
  bar([pedals, seat], 0.06);
  bar([pedals, [0, 1.16, 0.64]], 0.075);
  bar([[0, 1.24, -0.38], [0, 1.3, 0.58]], 0.055);
  bar([[0, 1.12, 0.65], [0, 1.46, 0.55]], 0.075);
  for (const s of [-1, 1]) {
    bar([[s * 0.05, 0.6, -0.12], [s * 0.09, R, -0.86]], 0.038);
    bar([[s * 0.04, 1.22, -0.38], [s * 0.09, R, -0.86]], 0.035);
    b.tube([[s * 0.05, 1.14, 0.65], [s * 0.09, 0.85, 0.78], [s * 0.09, R, 0.92]], [0.055, 0.045, 0.035], C.white, {}, 6, 2);
    // Drop handlebars.
    b.tube([[0, 1.5, 0.68], [s * 0.27, 1.5, 0.7], [s * 0.3, 1.5, 0.95], [s * 0.3, 1.32, 1.02], [s * 0.3, 1.23, 0.82]], [0.042, 0.042, 0.05, 0.045, 0.042], C.ink, {}, 6, 2);
  }
  bar([head, [0, 1.5, 0.68]], 0.05, C.ink);
  bar([seat, [0, 1.42, -0.44]], 0.045, C.ink);
  b.blob(0.2, C.ink, { at: [0, 1.46, -0.42], scale: [0.62, 0.36, 1.35] }, { lump: 0 });
  // Chain, cranks and pedals: the right foot pushes down, the left comes up.
  b.cyl(0.18, 0.18, 0.03, '#dfe4ee', { at: [-0.09, 0.6, -0.1], rot: [0, 0, Math.PI / 2] }, 12);
  for (const y of [0.15, -0.15]) b.box(0.025, 0.028, 0.78, C.ink, { at: [-0.1, 0.6 + y * 0.78, -0.48], rot: [y > 0 ? -0.08 : 0.08, 0, 0] }, 0);
  const feet: [number, V3][] = [[-1, [-0.23, 0.34, -0.02]], [1, [0.23, 0.86, -0.18]]];
  for (const [s, [x, y, z]] of feet) {
    bar([[s * 0.13, 0.6, -0.1], [s * 0.14, y, z]], 0.035, C.ink);
    b.box(0.2, 0.05, 0.16, C.ink, { at: [x, y - 0.03, z] }, 0);
    b.blob(0.16, C.white, { at: [x, y + 0.09, z + 0.03], scale: [0.72, 0.6, 1.35], rot: [s < 0 ? 0.12 : 0.3, 0, 0] }, { foot: '#d6d9e6', lump: 0 });
  }
  b.cyl(0.07, 0.07, 0.3, C.white, { at: [0, 0.78, 0.13], rot: [0.62, 0, 0] }, 8).cyl(0.045, 0.06, 0.09, C.coral, { at: [0, 1.02, 0.305], rot: [0.62, 0, 0] }, 8);

  // Legs: thigh in navy, bare shin, white sock.
  for (const [hip, knee, ankle] of [
    [[-0.19, 1.78, -0.2], [-0.27, 1.13, 0.16], [-0.23, 0.5, -0.06]],
    [[0.19, 1.78, -0.2], [0.3, 1.52, 0.42], [0.23, 1.02, -0.2]],
  ] as [V3, V3, V3][]) {
    const mix = (a: V3, c: V3, t: number): V3 => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t];
    b.tube([hip, mix(hip, knee, 0.75)], [0.25, 0.195], NAVY, {}, 9, 1);
    b.ball(0.165, SKIN, { at: knee }, 9);
    b.tube([mix(hip, knee, 0.6), knee], [0.17, 0.16], SKIN, {}, 8, 1);
    b.tube([knee, mix(knee, ankle, 0.4), ankle], [0.155, 0.15, 0.09], SKIN, {}, 8, 2);
    b.tube([mix(knee, ankle, 0.72), ankle], [0.125, 0.11], C.white, {}, 8, 1);
  }
  b.blob(0.31, NAVY, { at: [0, 1.82, -0.24], scale: [1.08, 0.9, 1] }, { lump: 0, detail: 2 });
  // The yellow jersey, bent low over the bars.
  b.tube([[0, 1.84, -0.2], [0, 2.14, 0.08], [0, 2.3, 0.42], [0, 2.3, 0.6]], [0.3, 0.36, 0.36, 0.22], JERSEY, {}, 11, 2, JERSEY_LOW);
  for (const x of [-0.17, 0, 0.17]) b.box(0.15, 0.17, 0.05, JERSEY_LOW, { at: [x, 1.98, -0.24], rot: [-0.8, 0, 0] }, 0);
  for (const s of [-1, 1]) {
    b.tube([[s * 0.24, 2.3, 0.42], [s * 0.43, 2.12, 0.56], [s * 0.46, 1.98, 0.62]], [0.19, 0.165, 0.15], JERSEY, {}, 8, 2, JERSEY_LOW);
    b.tube([[s * 0.44, 2.06, 0.59], [s * 0.45, 1.84, 0.66], [s * 0.32, 1.58, 0.93]], [0.115, 0.11, 0.085], SKIN, {}, 7, 2);
    b.blob(0.12, C.white, { at: [s * 0.31, 1.54, 0.95], scale: [0.85, 0.85, 1.15] }, { lump: 0, detail: 1 });
  }
  b.cyl(0.15, 0.17, 0.2, SKIN, { at: [0, 2.32, 0.56], rot: [0.5, 0, 0] }, 9);
  // Head up, glancing at the crowd.
  b.group({ at: [0, 2.72, 0.78], rot: [0.05, -0.5, 0.06] }, () => {
    b.ball(0.42, SKIN, { scale: [1, 0.95, 0.96] }, 13);
    for (const s of [-1, 1]) {
      b.ball(0.055, C.ink, { at: [s * 0.16, 0.0, 0.385], scale: [0.85, 1.3, 0.6] }, 8).ball(0.02, C.white, { at: [s * 0.175, 0.035, 0.415] }, 5);
      b.ball(0.07, '#f49a86', { at: [s * 0.25, -0.12, 0.315], scale: [1, 0.65, 0.5] }, 7);
      b.ball(0.08, SKIN, { at: [s * 0.41, -0.04, 0] }, 7);
      b.tube([[s * 0.38, 0.12, 0.08], [s * 0.36, -0.2, 0.1], [0, -0.42, 0.12]], [0.018, 0.018, 0.018], C.ink, {}, 3, 2);
    }
    b.ball(0.05, '#eeb08c', { at: [0, -0.06, 0.42] }, 7);
    b.blob(0.075, '#b5524d', { at: [0, -0.19, 0.355], scale: [1.1, 0.8, 0.5] }, { lump: 0 });
    // A helmet that comes to a tail, with dark vents between its ribs.
    b.cap(0.47, (a) => 0.16 + 0.1 * Math.cos(a), C.white, { scale: [0.98, 1, 1.12], at: [0, 0.03, -0.03] }, { sides: 18, rows: 3, foot: '#dfe2ee' });
    for (const x of [-0.2, 0, 0.2]) b.tube([[x, 0.33 - Math.abs(x) * 0.3, 0.4], [x * 1.05, 0.49 - Math.abs(x) * 0.35, 0.12], [x * 0.95, 0.46 - Math.abs(x) * 0.35, -0.2], [x * 0.7, 0.28, -0.46]], [0.03, 0.058, 0.055, 0.02], x ? C.ink : C.coral, {}, 5, 2);
  });
}

/** Someone who climbed up here in the morning for a good spot; both arms in the air. */
function fan(b: Builder, at: V3, turn: number, top: string, hair: string, skin: string, size = 1, hold?: (b: Builder) => void) {
  b.group({ at, rot: [0, turn, 0], scale: size }, () => {
    for (const s of [-1, 1]) {
      b.cyl(0.11, 0.1, 0.4, NAVY, { at: [s * 0.13, 0.04, 0] }, 7).box(0.2, 0.13, 0.32, C.white, { at: [s * 0.13, 0, 0.05] }, 0);
      b.tube([[s * 0.2, 0.86, 0], [s * 0.42, 1.04, 0.05], [s * 0.46, 1.36, 0.06]], [0.11, 0.09, 0.075], top, {}, 6, 1).ball(0.095, skin, { at: [s * 0.46, 1.42, 0.06] }, 6);
      b.ball(0.045, C.ink, { at: [s * 0.13, 1.24, 0.325], scale: [0.85, 1.25, 0.6] }, 5).ball(0.055, '#f49a86', { at: [s * 0.21, 1.14, 0.29], scale: [1, 0.7, 0.5] }, 5);
    }
    b.lathe([[0, 0], [0.26, 0], [0.29, 0.1], [0.25, 0.42], [0.12, 0.58], [0, 0.6]], top, { at: [0, 0.36, 0] }, 9);
    b.ball(0.35, skin, { at: [0, 1.22, 0] }, 9).blob(0.07, '#a8453f', { at: [0, 1.09, 0.32], scale: [1.1, 0.9, 0.5] }, { lump: 0, detail: 0 });
    b.cap(0.385, (a) => 0.12 + 0.42 * Math.max(0, Math.cos(a)) - 0.5 * Math.max(0, -Math.cos(a)), hair, { at: [0, 1.23, -0.01] }, { sides: 12, rows: 2 });
    hold?.(b);
  });
}

export default {
  // The yellow jersey on the last hairpin, out of the saddle.
  draw: (b) => {
    hill(b);
    const s = 2.35;
    const [x, y, z] = road(s, 0.02);
    b.group({ at: [x, y, z], rot: [0, 0, Math.atan(SLOPE)] }, () => b.group({ rot: [0, Math.PI / 2 - 0.12, 0], scale: 1.12 }, () => b.group({ rot: [0, 0, 0.07] }, () => racer(b))));

    // Painted overnight: a heart and arrows up the hill.
    onRoad(b, 4.55, 0.12, () => {
      const heart = Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2;
        return [16 * Math.sin(a) ** 3 * 0.028, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 0.028] as const;
      });
      b.prism(heart, 0.012, '#fffdf4');
    });
    for (const at of [0.35, 0.8]) onRoad(b, at, 0.1, () => b.prism([[0, -0.32], [0.42, 0.02], [0.42, 0.24], [0, -0.1], [-0.42, 0.24], [-0.42, 0.02]], 0.012, '#fffdf4'));

    // The crowd, on the bank and the road above.
    const tricolore = (g: Builder) => {
      g.cyl(0.025, 0.03, 1, C.wood, { at: [0.46, 1.2, 0.08] }, 5).ball(0.05, C.gold, { at: [0.46, 2.22, 0.08] }, 6);
      ['#5f7fd0', C.white, '#ec6f66'].forEach((color, i) => g.box(0.25, 0.5, 0.05, color, { at: [0.61 + i * 0.245, 1.68 + Math.sin(i * 1.4) * 0.05, 0.08 + Math.sin(i * 2) * 0.05], rot: [0, i * 0.35 - 0.3, 0] }, 0));
    };
    fan(b, road(LENGTH - 1.1, -0.5), 0.25, '#f59a8c', '#7a5142', '#f6cdb0', 1.08);
    fan(b, road(LENGTH - 2.05, -0.62), 0, C.white, '#3f3a4a', '#c98f6c', 0.86);
    fan(b, road(LENGTH - 4.95, -0.5), -0.3, '#8fc7ec', '#e6b65f', '#f6cdb0', 1.06, tricolore);
    for (const [px, py] of [[0, 0.82], [0.1, 0.62], [-0.12, 0.56], [0.05, 0.42], [-0.17, 0.74]]) b.ball(0.05, C.coral, { at: [road(LENGTH - 2.05, 0)[0] + px * 0.86, road(LENGTH - 2.05, 0)[1] + py * 0.86, road(LENGTH - 2.05, -0.62)[2] + 0.23 - (py - 0.42) * 0.14], scale: [1, 1, 0.5] }, 6);

    // Bunting over the road behind them.
    const posts = [0.35, 5.2].map((t) => road(LENGTH - t, 0.72));
    for (const [px, py, pz] of posts) b.cyl(0.06, 0.08, 2.5, C.white, { at: [px, py - 0.1, pz] }, 7).ball(0.12, JERSEY, { at: [px, py + 2.42, pz] }, 8);
    bunting(b, [posts[0][0], posts[0][1] + 2.3, posts[0][2]], [posts[1][0], posts[1][1] + 2.3, posts[1][2]], 9, 0.3, [JERSEY, C.white, C.coral, '#7fa8ea'], 0.42);

    // A roadside milestone, round-topped and yellow, as on every French pass.
    b.group({ at: road(5.6, 1.12, -0.12), rot: [0, 0.35, 0] }, () => {
      b.box(0.52, 0.5, 0.3, C.white, {}, 0.06).cyl(0.26, 0.26, 0.3, JERSEY, { at: [0, 0.5, -0.15], rot: [Math.PI / 2, 0, 0] }, 14);
      b.digits('9', 0.24, C.ink, { at: [0, 0.16, 0.16] });
    });

    // Shrubs, stones and mountain flowers soften the foot of it.
    puffs(b, GREEN, [[-4.2, 0.35, -1.3, 0.55], [3.9, 0.45, -1.7, 0.62], [-1.4, 0.5, -3.35, 0.65]]);
    puffs(b, FRESH, [[-0.3, 1.95, 0.05, 0.34], [0.95, 1.8, 0.1, 0.36], [4.3, 0.3, 1.2, 0.4]]);
    for (const [px, py, pz, r] of [[-3.1, 0.12, 3.05, 0.26], [3.6, 0.25, 2.3, 0.34], [-3.2, 0.5, -3.2, 0.4], [2.9, 0.4, -3.2, 0.4]]) b.blob(r, C.stone, { at: [px, py, pz], scale: [1.15, 0.8, 1] }, { foot: C.rockDeep, seed: px });
    // Its back and its cut end: ledges of rock, a pine and a drift of lavender-blue flowers.
    for (const [px, py, pz, r, yaw] of [[-4.15, 1.0, -1.7, 0.6, 0.2], [-4.2, 0.55, 0.3, 0.42, 0.9], [0.4, 1.0, -3.0, 0.62, 1.4], [-2.7, 1.55, -2.95, 0.6, 1.8]]) b.blob(r, C.stone, { at: [px, py, pz], rot: [0, yaw, 0], scale: [0.7, 0.7, 1.2] }, { foot: C.rockDeep, seed: r * 9 });
    b.group({ at: [-4.15, 0.05, -2.75] }, () => {
      b.cyl(0.13, 0.17, 0.6, C.woodDeep, {}, 6);
      for (const [r, h, y] of [[0.85, 1.05, 0.45], [0.66, 0.95, 1.05], [0.45, 0.9, 1.65]]) b.lathe([[0, 0], [r, 0.05], [r * 0.88, 0.22], [r * 0.3, h * 0.8], [0, h]], '#8fd0a0', { at: [0, y, 0] }, 9, '#4f9f82');
    });
    for (let i = 0; i < 9; i++) b.cone(0.09, 0.5, i % 2 ? '#a898ee' : '#c0b3f7', { at: [-2.0 + i * 0.19, 0.34 + 0.1 * Math.sin(i * 2), -3.42 - 0.1 * Math.cos(i * 2.6)] }, 5);
    [[-1.7, 2.87], [-1.35, 2.98], [2.2, 3.05], [2.5, 2.9]].forEach(([px, pz], i) => {
      b.ball(0.11, i % 2 ? C.white : '#f7a9c0', { at: [px, 0.28, pz], scale: [1, 0.65, 1] }, 6).ball(0.05, C.butter, { at: [px, 0.35, pz] }, 5).leaf(0.3, 0.16, '#7cc48f', { at: [px, 0.08, pz] }, { turn: i, lift: 0.7, steps: 1 });
    });
  },
  solid: { x: -0.1, z: 0, w: 8.8, d: 6.3 },
} satisfies Model;
