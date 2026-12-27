import type { Builder, Model, Pose } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { eaves } from '../../../kit/parts/eaves';

/** Its front is mostly in the shade, under a cool sky: the palest warm colours all over, or it turns grey and lilac. */
const WHITE = '#fffff4';
const SHADE = '#fffaf0';
const TILE = '#f2f3f3';
const TILE_LIGHT = '#ffffff';
const TILE_DEEP = '#c6ccd6';
const SLIT = '#747d98';
const STONE = '#d6c7ae';
/** Between the stones. */
const JOINT = '#b3a08a';
const STONES = ['#e8dcc6', '#d2c3aa', '#dfd1b9', '#c9bcab', '#e6d3b0', '#dcd0c0'];

const ROOF = { tile: TILE, rib: TILE_LIGHT, dark: TILE_DEEP, edge: WHITE, under: SHADE, wallColor: WHITE };

/** A stone base that curves inwards as it rises, like an open fan. `w` and `d` are its top's; it spreads by `out` at the foot. `sides`: which ones have stones to see (0 front, 1 right, 2 back, 3 left). */
function rampart(b: Builder, w: number, d: number, h: number, out: number, sides: readonly number[], pose: Pose): void {
  const spread = (t: number) => out * Math.max(0, 1 - t) ** 1.9;
  b.group(pose, () => {
    b.box(w, 0.1, d, STONE, { at: [0, h - 0.1, 0] }, 0);
    for (let side = 0; side < 4; side++) {
      const [half, front] = side % 2 ? [d / 2, w / 2] : [w / 2, d / 2];
      b.group({ rot: [0, (side * Math.PI) / 2, 0] }, () => {
        b.loft([0, 0.25, 0.5, 0.75, 1].map((t) => [-1, 1].map((s) => [s * (half + spread(t)), h * t, front + spread(t)] as const)), JOINT, {}, '#9c8b78');
        if (!sides.includes(side)) return;
        const rows = Math.round(h / 0.55);
        const chance = (i: number, k: number) => Math.abs(Math.sin(i * 12.9 + k * 78.2 + side * 37.7 + w) * 43758.5) % 1;
        for (let i = 0; i < rows; i++) {
          const t = (i + 0.5) / rows;
          const rh = h / rows / 2;
          const tilt = -Math.atan((spread(t - 0.1) - spread(t + 0.1)) / (0.2 * h));
          const wide = half + spread(t);
          b.group({ at: [0, h * t, front + spread(t) + 0.035], rot: [tilt, 0, 0] }, () => {
            // The corners: long stones laid crosswise by turns.
            const long = (i + side) % 2 ? 1.05 : 0.6;
            for (const s of [-1, 1]) b.box(long, rh * 1.86, 0.16, i % 2 ? '#efe4cf' : '#e3d5bd', { at: [s * (wide - long / 2 + 0.045), -rh * 0.93, -0.05] }, 0);
            // Between them, stones of all sizes, fitted close. Some stick out.
            const [from, to] = [-wide + long + 0.02, wide - long - 0.02];
            const n = Math.max(1, Math.round((to - from) / 0.72));
            const cut = (k: number) => from + ((to - from) * (k + (k && k < n ? (chance(i, k) - 0.5) * 0.55 : 0))) / n;
            for (let k = 0; k < n; k++) {
              const [l, r, c] = [cut(k) + 0.035, cut(k + 1) - 0.035, chance(i + 9, k)];
              const [up, low, slant] = [rh * (0.86 + c * 0.16), -rh * (0.84 + chance(k, i) * 0.16), (c - 0.5) * 0.16];
              const stone = [[l + 0.12, low], [r - 0.1, low], [r, low + rh * (0.5 + c * 0.6)], [r - 0.1 - c * 0.08, up], [l + 0.08, up], [l, slant]] as const;
              b.relief(stone, c > 0.84 ? 0.09 : 0, STONES[Math.floor(c * 97) % STONES.length]);
            }
          });
        }
      });
    }
  });
}

