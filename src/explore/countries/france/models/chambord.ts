import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { archLine } from '../../../kit/parts/arches';

const WALL = '#fffaee';
const CREAM = '#f7ecd9';
const TRIM = '#e9dac6';
const SLATE = '#8d9dc2';
const SLATE_DEEP = '#7787b0';
const NIGHT = '#8289b0';
const TILE = '#9aa5c6';

/** The keep's walls, and those of the lower wings. */
const KEEP = 4.95;
const WING = 3.05;
const FLOOR = 1.5;
/** Where the towers stand: the keep's four, and the two at the ends of the front. */
const IN = 2.75;
const OUT = 6.55;
const R = 1.45;

const pane = (b: Builder, w: number, h: number, x: number, y: number, z: number, color = NIGHT) =>
  b.relief([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], 0, color, { at: [x, y, z] });

/** A tall window with its stone cross, on a wall at z. */
function win(b: Builder, x: number, y: number, z: number, h = 0.8): void {
  pane(b, 0.58, h + 0.14, x, y - 0.07, z + 0.012, TRIM);
  pane(b, 0.42, h, x, y, z + 0.024);
  pane(b, 0.06, h, x, y, z + 0.036, WALL);
  pane(b, 0.42, 0.06, x, y + h * 0.62, z + 0.036, WALL);
}

/** Rows of windows with flat pillars between, on a wall `w` wide facing +z. */
function wall(b: Builder, w: number, floors: number, n: number, z: number): void {
  for (let f = 0; f < floors; f++) {
    for (let i = 0; i < n; i++) win(b, ((i + 0.5) / n - 0.5) * w, 0.36 + f * FLOOR, z);
    b.box(w, 0.1, 0.1, TRIM, { at: [0, (f + 1) * FLOOR - 0.12, z] }, 0);
  }
  for (let i = 0; i <= n; i++) pane(b, 0.13, floors * FLOOR - 0.2, (i / n - 0.5) * w, 0, z + 0.06, CREAM);
}

/** A lantern: a ring of little pillars under a dome. */
function lantern(b: Builder, r: number, pose: Parameters<Builder['group']>[0]): void {
  b.group(pose, () => {
    b.cyl(r * 1.2, r * 1.3, r * 0.4, TRIM, {}, 8).lathe([[r * 0.6, 0], [r * 0.6, r * 1.9]], NIGHT, { at: [0, r * 0.3, 0] }, 7);
    b.ring(6, r * 0.88, () => b.lathe([[r * 0.2, r * 0.35], [r * 0.2, r * 2.05]], WALL, {}, 4));
    b.lathe([[0, 2], [1.28, 2], [1.28, 2.25], [0.95, 2.35], [0.84, 2.95], [0.2, 3.45], [0.24, 3.75], [0, 4.5]].map(([x, y]) => [x * r, y * r] as const), SLATE, {}, 9);
    b.ball(r * 0.24, C.gold, { at: [0, r * 4.4, 0] }, 5);
  });
}

/** A chimney as Chambord has them: white, tall and dressed up, with slate diamonds. */
function chimney(b: Builder, x: number, y: number, z: number, h: number, turn = 0): void {
  b.group({ at: [x, y, z], rot: [0, turn, 0] }, () => {
    b.box(0.62, h, 0.42, WALL, {}, 0).box(0.76, 0.13, 0.56, TRIM, { at: [0, h * 0.42, 0] }, 0);
    b.box(0.8, 0.16, 0.6, TRIM, { at: [0, h - 0.06, 0] }, 0);
    for (const s of [-1, 1]) b.lathe([[0.12, 0], [0.09, 0.26], [0, 0.22]], '#e3b09a', { at: [s * 0.17, h + 0.08, 0] }, 6);
    for (const s of [0, Math.PI]) b.group({ rot: [0, s, 0] }, () => {
      b.relief([[0, -0.2], [0.17, 0], [0, 0.2], [-0.17, 0]], 0, TILE, { at: [0, h * 0.74, 0.225] });
      pane(b, 0.26, h * 0.2, 0, h * 0.14, 0.225, TILE);
    });
  });
}

