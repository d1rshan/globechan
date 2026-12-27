import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { archLine } from '../../../kit/parts/arches';

const GRANITE = '#efe0c9';
const LIGHT = '#fbf0dc';
const SHADE = '#d9c6b0';
const RAMPART = '#e6d3b8';
const SLATE = '#8b99ba';
const SLATE_DEEP = '#7685aa';
const NIGHT = '#7f86ac';
const ROCK = '#bdb4b4';
const ROCK_DEEP = '#a49ca4';

/** Where the abbey stands. */
const TOP = 5.5;
/** The middle of the ramparts' line, and how far round the front it goes (radians from +z). */
const RING = 6.55;
const ENDS = 1.95;

/** The rock: streets in steps at the front, wilder at the back. */
function ground(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const back = Math.max(0, Math.min(1, 0.3 - z / 5));
  // At the front it stops short behind the ramparts.
  const edge = 5.9 + Math.max(0, Math.min(1, -z / 2 - 0.6)) * 0.5;
  if (r > edge) return Math.max(-0.3, 1.05 - (r - edge) * (z > -1.2 ? 2.4 : 1.5));
  const t = Math.max(0, Math.min(1, (6.4 - r) / 3.7));
  const rough = back * 0.35 * (Math.sin(x * 2.3 + z) + Math.sin(z * 3.1 - x * 1.7)) * Math.sin(t * Math.PI);
  return 1.05 + (TOP - 1.05) * (t ** (1 - back * 0.3)) + rough;
}

const polar = (turn: number, r: number): [number, number] => [Math.sin(turn) * r, Math.cos(turn) * r];

/** A roof with its ridge along z, its gables in the wall's colour. */
function roof(b: Builder, w: number, d: number, y: number, h: number, color: string, wall: string): void {
  b.relief([[-w / 2, 0], [w / 2, 0], [0, h]], d, wall, { at: [0, y, -d / 2] });
  b.relief([[w / 2, 0], [-w / 2, 0], [0, h]], 0, wall, { at: [0, y, -d / 2], rot: [0, Math.PI, 0] });
  const [out, t] = [0.1, 0.09];
  const low = -out * (h / (w / 2));
  for (const s of [-1, 1]) {
    b.group({ at: [0, y, 0] }, () => {
      const line: [number, number][] = [[0, h + t], [0, h], [s * (w / 2 + out), low], [s * (w / 2 + out), low + t]];
      b.relief(line, d + 0.16, color, { at: [0, 0, -d / 2 - 0.08] });
      b.relief(line.map(([x, v]): [number, number] => [-x, v]), 0, color, { at: [0, 0, -d / 2 - 0.08], rot: [0, Math.PI, 0] });
    });
  }
}

const pane = (b: Builder, w: number, h: number, x: number, y: number, z: number, color = NIGHT) =>
  b.relief([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], 0, color, { at: [x, y, z] });

/** A village house, sunk a little so the slope never shows under it. */
function house(b: Builder, i: number, w: number, h: number, d: number): void {
  const wall = [LIGHT, '#f6dccb', '#f3e6cf', '#ebe3e6'][i % 4];
  const tiles = [SLATE, SLATE_DEEP, '#c99a86', SLATE][(i * 3) % 4];
  b.box(w, h + 0.9, d, wall, { at: [0, -0.9, 0] }, 0);
  roof(b, w, d, h, w * 0.62, tiles, wall);
  b.box(0.2, 0.55, 0.22, '#e3b8a2', { at: [w * 0.27, h + w * 0.2, -d * 0.2] }, 0);
  for (const s of [-1, 1]) pane(b, w * 0.2, h * 0.32, s * w * 0.25, h * 0.55, d / 2 + 0.015, i % 3 ? NIGHT : '#ffe2a0');
  pane(b, w * 0.26, h * 0.42, i % 2 ? 0 : -w * 0.2, 0, d / 2 + 0.015, ['#a8786a', '#7fa9b8', '#8fb88f'][i % 3]);
  if (i % 3 === 0) b.box(w * 0.3, 0.1, 0.12, i % 2 ? C.coral : C.butter, { at: [w * 0.25, h * 0.46, d / 2 + 0.05] }, 0);
  // Side windows, for whoever goes round.
  for (const s of [-1, 1]) b.group({ rot: [0, (s * Math.PI) / 2, 0] }, () => pane(b, 0.22, h * 0.32, 0, h * 0.5, w / 2 + 0.015));
}