/** A window with white bars. */
function slit(b: Builder, x: number, y: number, z: number, w = 0.34, h = 0.46): void {
  const pane = (px: number, pw: number, pz: number, color: string) => b.sheet([[px - pw / 2, y, pz], [px + pw / 2, y, pz], [px + pw / 2, y + h, pz], [px - pw / 2, y + h, pz]], color, [0, 0, 1]);
  pane(x, w, z + 0.02, SLIT);
  const n = Math.round(w / 0.15) - 1;
  for (let i = 0; i < n; i++) pane(x + ((i + 1) / (n + 1) - 0.5) * w, 0.06, z + 0.045, WHITE);
}

/** One storey: white walls and windows at `x` on each side: front, right, back, left. */
function storey(b: Builder, w: number, d: number, y: number, h: number, windows: readonly (readonly number[])[], sill = 0.45): void {
  windows.forEach((row, side) => b.group({ rot: [0, (side * Math.PI) / 2, 0] }, () => row.forEach((x) => slit(b, x, y + sill, (side % 2 ? w : d) / 2))));
  for (let side = 0; side < 4; side++) {
    const [half, front] = side % 2 ? [d / 2, w / 2] : [w / 2, d / 2];
    // Its own colour at the foot too: no darker there, as every storey would be a grey band.
    b.group({ rot: [0, (side * Math.PI) / 2, 0] }, () => b.loft([y, y + h].map((at) => [[-half, at, front], [half, at, front]] as const), WHITE, {}, WHITE));
  }
}

/** The gables on the roofs: a tiled wave or a point over a white wall, `depth` deep, its front at z = 0. */
function gable(b: Builder, kind: 'point' | 'wave', w: number, h: number, depth: number, pose: Pose): void {
  const n = kind === 'wave' ? 8 : 4;
  const line = Array.from({ length: n + 1 }, (_, i) => {
    const u = (i / n) * 2 - 1;
    const a = Math.abs(u);
    return [(u * w) / 2, h * (kind === 'wave' ? Math.cos((Math.min(1, a * 1.12) * Math.PI) / 2) ** 1.7 + 0.1 * a ** 4 : 1 - a * 1.22 + 0.22 * a * a)] as const;
  });
  b.group(pose, () => {
    b.loft([line.map(([x, y]) => [x, y + 0.1, 0.05] as const), line.map(([x, y]) => [x, y + 0.1, -depth] as const)], TILE);
    // The wall, and a thick white edge with tiles on it.
    b.relief([[-w / 2, -0.12], ...line, [w / 2, -0.12]], 0.05, SHADE, { at: [0, 0, -0.14] });
    b.loft([line.map(([x, y]) => [x * 0.97, y - 0.13, 0.06] as const), line.map(([x, y]) => [x, y + 0.08, 0.06] as const)], WHITE);
    b.loft([line.map(([x, y]) => [x * 0.97, y - 0.13, -0.1] as const), line.map(([x, y]) => [x * 0.97, y - 0.13, 0.06] as const)], SHADE);
    const top = line.map(([x, y]) => [x * 1.02, y + 0.12, 0.03] as const);
    b.tube(top, [0.075, 0.07, 0.07, 0.07, 0.075], TILE_DEEP, {}, 4, 1);
    for (const z of [-0.4, -0.8]) if (-z < depth - 0.1) b.tube(line.map(([x, y]) => [x, y + 0.1, z] as const), [0.06, 0.06], TILE_LIGHT, {}, 3, 1);
    // A ridge back to the tower, and a pendant.
    b.tube([[0, h + 0.17, 0.12], [0, h + 0.14, -depth]], [0.1, 0.075], TILE_DEEP, {}, 5, 1);
    b.ball(0.1, TILE_DEEP, { at: [0, h - 0.24, 0.07], scale: [1, 1.25, 0.5] }, 6);
    if (kind === 'point') b.box(w * 0.24, h * 0.16, 0.06, SLIT, { at: [0, h * 0.12, -0.12] }, 0);
  });
}