/** A dormer: a window with a tall carved gable, its foot in the slope of the roof. */
function dormer(b: Builder, s: number, pose: Parameters<Builder['group']>[0]): void {
  b.group(pose, () => b.group({ scale: s }, () => {
    b.box(0.8, 1.05, 0.9, WALL, { at: [0, 0, -0.45] }, 0);
    win(b, 0, 0.18, 0, 0.7);
    b.box(0.98, 0.12, 0.2, TRIM, { at: [0, 1, -0.05] }, 0);
    b.relief([[-0.44, 0], [0.44, 0], [0.3, 0.3], [0.14, 0.42], [0, 0.85], [-0.14, 0.42], [-0.3, 0.3]], 0.14, WALL, { at: [0, 1.1, -0.1] });
    b.relief([[0.44, 0], [-0.44, 0], [-0.3, 0.3], [0, 0.85], [0.3, 0.3]], 0, WALL, { at: [0, 1.1, -0.1], rot: [0, Math.PI, 0] });
    b.relief([[0, -0.13], [0.11, 0], [0, 0.13], [-0.11, 0]], 0, TILE, { at: [0, 1.36, 0.05] });
    for (const x of [-0.44, 0.44]) b.cone(0.09, 0.42, TRIM, { at: [x, 1.12, 0] }, 4);
  }));
}

/** A fat round tower, its rows of windows only where they show. */
function tower(b: Builder, h: number, floors: number, cone: number, from: number, to: number): void {
  const line: [number, number][] = [[R + 0.16, 0], [R, 0.32]];
  for (let f = 1; f <= floors; f++) line.push([R, f * FLOOR - 0.12], [R + 0.08, f * FLOOR - 0.06], [R, f * FLOOR]);
  line.push([R + 0.17, h - 0.02], [R + 0.17, h + 0.16]);
  b.lathe(line, WALL, {}, 17);
  const n = Math.round((to - from) / 0.72);
  for (let i = 0; i <= n; i++) b.group({ rot: [0, from + ((to - from) * i) / n, 0] }, () => {
    for (let f = 0; f < floors; f++) win(b, 0, 0.42 + f * FLOOR, R + 0.02, 0.74);
    b.group({ rot: [0, 0.36, 0] }, () => pane(b, 0.13, h - 0.4, 0, 0.36, R + 0.09, TRIM));
  });
  b.lathe([[R + 0.22, 0], [R + 0.06, 0.12], [R * 0.6, cone * 0.52], [0.32, cone]], SLATE, { at: [0, h + 0.14, 0] }, 17, SLATE_DEEP);
}

/** A steep slate roof on a w × d base, with a flat ridge. */
function hipped(b: Builder, w: number, d: number, h: number, pose: Parameters<Builder['group']>[0], cut = 0.42): void {
  const [tw, td] = [w / 2 - cut * h, d / 2 - cut * h];
  b.group(pose, () => {
    const low = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]];
    const top = [[-tw, td], [tw, td], [tw, -td], [-tw, -td]];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const out: [number, number, number] = [low[i][0] + low[j][0], 1, low[i][1] + low[j][1]];
      b.sheet([[low[i][0], 0, low[i][1]], [low[j][0], 0, low[j][1]], [top[j][0], h, top[j][1]], [top[i][0], h, top[i][1]]], i % 2 ? SLATE_DEEP : SLATE, out);
    }
    b.box(2 * tw + 0.16, 0.14, 2 * td + 0.16, TRIM, { at: [0, h - 0.04, 0] }, 0);
  });
}