function village(b: Builder): void {
  // [turn, distance, width, height, depth], in rows up the hill; the gap in the middle is the street.
  const rows: [number, number, number, number, number][] = [];
  for (const t of [-1.72, -1.4, -1.1, -0.8, -0.5, 0.42, 0.72, 1.02, 1.32, 1.62]) rows.push([t, 5.35, 1.15, 1.05, 1]);
  for (const t of [-1.5, -1.12, -0.74, -0.36, 0.55, 0.93, 1.31]) rows.push([t, 4.25, 1.1, 1, 0.95]);
  for (const t of [-0.95, -0.5, 0.2, 0.68]) rows.push([t, 3.35, 1, 0.85, 0.85]);
  rows.forEach(([t, r, w, h, d], i) => {
    const [x, z] = polar(t + Math.sin(i * 5) * 0.03, r);
    b.group({ at: [x, ground(x, z) - 0.25, z], rot: [0, t + Math.sin(i * 7.3) * 0.22, 0] }, () => house(b, i, w * (1 + 0.1 * Math.sin(i * 3)), h * (1 + 0.22 * Math.sin(i * 2.1)), d));
  });
  // The street: steps from the gate, winding up to the abbey.
  const way: [number, number][] = [[0, 6.2], [0.02, 5.6], [0.06, 5.05], [-0.02, 4.6], [-0.1, 4.2], [-0.14, 3.8], [-0.12, 3.4], [-0.15, 3]];
  for (const [t, r] of way) {
    const [x, z] = polar(t, r);
    b.box(0.95, 0.5, 0.62, '#fdf3e0', { at: [x, ground(x, z) - 0.32, z], rot: [0, t, 0] }, 0);
  }
}

function tower(b: Builder, r: number, h: number, capped: boolean): void {
  b.lathe([[r * 1.18, -0.3], [r, h * 0.55], [r, h - 0.2], [r + 0.14, h - 0.08], [r + 0.14, h + 0.26], [r - 0.1, h + 0.26], [r - 0.1, h + 0.02], [0, h + 0.02]], RAMPART, {}, 12);
  if (capped) {
    b.lathe([[r + 0.24, h + 0.2], [r * 0.5, h + 0.85], [0, h + 1.5]], SLATE, {}, 12);
    b.ball(0.09, C.gold, { at: [0, h + 1.52, 0] }, 5);
  } else for (let i = 0; i < 6; i++) b.group({ rot: [0, (i * Math.PI) / 3, 0] }, () => b.box(0.24, 0.2, 0.2, LIGHT, { at: [0, h + 0.24, r + 0.02] }, 0));
  for (const t of [-0.6, 0.6]) b.group({ rot: [0, t, 0] }, () => pane(b, 0.12, 0.36, 0, h * 0.62, r + 0.02));
}

