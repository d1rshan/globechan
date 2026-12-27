import type { Builder, Model, Pose } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { thatch, type Thatch } from '../../../kit/parts/thatch';

const [STRAW, STRAW_FOOT, STRAW_LIT] = ['#d0b88f', '#94795f', '#e8d5ac'];
/** Weathered in turns: from the ridge down. */
const COURSES = ['#ecd9b0', '#dfc79b', '#e8d2a6', '#d9c096', '#e4cc9f'];
const [MOSS, MOSS_FOOT, SNOW, SNOW_FOOT] = ['#b5d79c', '#8fbd85', '#ffffff', '#dfe6f5'];
const [TIMBER, TIMBER_LIT, TIMBER_DEEP] = ['#96705a', '#ab8266', '#6f5545'];
const [PAPER, PAPER_GLOW] = ['#fffaf0', '#ffe9bd'];
const RIDGE = 8.5;
const HALF = 4.15;
const EAVE = 1.75;
/** Where the gable walls stand. */
const WALL = 3.75;

/** Half the width of the wall under the roof at a height. */
const under = (y: number) => (HALF * (RIDGE - y)) / (RIDGE - EAVE) + 0.1;

/** A paper window in a dark frame, w × h, standing on `at` and facing +z. */
function paper(b: Builder, w: number, h: number, pose: Pose, bars = 2): void {
  b.group(pose, () => {
    b.box(w + 0.18, h + 0.18, 0.12, TIMBER_DEEP, { at: [0, -0.09, 0] }, 0);
    b.relief([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], 0, PAPER, { at: [0, 0, 0.075] }, PAPER_GLOW);
    const bar = (x0: number, x1: number, y0: number, y1: number) => b.relief([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 0, TIMBER, { at: [0, 0, 0.095] });
    for (let i = 1; i <= bars; i++) bar((i / (bars + 1) - 0.5) * w - 0.025, (i / (bars + 1) - 0.5) * w + 0.025, 0, h);
    bar(-w / 2, w / 2, h * 0.5 - 0.025, h * 0.5 + 0.025);
  });
}

/** A little board roof on a wall, sloping down towards you. */
function skirt(b: Builder, w: number, d: number, y: number, z: number, boards: number): void {
  b.group({ at: [0, y, z], rot: [0.32, 0, 0] }, () => {
    for (let i = 0; i < boards; i++) b.box(w / boards - 0.03, 0.1, d, i % 2 ? '#b3a093' : '#a08c80', { at: [((i + 0.5) / boards - 0.5) * w, 0, d / 2 - 0.1] }, 0);
    b.box(w + 0.1, 0.09, 0.12, TIMBER_DEEP, { at: [0, 0.08, d * 0.55] }, 0);
  });
}

function gable(b: Builder, front: boolean): void {
  // Boards that reach up to the roof.
  const n = 14;
  const w = (HALF * 2 - 0.7) / n;
  for (let i = 0; i < n; i++) {
    const [x0, x1] = [(i - n / 2) * w, (i + 1 - n / 2) * w];
    const top = (x: number) => RIDGE + 0.1 - (Math.abs(x) * (RIDGE - EAVE)) / HALF;
    b.relief([[x0, 0], [x1, 0], [x1, Math.max(0.1, top(x1))], [x0, Math.max(0.1, top(x0))]], i % 2 ? 0.05 : 0.11, i % 3 ? TIMBER : TIMBER_LIT, { at: [0, 0, WALL] }, TIMBER_DEEP);
  }
  const face = WALL + 0.12;
  for (const x of [-1.42, 0, 1.42]) paper(b, 1, 0.92, { at: [x, 3.1, face] });
  skirt(b, 4.1, 0.55, 4.5, face, 7);
  for (const x of [-0.7, 0.7]) paper(b, 0.95, 0.88, { at: [x, 4.75, face] });
  skirt(b, 2.5, 0.5, 6.1, face, 5);
  paper(b, 0.8, 0.85, { at: [0, 6.32, face] }, 1);
  for (const s of [-1, 1]) b.box(0.2, 7.5, 0.24, TIMBER_DEEP, { at: [s * (HALF - 0.12), 1.75, WALL + 0.45], rot: [0, 0, s * Math.atan2(HALF, RIDGE - EAVE)] }, 0);
  if (!front) {
    skirt(b, 5.6, 0.8, 2.85, face, 9);
    for (const x of [-1.9, 1.9]) paper(b, 1.2, 0.95, { at: [x, 0.95, face] });
    b.box(1.3, 1.95, 0.14, TIMBER_DEEP, { at: [0, 0.1, face] }, 0).box(1.05, 1.75, 0.14, '#c39a76', { at: [0, 0.15, face + 0.03] }, 0);
    return;
  }
  // The porch: a doorway behind a half curtain, a bench, persimmons drying on strings.
  skirt(b, 6.4, 1.6, 2.95, face, 11);
  for (const x of [-2.95, -1.05, 1.05, 2.95]) b.box(0.18, 2.45, 0.18, TIMBER_DEEP, { at: [x, 0.1, face + 1.15] }, 0);
  b.box(1.6, 2.1, 0.08, '#54443f', { at: [0, 0.1, face] }, 0);
  for (const s of [-1, 1]) {
    paper(b, 1.35, 1.25, { at: [s * 1.75, 0.8, face] });
    for (let i = 0; i < 2; i++) b.box(0.4, 0.8, 0.05, '#5b7fc0', { at: [s * (0.22 + i * 0.43), 1.72 - i * 0.02, face + 1.15], rot: [0.05 * s, 0, 0] }, 0);
    for (const x of [1.45, 1.95, 2.45]) {
      b.box(0.03, 1.05, 0.03, STRAW_LIT, { at: [s * x, 1.4, face + 1.2] }, 0);
      for (let i = 0; i < 3; i++) b.blob(0.14, i % 2 ? '#ffb05a' : C.tangerine, { at: [s * x, 1.45 + i * 0.29, face + 1.2], rot: [0, i, 0] }, { detail: 0, lump: 0.02 });
    }
  }
  b.cyl(0.24, 0.24, 0.02, PAPER, { at: [0, 2.12, face + 1.21], rot: [Math.PI / 2, 0, 0] }, 10);
  b.box(6.6, 0.16, 1.9, '#d9d0c4', { at: [0, 0, face + 0.6] }, 0.05);
  b.box(1.3, 0.1, 0.4, C.wood, { at: [-2, 0.5, face + 0.75] }, 0);
  for (const x of [-2.5, -1.5]) b.box(0.12, 0.36, 0.34, TIMBER_DEEP, { at: [x, 0.15, face + 0.75] }, 0);
}

function farmhouse(b: Builder, main: boolean): void {
  b.box(6.7, 2.6, WALL * 2 - 0.05, TIMBER, { at: [0, 0, 0] }, 0);
  gable(b, main);
  b.group({ rot: [0, Math.PI, 0] }, () => gable(b, false));
  const moss = { color: MOSS, foot: MOSS_FOOT };
  const snow = { color: SNOW, foot: SNOW_FOOT, hangs: true };
  const patches: Thatch['patches'] = [
    { side: -1, course: 4, z: -0.5, wide: 0.3, high: 0.75, ...moss },
    { side: -1, course: 3, z: -0.72, wide: 0.17, high: 0.6, ...moss },
    { side: -1, course: 1, z: 0.3, wide: 0.62, high: 0.85, ...snow },
    { side: -1, course: 2, z: 0.6, wide: 0.3, high: 0.6, ...snow },
    { side: 1, course: 4, z: 0.62, wide: 0.24, high: 0.8, ...moss },
    { side: 1, course: 3, z: -0.55, wide: 0.24, high: 0.6, ...moss },
    { side: 1, course: 1, z: -0.3, wide: 0.6, high: 0.85, ...snow },
  ];
  thatch(b, { ridge: RIDGE, half: HALF, eave: EAVE, long: [5.35, 4.8], thick: 0.9, tones: COURSES, foot: STRAW_FOOT, shade: '#c4a87f', patches: main ? patches : patches.slice(3) });
  // The ridge: a fringed bundle of straw, tied down with ropes, poles along it and sticks through it.
  thatch(b, { ridge: RIDGE + 0.22, half: HALF * 0.15, eave: RIDGE + 0.22 - (RIDGE - EAVE) * 0.15, long: [5.5, 5.45], thick: 0.95, tones: [STRAW_LIT], foot: STRAW, shade: STRAW });
  b.tube([[0, RIDGE + 0.86, -5.6], [0, RIDGE + 0.66, -2.8], [0, RIDGE + 0.62, 0], [0, RIDGE + 0.66, 2.8], [0, RIDGE + 0.86, 5.6]], [0.72, 0.62, 0.6, 0.62, 0.72], STRAW_LIT, {}, 8, 1, STRAW);
  for (let i = 0; i < 6; i++) {
    const z = (i - 2.5) * 1.75;
    b.cyl(0.7, 0.7, 0.15, TIMBER, { at: [0, RIDGE + 0.68, z - 0.08], rot: [Math.PI / 2, 0, 0] }, 8);
    b.tube([[-1.5, RIDGE + 0.12, z], [1.5, RIDGE + 0.12, z]], [0.11, 0.11], TIMBER_DEEP, {}, 4, 1);
  }
  for (const side of [-1, 1]) {
    b.tube([[side * 1.3, RIDGE + 0.26, -4.9], [side * 1.3, RIDGE + 0.26, 4.9]], [0.09, 0.09], C.wood, {}, 4, 1);
    // The long sides, under the eaves: paper windows between posts.
    b.group({ rot: [0, (side * Math.PI) / 2, 0] }, () => {
      for (const x of [-2.3, 0.4]) paper(b, 1.5, 0.8, { at: [x, 0.6, 3.36] });
      for (const x of [-3.5, -0.95, 1.8, 3.5]) b.box(0.2, 1.7, 0.2, TIMBER_DEEP, { at: [x, 0, 3.42] }, 0);
    });
  }
}

/** Poles with sheaves of rice hung over them to dry, along z. */
function rack(b: Builder, pose: Pose): void {
  b.group(pose, () => {
    for (const z of [-1.9, 0, 1.9]) for (const side of [-1, 1]) b.tube([[side * 0.4, 0, z], [-side * 0.09, 2.15, z]], [0.07, 0.06], TIMBER_DEEP, {}, 4, 1);
    for (const y of [1.08, 1.98]) {
      b.tube([[0, y, -2.25], [0, y, 2.25]], [0.06, 0.06], C.wood, {}, 4, 1);
      for (let i = 0; i < 8; i++) {
        const long = 0.74 + 0.07 * Math.sin(i * 2.7 + y);
        b.cyl(0.13, 0.29, long, i % 3 ? '#f3d885' : '#fae7a6', { at: [0, y - long + 0.12, (i - 3.5) * 0.54], scale: [0.85, 1, 1], rot: [0, i, 0] }, 5);
      }
    }
  });
}

export default {
  draw: (b) => {
    b.group({ at: [-2.6, 0, -0.6] }, () => {
      farmhouse(b, true);
      // A ladder on the roof, for whoever mends the thatch.
      const [sx, sy, len] = [HALF + 1.02, EAVE + 0.42, 5.4];
      b.group({ at: [sx, sy, 1], rot: [0, 0, Math.atan2(HALF, RIDGE - EAVE)] }, () => {
        for (const z of [-0.32, 0.32]) b.box(0.1, len, 0.1, C.wood, { at: [0, 0, z] }, 0);
        for (let i = 0; i < 9; i++) b.box(0.08, 0.08, 0.64, '#dcb890', { at: [0, 0.3 + i * 0.6, 0] }, 0);
      });
      // Firewood for the winter, stacked at the side.
      for (let row = 0; row < 3; row++) for (let i = 0; i < 6 - row; i++) b.cyl(0.19, 0.19, 0.9, i % 2 ? '#c9a482' : '#b98f70', { at: [3.35, 0.2 + row * 0.36, -0.9 - (i + row / 2) * 0.4], rot: [0, 0, Math.PI / 2] }, 7);
      rack(b, { at: [-5.55, 0, 0.6] });
      // A vine that has climbed up the edge of the thatch.
      for (let i = 0; i < 9; i++) {
        const u = 0.96 - i * 0.075;
        b.blob(0.27 - i * 0.012, i % 2 ? '#a3dba0' : C.leaf, { at: [-HALF * u - 0.5, RIDGE + (EAVE - RIDGE) * u + 0.35, 5.42 - u * 0.55], scale: [1, 1.1, 0.6] }, { detail: 0, foot: '#62b088', seed: i });
      }
    });
    b.group({ at: [6.1, 0, -4.4], rot: [0, -0.32, 0], scale: 0.64 }, () => farmhouse(b, false));

    // The rice, golden before the harvest, and who looks after it.
    b.group({ at: [5.3, 0, 3], rot: [0, -0.08, 0] }, () => {
      b.box(5, 0.2, 4.2, '#c9b18c', {}, 0.08).box(4.5, 0.42, 3.7, '#e6c56c', {}, 0.12);
      for (let row = 0; row < 6; row++)
        for (let i = 0; i < 9; i++) {
          const at = [(i - 4) * 0.5 + (row % 2 ? 0.12 : -0.08), 0.3, (row - 2.5) * 0.62] as const;
          b.leaf(0.62, 0.26, (i + row) % 3 ? '#fae49a' : '#f3d67e', { at }, { turn: i * 2.1 + row, lift: 1.4, steps: 1, droop: 0.5, foot: '#dcb75f' }).leaf(0.56, 0.24, '#fbeaae', { at }, { turn: i * 2.1 + row + 2.6, lift: 1.3, steps: 1, droop: 0.6, foot: '#dcb75f' });
        }
      b.group({ at: [0.6, 0.2, 0.1], rot: [0, 0.2, 0] }, () => {
        b.cyl(0.07, 0.07, 1.5, C.woodDeep, {}, 5).box(1.7, 0.1, 0.1, C.woodDeep, { at: [0, 1.25, 0] }, 0);
        b.lathe([[0.42, 0.45], [0.36, 0.9], [0.3, 1.35], [0.1, 1.5]], '#6f9bd8', {}, 9);
        for (const s of [-1, 1]) {
          b.tube([[s * 0.2, 1.28, 0], [s * 0.72, 1.26, 0]], [0.17, 0.2], '#6f9bd8', {}, 7, 1);
          for (const t of [-0.3, 0, 0.3]) b.box(0.05, 0.24, 0.05, STRAW_LIT, { at: [s * 0.72, 1.25, 0], rot: [0, 0, -s * (Math.PI / 2 + t)] }, 0);
          b.ball(0.045, C.ink, { at: [s * 0.11, 1.78, 0.27] }, 6);
        }
        b.ball(0.3, '#fff0d8', { at: [0, 1.74, 0] }, 9).cone(0.62, 0.42, '#efd9a4', { at: [0, 1.88, 0], rot: [-0.12, 0, 0] }, 10);
        b.cyl(0.3, 0.32, 0.12, '#ee7f66', { at: [0, 1.4, 0] }, 9);
      });
    });
    // Stones along the front, and bushes to soften the corners.
    for (let i = 0; i < 6; i++) b.blob(0.32 + 0.07 * Math.sin(i * 3), i % 2 ? '#d9d0c4' : C.rock, { at: [-6.2 + i * 1.15 + (i > 3 ? 0.6 : 0), 0.08, 5.6 + 0.12 * Math.sin(i * 2)], scale: [1.25, 0.7, 1] }, { detail: 0, seed: i });
    ([[-7, 0.4, 3.9, 0.75], [1.9, 0.3, 4.2, 0.5], [1.75, 0.4, -5.6, 0.7], [-7, 0.35, -5.1, 0.6]] as const).forEach(([x, y, z, r], i) => b.blob(r, '#a3dba0', { at: [x, y, z], scale: [1.1, 0.85, 1] }, { foot: '#62b088', seed: i }));
  },
  solid: [{ x: -8.15, z: 0, w: 0.9, d: 4.6 }, { x: -2.6, z: -0.6, w: 8.6, d: 9.6 }, { x: -2.6, z: 4.4, w: 6.6, d: 1 }, { x: 6.1, z: -4.4, w: 6, d: 6.2 }, { x: 5.3, z: 3, w: 5, d: 4.2 }],
} satisfies Model;