function keep(b: Builder): void {
  const side = 2 * IN;
  b.box(side + 0.9, KEEP, side + 0.9, WALL, {}, 0);
  for (let i = 0; i < 4; i++) b.group({ rot: [0, (i * Math.PI) / 2, 0] }, () => {
    wall(b, side - 2 * R + 0.2, 3, 3, IN + 0.45);
    b.group({ at: [IN, 0, IN] }, () => tower(b, KEEP, 3, 2.5, -0.65, Math.PI / 2 + 0.65));
    // The rail of the roof terrace.
    b.box(2.9, 0.12, 0.12, TRIM, { at: [0, KEEP + 0.42, IN + 0.42] }, 0);
    for (let k = -2; k <= 2; k++) b.box(0.14, 0.4, 0.1, WALL, { at: [k * 0.6, KEEP + 0.04, IN + 0.42] }, 0);
    // One arm of the cross of roofs, with its dormers and chimneys.
    b.group({ at: [0, KEEP, 1.75] }, () => {
      b.box(2.3, 0.95, 1.9, WALL, {}, 0).box(2.45, 0.12, 2.05, TRIM, { at: [0, 0.9, 0] }, 0);
      for (const x of [-0.75, 0.75]) win(b, x, 0.12, 0.95, 0.62);
      hipped(b, 2.4, 2, 1.75, { at: [0, 1, 0] }, 0.36);
      dormer(b, 0.95, { at: [0, 0.75, 1.03] });
    });
    // Around each round tower's roof: two dormers, chimneys and a lantern.
    b.group({ at: [IN, KEEP + 0.12, IN], rot: [0, Math.PI / 4, 0] }, () => {
      for (const t of [-0.75, 0.75]) b.group({ rot: [0, t, 0] }, () => dormer(b, 0.85, { at: [0, 0.05, R - 0.12] }));
      chimney(b, 0, 0.55, 0.85, 2.15);
      lantern(b, 0.36, { at: [0, 2.45, 0] });
    });
    chimney(b, 1.45, KEEP + 0.1, 2.3, 2.7, Math.PI / 2);
    chimney(b, -1.42, KEEP + 0.1, 1.55, 3.3, 0);
    chimney(b, 0.72, KEEP + 1.6, 0.95, 2.1, i % 2 ? 0 : Math.PI / 2);
  });
  b.box(5.6, 0.1, 5.6, CREAM, { at: [0, KEEP, 0] }, 0);

  // The great lantern over the double stair: arches, flying props, and the lily on top.
  b.group({ at: [0, KEEP + 0.9, 0] }, () => {
    b.cyl(0.92, 1.02, 2, WALL, {}, 8).cyl(1.15, 1.05, 0.16, TRIM, { at: [0, 1.95, 0] }, 8);
    b.cyl(0.66, 0.66, 1.35, NIGHT, { at: [0, 2.05, 0] }, 8);
    b.ring(8, 0.86, () => {
      b.box(0.24, 1.35, 0.26, WALL, { at: [0, 2.08, 0] }, 0);
      b.box(0.14, 0.2, 0.75, TRIM, { at: [0, 2.75, 0.1], rot: [0.75, 0, 0] }, 0);
      b.cone(0.11, 0.5, TRIM, { at: [0, 2.2, 0.34] }, 4);
    });
    b.lathe([[1.15, 0], [1.15, 0.16], [0.74, 0.22], [0.64, 0.7], [0.46, 0.95]], WALL, { at: [0, 3.4, 0] }, 12);
    b.ring(8, 0.98, () => b.cone(0.12, 0.55, TRIM, { at: [0, 3.55, 0] }, 4).box(0.1, 0.5, 0.42, TRIM, { at: [0, 3.56, -0.32] }, 0));
    lantern(b, 0.42, { at: [0, 4.3, 0] });
    b.group({ at: [0, 6.35, 0] }, () => {
      for (const t of [0, Math.PI / 2]) b.group({ rot: [0, t, 0] }, () => {
        b.leaf(0.55, 0.26, C.gold, {}, { lift: 1.5, droop: 0.1, steps: 2 });
        for (const s of [0, Math.PI]) b.leaf(0.42, 0.18, C.gold, {}, { turn: s, lift: 1.2, droop: 1.9, steps: 2 });
      });
    });
  });
}