function ramparts(b: Builder): void {
  const H = 1.75;
  const posts = [-ENDS, -1.5, -1.05, -0.62, -0.2, 0.2, 0.62, 1.05, 1.5, ENDS];
  posts.forEach((t, i) => {
    const [x, z] = polar(t, RING);
    const gate = Math.abs(t) < 0.3;
    b.group({ at: [x, 0, z], rot: [0, t, 0] }, () => tower(b, gate ? 0.62 : 0.72, t === 0.2 ? 2.1 : gate ? 2.7 : 1.9, t === -0.2 || i === 0 || i === 7));
    const next = posts[i + 1];
    if (next === undefined || gate && t < 0) return;
    const [nx, nz] = polar(next, RING);
    const long = Math.hypot(nx - x, nz - z);
    b.group({ at: [(x + nx) / 2, 0, (z + nz) / 2], rot: [0, (t + next) / 2, 0] }, () => {
      b.box(long, H + 0.3, 0.5, RAMPART, { at: [0, -0.3, 0] }, 0).box(long, 0.12, 0.62, LIGHT, { at: [0, H - 0.22, 0] }, 0);
      for (let k = -2; k <= 2; k++) b.box(0.3, 0.26, 0.24, LIGHT, { at: [k * 0.44, H, 0.14] }, 0);
      pane(b, 0.12, 0.34, -0.5, 0.8, 0.27);
      pane(b, 0.12, 0.34, 0.5, 0.8, 0.27);
    });
  });
  // The King's Gate, with its portcullis half up.
  b.group({ at: [0, 0, RING] }, () => {
    b.box(1.8, 2.3, 0.7, GRANITE, {}, 0).box(1.9, 0.14, 0.86, LIGHT, { at: [0, 2.1, 0] }, 0);
    for (const x of [-0.5, 0, 0.5]) b.box(0.28, 0.26, 0.7, LIGHT, { at: [x, 2.28, 0] }, 0);
    b.relief(archLine(1.24, 1.62, 3), 0.06, LIGHT, { at: [0, 0, 0.35] });
    b.relief(archLine(0.98, 1.46, 3), 0, '#8a6f66', { at: [0, 0, 0.42] });
    for (const x of [-0.26, 0, 0.26]) b.box(0.05, 0.55, 0.04, '#c9b3a0', { at: [x, 0.8, 0.44] }, 0);
    b.box(0.84, 0.05, 0.05, '#c9b3a0', { at: [0, 0.95, 0.45] }, 0);
    b.box(0.42, 0.46, 0.06, C.coral, { at: [0, 1.6, 0.38] }, 0).box(0.14, 0.24, 0.05, C.butter, { at: [0, 1.7, 0.4] }, 0);
    b.box(1.5, 0.08, 1.5, '#fdf3e0', { at: [0, 0.2, 0.9] }, 0);
  });
}

/** A little stone pinnacle. */
function pinnacle(b: Builder, x: number, y: number, z: number, s = 1): void {
  b.box(0.24 * s, 0.5 * s, 0.24 * s, LIGHT, { at: [x, y, z] }, 0);
  b.cyl(0.03, 0.2 * s, 0.5 * s, SHADE, { at: [x, y + 0.5 * s, z], rot: [0, Math.PI / 4, 0] }, 4);
}

/** A wall with buttresses and tall windows between them, facing +z. */
function buttressed(b: Builder, w: number, h: number, n: number, win: number): void {
  for (let i = 0; i <= n; i++) {
    const x = (i / n - 0.5) * w;
    b.box(0.26, h * 0.93, 0.42, LIGHT, { at: [x, 0, 0.1] }, 0).box(0.32, 0.12, 0.5, SHADE, { at: [x, h * 0.93, 0.1] }, 0);
    if (i === n) continue;
    const mid = x + w / n / 2;
    b.relief(archLine(w / n - 0.42, h * win, 2), 0, NIGHT, { at: [mid, h * (0.9 - win), 0.02] });
  }
}