/** A shachi, half fish and half tiger, that keeps fires away: head down on the ridge, tail up. */
function shachi(b: Builder, s: number, pose: Pose): void {
  b.group({ ...pose, scale: s }, () => {
    b.tube([[0.1, 0.08, 0], [-0.12, 0.2, 0], [-0.14, 0.5, 0], [0.06, 0.78, 0]], [0.2, 0.23, 0.15, 0.06], C.gold, {}, 7, 2, '#d8a944');
    b.ball(0.19, C.gold, { at: [0.12, 0.14, 0], scale: [1.1, 0.9, 1] }, 8);
    for (const z of [-1, 1]) {
      b.leaf(0.42, 0.3, '#f4d67c', { at: [0.02, 0.72, 0], rot: [0, 0, 0.1] }, { turn: z * 0.9 + (z < 0 ? Math.PI * 0 : 0), lift: 1.05, droop: -0.3, steps: 2, wide: 0.7 });
      b.leaf(0.26, 0.2, '#f4d67c', { at: [-0.05, 0.25, z * 0.16] }, { turn: z > 0 ? 0 : Math.PI, lift: 0.5, droop: 0.3, steps: 2 });
      b.ball(0.035, C.ink, { at: [0.2, 0.22, z * 0.13] }, 5);
    }
  });
}

/** A small keep: `extra` gives it one more storey. */
function smallKeep(b: Builder, y0: number, w: number, d: number, extra: boolean, windows: readonly (readonly number[])[], wave: number | null, pose: Pose): void {
  b.group(pose, () => {
    let y = y0;
    for (let i = 0; i < (extra ? 2 : 1); i++) {
      const [sw, sd] = [w - i * 0.35, d - i * 0.35];
      storey(b, sw, sd, y, 1.12, windows, 0.36);
      eaves(b, { ...ROOF, w: sw + 0.95, d: sd + 0.95, h: 0.42, top: [sw - 0.35, sd - 0.35], wall: [sw, sd], ribs: 0.62, thick: 0.1, ridge: 0.07, lift: 0.2 }, { at: [0, y + 1, 0] });
      y += 1.4;
    }
    const [tw, td] = [w - (extra ? 0.7 : 0.35), d - (extra ? 0.7 : 0.35)];
    storey(b, tw, td, y, 1.05, windows.map((r) => r.slice(0, 2).map((x) => (r.length > 2 ? x * 0.8 + 0.24 : x * 0.8))), 0.4);
    // One shows its gable in front.
    const across = tw > td + 0.3;
    eaves(b, { ...ROOF, w: (across ? tw : td) + 1, d: (across ? td : tw) + 0.95, h: 1.05, gable: 0.5, wall: across ? [tw, td] : [td, tw], ribs: 0.6, thick: 0.1, ridge: 0.075, lift: 0.22 }, { at: [0, y + 0.92, 0], rot: [0, across ? 0 : Math.PI / 2, 0] });
    if (wave !== null) b.group({ rot: [0, wave, 0] }, () => gable(b, 'wave', 1.25, 0.42, 0.7, { at: [0, y0 + 1.16, (wave % Math.PI ? w : d) / 2 + 0.42] }));
  });
}

/** A roofed gallery between two towers, along x. */
function gallery(b: Builder, y: number, w: number, d: number, back: readonly number[], pose: Pose): void {
  b.group(pose, () => {
    storey(b, w, d, y, 1, [[], [], back], 0.3);
    eaves(b, { ...ROOF, w: w + 0.6, d: d + 0.8, h: 0.75, wall: [w, d], ribs: 0.7, thick: 0.1, ridge: 0.075, lift: 0.1 }, { at: [0, y + 0.92, 0] });
  });
}