/** One wing of the front, with the tower at its end, and the low walls going back from it. */
function wing(b: Builder, s: number): void {
  const [from, to] = [IN + R - 0.2, OUT - R + 0.2];
  const mid = (from + to) / 2;
  b.group({ at: [s * mid, 0, IN - 0.1] }, () => {
    const w = to - from;
    b.box(w, WING, 2.1, WALL, {}, 0).box(w, 0.14, 2.3, TRIM, { at: [0, WING - 0.04, 0] }, 0);
    for (const t of [0, Math.PI]) b.group({ rot: [0, t, 0] }, () => wall(b, w, 2, 1, 1.05));
    hipped(b, w + 0.5, 2.2, 1.15, { at: [0, WING + 0.1, 0] }, 0.3);
    chimney(b, 0, WING + 0.5, -0.4, 1.7, 0);
  });
  b.group({ at: [s * OUT, 0, IN] }, () => {
    tower(b, WING + 0.3, 2, 2.6, s > 0 ? -0.9 : -Math.PI - 0.35, s > 0 ? Math.PI + 0.35 : 0.9);
    lantern(b, 0.4, { at: [0, WING + 2.8, 0] });
    for (const t of [0.3, 1.9]) b.group({ rot: [0, s * t, 0] }, () => dormer(b, 0.85, { at: [0, WING + 0.35, R - 0.12] }));
    for (const t of [1.1, 2.9]) b.group({ rot: [0, s * t, 0] }, () => chimney(b, 0, WING + 0.7, 0.95, 1.9));
  });
  // The low court behind: a terrace on one floor of rooms, ending in a round corner.
  b.group({ at: [s * OUT, 0, -1.8] }, () => {
    b.box(1.5, 1.55, 6.6, WALL, {}, 0).box(1.7, 0.14, 6.8, TRIM, { at: [0, 1.5, 0] }, 0);
    for (const t of [-1, 1]) b.group({ rot: [0, (t * Math.PI) / 2, 0] }, () => wall(b, 5, 1, 4, 0.75));
  });
  b.group({ at: [s * OUT, 0, -5] }, () => {
    b.cyl(1.25, 1.32, 1.55, WALL, {}, 13).cyl(1.38, 1.38, 0.16, TRIM, { at: [0, 1.5, 0] }, 13).cone(1.3, 0.85, SLATE, { at: [0, 1.64, 0] }, 13);
    b.ball(0.12, C.gold, { at: [0, 2.5, 0] }, 6);
    for (const t of [0.6, 1.4, 2.2, 3]) b.group({ rot: [0, s * t, 0] }, () => win(b, 0, 0.4, 1.3, 0.72));
  });
  b.group({ at: [s * 3.4, 0, -5.2] }, () => {
    b.box(4.4, 1.55, 1.2, WALL, {}, 0).box(4.4, 0.14, 1.4, TRIM, { at: [0, 1.5, 0] }, 0);
    for (const t of [0, Math.PI]) b.group({ rot: [0, t, 0] }, () => wall(b, 3.8, 1, 3, 0.6));
  });
  // Clipped trees and a flower bed by the way in.
  for (const x of [1.45, 5]) b.lathe([[0, 0], [0.42, 0.1], [0.34, 0.6], [0, 1.15]], C.leafDeep, { at: [s * x, 0.14, 5] }, 9, '#5fa27e');
  b.box(2.4, 0.2, 0.55, C.leaf, { at: [s * 3.2, 0.14, 5] }, 0);
  for (let i = 0; i < 3; i++) b.blob(0.17, [C.coral, C.butter, '#f3b8cf'][i % 3], { at: [s * (2.3 + i * 0.9), 0.4, 5] }, { detail: 0 });
}

export default {
  draw: (b) => {
    b.box(16.2, 0.16, 12, '#f3e8d2', { at: [0, 0, -0.4] }, 0);
    // Lawns in the court.
    for (const s of [-1, 1]) b.box(1.5, 0.05, 3.6, C.leafLight, { at: [s * 4.8, 0.15, -1.9] }, 0);
    b.group({ at: [0, 0.14, 0] }, () => {
      keep(b);
      for (const s of [-1, 1]) wing(b, s);
      // The front door, and the gate at the back.
      b.group({ at: [0, 0, IN + 0.5] }, () => {
        b.box(1.15, 1.42, 0.2, CREAM, {}, 0).relief(archLine(0.75, 1.15, 3), 0.03, '#a5806c', { at: [0, 0, 0.1] });
        b.box(1.5, 0.12, 0.7, TRIM, { at: [0, 0, 0.35] }, 0);
      });
      b.group({ at: [0, 0, -5.2] }, () => {
        b.box(2.5, 2.1, 1.35, WALL, {}, 0).box(2.7, 0.16, 1.55, TRIM, { at: [0, 2.05, 0] }, 0);
        hipped(b, 2.6, 1.45, 1, { at: [0, 2.18, 0] }, 0.4);
        for (const t of [0, Math.PI]) b.group({ rot: [0, t, 0] }, () => b.relief(archLine(1.3, 1.75, 3), 0.05, TRIM, { at: [0, 0, 0.67] }).relief(archLine(1, 1.55, 3), 0, '#a5806c', { at: [0, 0, 0.74] }));
      });
    });
  },
  solid: [
    { z: -0.1, w: 8.7, d: 8.7 },
    { x: 0, z: 2.7, w: 16, d: 3.1 },
    { x: 0, z: -5.2, w: 16, d: 2 },
    { x: -OUT, z: -1.8, w: 2.4, d: 7 },
    { x: OUT, z: -1.8, w: 2.4, d: 7 },
    // The flower beds.
    { x: -3.2, z: 5, w: 4.2, d: 0.8 },
    { x: 3.2, z: 5, w: 4.2, d: 0.8 },
  ],
} satisfies Model;