function abbey(b: Builder): void {
  b.group({ at: [0, TOP, 0] }, () => {
    // The great base, with the lodgings in front and the Marvel's tall wall behind.
    b.box(5.9, 3.1, 3.3, GRANITE, { at: [0, -1.4, 0] }, 0.1);
    b.group({ at: [0, -0.7, 1.65] }, () => buttressed(b, 5.6, 2.3, 7, 0.34));
    b.group({ at: [-0.3, 0, -1.9] }, () => {
      b.box(5, 4.1, 1.5, GRANITE, { at: [0, -2, 0] }, 0);
      b.group({ at: [0, 2.1, 0], rot: [0, Math.PI / 2, 0] }, () => roof(b, 1.5, 5, 0, 0.8, SLATE_DEEP, GRANITE));
      b.group({ at: [0, -1.9, -0.75], rot: [0, Math.PI, 0] }, () => {
        buttressed(b, 4.8, 3.9, 6, 0.24);
        for (let i = 0; i < 6; i++) pane(b, 0.24, 0.5, (i - 2.5) * 0.8, 1.5, 0.02);
      });
    });
    for (const [x, z, w, h, d, i] of [[1.75, 2.2, 1.5, 1.5, 1.3, 0], [2.95, 1.55, 1.2, 1.2, 1.3, 1], [-2.1, 2.1, 1.4, 1, 1, 2]] as const) {
      b.group({ at: [x, -0.9, z] }, () => {
        b.box(w, h + 1.7, d, i === 1 ? LIGHT : GRANITE, { at: [0, -0.7, 0] }, 0);
        roof(b, w, d, h + 1, w * 0.55, SLATE, GRANITE);
        for (const y of [0.5, 1.4]) for (const s of [-1, 1]) pane(b, 0.2, 0.42, s * w * 0.24, y * (h / 1.4), d / 2 + 0.02);
      });
    }
    // Round turrets on its corners.
    for (const [x, z, h] of [[-2.95, 1.6, 2.3], [2.95, -1.3, 2.4], [-2.95, -1.5, 2.6], [0.75, 2.6, 1.3]]) {
      b.cyl(0.36, 0.42, h + 1.2, LIGHT, { at: [x, -1.2, z] }, 9).lathe([[0.5, 0], [0.24, 0.5], [0, 1]], SLATE, { at: [x, h, z] }, 9);
    }
    b.box(6.1, 0.14, 3.5, LIGHT, { at: [0, 1.62, 0] }, 0);

    // The church on top, its choir to the east (+x).
    b.group({ at: [0, 1.7, 0.1] }, () => {
      for (const s of [0, Math.PI]) b.group({ at: [-0.2, 0, 0], rot: [0, s, 0] }, () => b.group({ at: [0, 0, 0.72] }, () => buttressed(b, 4.4, 1.4, 6, 0.55)));
      b.box(4.6, 1.5, 1.45, LIGHT, { at: [-0.2, 0, 0] }, 0);
      b.group({ at: [-0.2, 1.5, 0], rot: [0, Math.PI / 2, 0] }, () => roof(b, 1.45, 4.6, 0, 1.05, SLATE, LIGHT));
      // The arms.
      b.box(1.25, 1.5, 2.7, LIGHT, {}, 0);
      roof(b, 1.25, 2.7, 1.5, 0.95, SLATE, LIGHT);
      for (const s of [0, Math.PI]) b.group({ rot: [0, s, 0] }, () => b.relief(archLine(0.6, 1.25, 3), 0, NIGHT, { at: [0, 0.3, 1.37] }));
      // The west front.
      b.group({ at: [-2.5, 0, 0], rot: [0, -Math.PI / 2, 0] }, () => b.relief(archLine(0.7, 1.3, 3), 0, NIGHT, { at: [0, 0.2, 0.02] }));
      // The choir: rounded, ringed with pinnacles.
      b.group({ at: [2.05, 0, 0] }, () => {
        b.cyl(0.74, 0.74, 1.6, LIGHT, {}, 12).cone(0.86, 0.95, SLATE, { at: [0, 1.6, 0] }, 12);
        for (let i = 0; i <= 5; i++) {
          const t = (i / 5) * Math.PI;
          b.group({ rot: [0, t, 0] }, () => {
            pinnacle(b, 0, 0.75, 1.1);
            b.box(0.2, 0.8, 0.22, LIGHT, { at: [0, 0, 1.1] }, 0).box(0.12, 0.14, 0.55, SHADE, { at: [0, 1.1, 0.85], rot: [0.5, 0, 0] }, 0);
            if (i < 5) b.group({ rot: [0, Math.PI / 10, 0] }, () => b.relief(archLine(0.26, 0.85, 2), 0, NIGHT, { at: [0, 0.55, 0.75] }));
          });
        }
      });
      // The tower, the spire, and the gold archangel.
      b.box(1.35, 1.75, 1.35, LIGHT, { at: [0, 1.5, 0] }, 0.05).box(1.55, 0.16, 1.55, SHADE, { at: [0, 3.2, 0] }, 0);
      for (let i = 0; i < 4; i++) b.group({ rot: [0, (i * Math.PI) / 2, 0] }, () => {
        for (const x of [-0.3, 0.3]) b.relief(archLine(0.34, 0.95, 2), 0, NIGHT, { at: [x, 2.15, 0.69] });
        pinnacle(b, 0.64, 3.3, 0.64, 0.9);
      });
      b.lathe([[0.72, 0], [0.5, 0.35], [0.42, 0.8], [0.2, 2], [0.09, 2.75]], SLATE, { at: [0, 3.34, 0] }, 8);
      b.lathe([[0.16, 0], [0.12, 0.12], [0.1, 0.2], [0.13, 0.4], [0.05, 0.5], [0, 0.5]], C.gold, { at: [0, 6.02, 0] }, 7).ball(0.09, C.gold, { at: [0, 6.6, 0] }, 6);
      for (const s of [-1, 1]) b.leaf(0.36, 0.3, C.gold, { at: [0, 6.3, 0] }, { turn: (s * Math.PI) / 2, lift: 1.15, droop: 0.2, steps: 1 });
    });
  });
}