/** A garden pine: a leaning trunk with flat clouds of needles. */
function pine(b: Builder, s: number, pose: Pose): void {
  b.group({ ...pose, scale: s }, () => {
    b.tube([[0, 0, 0], [0.18, 0.8, 0], [-0.1, 1.5, 0.05], [0.1, 2.3, 0]], [0.2, 0.15, 0.12, 0.06], C.woodDeep, {}, 6);
    for (const [x, y, z, r] of [[-0.62, 1.45, 0.2, 0.62], [0.68, 1.75, -0.1, 0.6], [-0.2, 2.15, -0.3, 0.55], [0.12, 2.6, 0.05, 0.56]] as const) b.blob(r, C.leafDeep, { at: [x, y, z], scale: [1.15, 0.5, 1] }, { foot: '#5a9f7d', seed: x * 9 });
  });
}

const BASE = 3.3;

function mainKeep(b: Builder): void {
  const pair = (x: number) => [x - 0.24, x + 0.24];
  // Each storey: wall [w, d], its foot, its height; then its roof's overhang and rise.
  const floors = [
    { w: 6, d: 5, y: BASE, h: 1.35 },
    { w: 5.55, d: 4.55, y: 4.95, h: 1.5 },
    { w: 4.85, d: 3.85, y: 6.8, h: 1.35 },
    { w: 4.05, d: 3.1, y: 8.5, h: 1.3 },
  ];
  const windows = [
    [[...pair(-2.1), ...pair(-0.7), ...pair(0.7), ...pair(2.1)], [...pair(-1.5), ...pair(0), ...pair(1.5)], [...pair(-1.9), ...pair(0), ...pair(1.9)], pair(1.4)],
    [[...pair(-2.1), ...pair(2.1)], [...pair(-1.55), ...pair(1.55)], [...pair(-1.8), ...pair(0), ...pair(1.8)], [...pair(-1.55), ...pair(1.55)]],
    [[...pair(-1.75), 0, ...pair(1.75)], [], [...pair(-1.6), ...pair(1.6)], []],
    [[...pair(-1.35), ...pair(1.35)], pair(0), pair(0), pair(0)],
  ];
  floors.forEach(({ w, d, y, h }, i) => {
    storey(b, w, d, y, h, windows[i], 0.5);
    const next = floors[i + 1] ?? { w: 3.3, d: 2.4 };
    eaves(b, { ...ROOF, w: w + 1.15, d: d + 1.15, h: 0.46, top: [next.w, next.d], wall: [w, d], ribs: 0.55, thick: 0.17, ridge: 0.085, lift: 0.3 }, { at: [0, y + h - 0.14, 0] });
  });
  // The great latticed window, under the wave.
  b.box(2.3, 0.72, 0.1, SLIT, { at: [0, 5.36, 2.27] }, 0);
  for (let i = 0; i < 9; i++) b.box(0.11, 0.72, 0.1, WHITE, { at: [(i - 4) * 0.255, 5.36, 2.31] }, 0);
  b.box(2.5, 0.1, 0.2, WHITE, { at: [0, 5.28, 2.3] }, 0);

  // The top storey: a watch room, windows nearly all round.
  storey(b, 3.3, 2.4, 10.1, 1.35, [[-1.1, -0.55, 0, 0.55, 1.1], [-0.6, 0, 0.6], [-1.1, -0.55, 0.55, 1.1], [-0.6, 0, 0.6]], 0.55);
  eaves(b, { ...ROOF, w: 4.9, d: 3.95, h: 1.85, gable: 0.48, wall: [3.3, 2.4], ribs: 0.46, thick: 0.17, ridge: 0.095, lift: 0.34 }, { at: [0, 11.3, 0] });
  for (const s of [-1, 1]) shachi(b, 1.05, { at: [s * 1.3, 13.49, 0], rot: [0, s > 0 ? Math.PI : 0, 0] });

  for (const turn of [0, Math.PI]) {
    b.group({ rot: [0, turn, 0] }, () => {
      gable(b, 'wave', 3.3, 0.85, 1, { at: [0, 6.42, 2.88] });
      if (!turn) for (const x of [-1.25, 1.25]) gable(b, 'point', 1.9, 0.95, 1.2, { at: [x, 8.12, 2.36] });
      gable(b, 'point', 1.9, 0.9, 1.1, { at: [0, turn ? 8.12 : 9.78, turn ? 2.36 : 1.98] });
      if (!turn) gable(b, 'wave', 1.8, 0.48, 0.9, { at: [0, 11.46, 1.96] });
    });
  }
  // On the sides one gable is as wide as the tower.
  for (const s of [-1, 1]) {
    b.group({ rot: [0, (s * Math.PI) / 2, 0] }, () => {
      gable(b, 'point', 3.7, 1.7, 1.1, { at: [0, 6.5, 3.12] });
      gable(b, 'wave', 1.7, 0.5, 0.8, { at: [0, 9.74, 2.44] });
    });
  }
}