export default {
  draw: (b) => {
    // The wet sand around it, then the rock with its green.
    b.mound(8, (x, z) => {
      const r = Math.hypot(x, z);
      return r > 7.9 ? -0.05 : 0.2 * Math.min(1, (8 - r) / 1.1);
    }, '#f3e6c8', {}, { rings: 8, around: 30, foot: '#e6d8c0' });
    b.mound(7.15, ground, ROCK, {}, { rings: 11, around: 34, foot: ROCK_DEEP });
    b.mound(6.3, (x, z) => ground(x, z) + 0.13 - 0.5 * Math.max(0, Math.sin(x * 1.9 + 1) * Math.sin(z * 1.6)), C.leafLight, {}, { rings: 9, around: 30, foot: C.leaf });

    // Rocks at the wild side, and trees between them.
    for (let i = 0; i < 9; i++) {
      const t = Math.PI + (i - 4) * 0.27;
      const [x, z] = polar(t, 6.75 + 0.25 * Math.sin(i * 4));
      b.blob(0.75 + 0.25 * Math.sin(i * 2.7), i % 2 ? ROCK : '#cbc3c2', { at: [x, 0.35, z], scale: [1, 1.05, 0.85] }, { lump: 0.14, seed: i, foot: ROCK_DEEP });
    }
    const trees: [number, number, number][] = [[3.14, 4.9, 0.8], [2.72, 5.2, 0.7], [3.6, 5.2, 0.72], [2.35, 4.6, 0.75], [-2.3, 4.8, 0.8], [2.95, 3.9, 0.62], [-2.7, 3.9, 0.66], [2.05, 5.5, 0.6], [-2.05, 5.6, 0.6], [1.75, 3.9, 0.62], [-1.85, 3.8, 0.66], [1.05, 3.35, 0.45], [-0.72, 2.95, 0.45], [0.27, 4.5, 0.42], [-0.34, 5.1, 0.4], [0.88, 4.85, 0.42], [-0.95, 4.8, 0.44]];
    trees.forEach(([t, r, s], i) => {
      const [x, z] = polar(t, r);
      b.blob(s, i % 2 ? C.leaf : C.leafDeep, { at: [x, ground(x, z) + s * 0.55, z] }, { seed: i, foot: '#5fa27e' });
    });

    village(b);
    ramparts(b);
    abbey(b);

    // A small boat waiting for the tide.
    b.group({ at: [4.75, 0.14, 5.9], rot: [0, 2.2, 0.08], scale: 1.15 }, () => {
      const rib = (z: number, w: number, up: number): [number, number, number][] => [[-w, 0.42 + up, z], [-w * 0.75, 0.1 + up, z], [0, up, z], [w * 0.75, 0.1 + up, z], [w, 0.42 + up, z]];
      b.loft([rib(-0.75, 0.26, 0.05), rib(-0.3, 0.36, 0), rib(0.3, 0.34, 0), rib(0.85, 0.02, 0.16)], '#86b0dc', {}, undefined, true);
      b.box(0.6, 0.06, 0.2, C.wood, { at: [0, 0.26, -0.2] }, 0);
    });
  },
  solid: { r: 7.35 },
} satisfies Model;