/** The main keep's middle. */
const [MX, MZ] = [1.7, 1.35];

export default {
  draw: (b) => {
    rampart(b, 6.2, 5.2, BASE, 0.95, [0, 1, 3], { at: [MX, 0, MZ] });
    b.group({ at: [MX, 0, MZ] }, () => mainKeep(b));

    // The three small keeps behind it and to its left, with galleries between them.
    rampart(b, 2.7, 6.3, 2.2, 0.45, [0, 2, 3], { at: [-3.95, 0, -1.6] });
    rampart(b, 7.2, 2.5, 2.2, 0.45, [1, 2], { at: [0.7, 0, -3.5] });
    smallKeep(b, 2.2, 2.3, 2.35, false, [[-0.6, 0, 0.6], [0], [], [-0.5, 0.5]], 0, { at: [-3.95, 0, 0.35] });
    smallKeep(b, 2.2, 2.6, 2.2, true, [[], [-0.4, 0.4], [-0.6, 0, 0.6], [-0.5, 0.5]], Math.PI, { at: [-3.95, 0, -3.5] });
    smallKeep(b, 2.2, 2.6, 2.2, false, [[], [-0.5, 0.5], [-0.6, 0, 0.6], []], Math.PI, { at: [3.05, 0, -3.5] });
    gallery(b, 2.2, 1.9, 1.7, [0], { at: [-3.95, 0, -1.6], rot: [0, Math.PI / 2, 0] });
    gallery(b, 2.2, 4.8, 1.7, [-1.2, -0.4, 0.4, 1.2], { at: [-0.5, 0, -3.6] });
    gallery(b, 2.2, 1.6, 1.5, [], { at: [-1.9, 0, 0.35] });

    // A low white wall with loopholes, and a garden pine behind it.
    b.group({ at: [-3.85, 0, 3.5] }, () => {
      b.box(3.3, 0.45, 0.75, STONE, {}, 0.08).box(3.2, 0.95, 0.42, WHITE, { at: [0, 0.4, 0] }, 0);
      eaves(b, { ...ROOF, w: 3.6, d: 1.05, h: 0.4, wall: [3.2, 0.42], ribs: 0.5, thick: 0.08, ridge: 0.07, lift: 0.08 }, { at: [0, 1.28, 0] });
      for (const [i, x] of [-1.15, -0.4, 0.4, 1.15].entries()) b.group({ at: [x, 0.92, 0.21] }, () => (i % 2 ? b.relief([[-0.15, -0.12], [0.15, -0.12], [0, 0.15]], 0.02, SLIT) : b.box(0.16, 0.3, 0.02, SLIT, { at: [0, -0.15, 0.01] }, 0)));
    });
    pine(b, 0.95, { at: [-4.4, 0, 2.55], rot: [0, 0.4, 0] });
    pine(b, 1, { at: [4.75, 0, -4.6], rot: [0, 2.6, 0] });
  },
  solid: [
    { x: MX, z: MZ, w: 7.9, d: 6.9 },
    { x: -3.95, z: -0.55, w: 3.5, d: 8.9 },
    { x: 1.3, z: -3.6, w: 7.4, d: 3 },
  ],
} satisfies Model;
