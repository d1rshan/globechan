import { smooth } from '../../../geometry';
import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

type V3 = [number, number, number];

const SNOW = '#ffffff';
const SNOW_SHADE = '#dbe5f7';
const ROCKS = ['#b9b3c6', '#cbc4d1', '#a59fb8'];
const ICE = '#eaf7fc';
const ICE_DEEP = '#a6d9ef';

/** From the top (0) to the foot (1) of a slope: a broad round cap, then a long easy run-out, so the summit shows from close by. */
const SLOPE = smooth([[0, 1], [0.14, 0.98], [0.28, 0.88], [0.43, 0.67], [0.6, 0.38], [0.79, 0.16], [0.94, 0.02], [1.1, -0.04]], false, 4);

function fall(d: number): number {
  const i = SLOPE.findIndex(([at]) => at > d);
  if (i < 1) return i ? -0.04 : 1;
  const [[a, p], [b, q]] = [SLOPE[i - 1], SLOPE[i]];
  return p + ((q - p) * (d - a)) / (b - a);
}

/** The bare shape: the great dome, a lower dome on its right, and the shoulder the needles stand on. */
function ground(x: number, z: number): number {
  let sum = 0;
  for (const [px, pz, h, wide, front, back] of [[0.3, -2, 12.2, 9.4, 10, 5.4], [5, -1.4, 7.9, 5, 7.4, 5], [-5.7, -1.3, 5.6, 4.3, 7, 5]]) {
    // The front falls away early, or its bulge would hide the summit from below.
    const [dx, dz] = [(x - px) / wide, z > pz ? ((z - pz) / front) ** 0.8 : (z - pz) / back];
    const d = Math.hypot(dx, dz);
    // Spurs run down from the top.
    const y = h * fall(d * (1 + 0.09 * Math.cos(Math.atan2(dx, dz) * 6 + px + 0.6) * Math.min(1, d * 2.5)));
    sum += Math.max(0, y) ** 4;
  }
  // Below the ground around the edge, so the rim never shows.
  return sum ** 0.25 - 0.3 * Math.max(0, 1 - sum);
}

/** Rock in steps: ledges, and faces between them. */
const cliff = (x: number, z: number) => {
  const y = ground(x, z);
  return y + Math.min(1, y / 3) * (0.28 * Math.sin(y * 2.6 + x * 0.8) + 0.22 * Math.sin(x * 2.1 - z * 1.7)) - 0.12;
};

/** Where the ice is: its middle level right across, so it lies in the slope instead of tilting with it. */
const iceAt = (x: number, z: number) => Math.max(0, ground(x, z), 0.35 * ground(x, z) + 0.65 * ground(river(z), z));

/** The middle line of the glacier, down the front. */
const river = (z: number) => 0.55 + 1.15 * Math.sin(z * 0.72 + 0.4);
const EDGE = 7.9;

function rock(b: Builder): void {
  const [around, rings] = [34, 10];
  const at = (i: number, j: number): V3 => {
    const a = ((j + (i % 2) / 2) / around) * Math.PI * 2;
    const [x, z] = [(Math.sin(a) * 10 * i) / rings, (Math.cos(a) * (Math.cos(a) > 0 ? 8.4 : 7.4) * i) / rings];
    return [x, cliff(x, z), z];
  };
  // Flat faces, each in a tone of its own. The very top is always under snow.
  for (let i = 1; i < rings; i++)
    for (let j = 0; j < around; j++) b.sheet([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], ROCKS[(i * 7 + j * 5 + ((i * j) % 4)) % 3], [0, 1, 0]);
}

function snow(b: Builder): void {
  const cover = (x: number, z: number) => {
    const y = ground(x, z);
    // Lowest in the gullies, and near the glacier.
    const line = 4.4 + Math.sin(Math.atan2(x, z) * 8 + 0.6) * 1.7 + Math.sin(x * 1.7 + z) * 0.5 - 1.6 * Math.exp(-((x - river(z)) ** 2) / 2.5);
    // Soft steps in it, as where the ice breaks over a ledge.
    const steps = 0.24 * Math.sin(y * 1.9 + x * 0.55) * Math.min(1, Math.max(0, 11 - y) / 2);
    return Math.max(-0.4, y + Math.max(-1.3, Math.min(0.42, (y - line) * 0.55)) + steps);
  };
  b.group({ at: [0.3, 0, -1] }, () => b.mound(7.9, (x, z) => cover(x + 0.3, z - 1), SNOW, {}, { rings: 11, around: 34, foot: SNOW_SHADE }));
  // Blue shade in the hollows.
  b.group({ at: [0.3, 0, -1] }, () => b.mound(7, (x, z) => cover(x + 0.3, z - 1) + 0.09 - 0.5 * Math.max(0, 0.25 - Math.sin(x * 1.5 + z * 0.5 + 1) * Math.sin(z * 1.1 - x * 0.35)), '#e2ebfa', {}, { rings: 11, around: 26, foot: '#d3e0f5' }));
}

function glacier(b: Builder): void {
  const n = 16;
  const from = 1.9;
  const wide = (t: number) => 0.75 + 0.75 * Math.min(1, t * 2.2) - 0.25 * t + 0.14 * Math.sin(t * 9);
  const line = (t: number): V3[] => {
    const z = from + (EDGE - from) * t;
    const shut = t > 0.93 ? 0.55 : 1;
    return [1, 0.62, 0, -0.62, -1].map((s): V3 => {
      const x = river(z) + s * wide(t) * shut;
      const lump = 0.1 * Math.sin(t * 40 + s * 3);
      return [x, Math.abs(s) === 1 ? Math.max(0, ground(x, z)) - 0.4 : iceAt(x, z) + (s ? 0.4 : 0.6) * (t > 0.97 ? 0.3 : 1) + lump, z];
    });
  };
  b.loft(Array.from({ length: n + 1 }, (_, i) => line(i / n)), ICE, {}, ICE_DEEP);
  // Crevasses: bowed steps of ice right across, bluer lower down.
  for (let i = 0; i < 9; i++) {
    const t = 0.2 + i * 0.085;
    const across = [-0.72, 0, 0.72].map((s): V3 => {
      const z = from + (EDGE - from) * t + 0.3 * (1 - s * s);
      const x = river(z) + s * wide(t);
      return [x, iceAt(x, z) + (s ? 0.24 : 0.56), z];
    });
    b.tube(across, [0.06, 0.13, 0.06], i % 2 ? '#ffffff' : '#93cfec', {}, 4, 2);
  }
  // Lumps of ice where it ends.
  for (const [x, r] of [[-0.75, 0.42], [0.05, 0.55], [0.8, 0.36]]) b.blob(r, '#d8f1fa', { at: [river(EDGE) + x, 0.2, EDGE - 0.1] }, { foot: ICE_DEEP, lump: 0.12, seed: x });
}

/** A craggy blade of granite, its corners out of line from ring to ring. */
function crag(b: Builder, [x, z, h, r, lean, turn, sunk = 0.9]: readonly number[]): void {
  b.group({ at: [x, ground(x, z) - sunk, z], rot: [0.04, 0, lean] }, () => {
    const ring = (k: number, w: number, up: number) =>
      Array.from({ length: 6 }, (_, j): V3 => {
        const a = turn + (j / 6) * Math.PI * 2;
        const far = r * w * (1 + 0.24 * Math.sin(j * 2.5 + k * 2.3 + x));
        // Every other edge climbs higher: a jagged outline rather than a tower.
        return [Math.sin(a) * far, h * (up + (k && k < 4 ? 0.07 * Math.cos(j * Math.PI + k) : 0)), Math.cos(a) * far * 0.8];
      });
    const lines = [ring(0, 1.35, 0), ring(1, 0.95, 0.3), ring(2, 0.58, 0.58), ring(3, 0.28, 0.82), ring(4, 0.05, 1)];
    for (let k = 0; k < 4; k++)
      for (let j = 0; j < 6; j++) {
        const m = (j + 1) % 6;
        const [p, q] = [lines[k][j], lines[k][m]];
        // Snow lies on a few of the faces.
        const color = (j * 3 + k * 2) % 7 === 0 && k ? SNOW : ROCKS[(j + k * 2) % 3];
        b.sheet([p, q, lines[k + 1][m], lines[k + 1][j]], color, [p[0] + q[0], 0.3, p[2] + q[2]]);
      }
  });
}

/** The needles in a jagged ridge on one side, and islands of rock standing out of the snow. */
function granite(b: Builder): void {
  for (const c of [[-5.3, -1.5, 6.1, 1.3, 0.05, 0.3], [-6.7, -1.1, 4.4, 1.2, 0.12, 1.1], [-4.2, -0.7, 3.9, 1.1, -0.06, 2], [-7.8, -0.6, 2.9, 1, 0.2, 0.7], [-5.9, 0.4, 3, 1.1, 0.05, 1.6]]) crag(b, c);
  for (const c of [[-1.9, 1.7, 3.6, 1.25, 0, 0.4, 2.7], [3.2, 1.6, 3.4, 1.2, 0, 1.3, 2.6], [6.4, -0.4, 3, 1.1, 0, 0.9, 2.3], [-1.2, -4.9, 4.2, 1.3, 0, 0.2, 3.2], [2.9, -4.4, 4, 1.2, 0, 1.7, 3.1]]) crag(b, c);
}

function pine(b: Builder, x: number, z: number, s: number): void {
  b.group({ at: [x, Math.max(0, ground(x, z)) - 0.05, z], scale: s, rot: [0, x * 3, 0.03] }, () => {
    b.cyl(0.1, 0.13, 0.35, C.woodDeep, {}, 5);
    b.lathe([[0.5, 0.26], [0.56, 0.36], [0.2, 0.85], [0, 1]], C.leafDeep, {}, 7, '#5fa283');
    b.lathe([[0.36, 0.78], [0.41, 0.86], [0, 1.6]], C.leaf, {}, 7);
  });
}

function chalet(b: Builder): void {
  const [x, z] = [4.75, 4.7];
  b.group({ at: [x, ground(x, z) - 0.05, z], rot: [0, 0.3, 0] }, () => {
    b.box(1.9, 1.5, 1.7, '#d8cfd6', { at: [0, -1.05, 0] }, 0).box(1.6, 0.85, 1.4, '#c99a72', { at: [0, 0.42, 0] }, 0);
    b.relief([[-0.8, 0], [0.8, 0], [0, 0.72]], 1.4, '#b98760', { at: [0, 1.25, -0.7] });
    b.relief([[-0.8, 0], [0.8, 0], [0, 0.72]], 0, '#b98760', { at: [0, 1.25, -0.71], rot: [0, Math.PI, 0] });
    for (const s of [-1, 1]) b.box(1.3, 0.2, 1.95, SNOW, { at: [s * 0.52, 1.56, 0], rot: [0, 0, -s * 0.73] }, 0);
    for (const s of [-1, 1]) b.box(0.32, 0.38, 0.04, '#ffe7a6', { at: [s * 0.42, 0.72, 0.71] }, 0).box(0.36, 0.1, 0.12, C.coral, { at: [s * 0.42, 0.62, 0.74] }, 0);
    b.box(0.36, 0.6, 0.04, '#8a6a58', { at: [0, 0.45, 0.71] }, 0).box(1.8, 0.1, 0.4, '#a87c5a', { at: [0, 0.38, 0.85] }, 0);
    b.box(0.26, 0.6, 0.26, '#d8cfd6', { at: [0.45, 1.6, -0.35] }, 0);
  });
}

export default {
  draw: (b) => {
    rock(b);
    snow(b);
    glacier(b);
    granite(b);
    // Meadows round the foot, reaching up between the spurs.
    b.group({ scale: [1.02, 1, 0.86] }, () =>
      b.mound(10, (x, z) => {
        const y = ground(x * 1.02, z * 0.86);
        return y + 0.2 - Math.max(0, y - 1.1 - 0.7 * Math.sin(x * 1.2 + z * 0.5)) * 0.7;
      }, '#b9e0b4', {}, { rings: 12, around: 34, foot: '#a5d6ac' })
    );
    for (const [x, z, s] of [[-2.9, 6.4, 1.1], [-3.8, 5.7, 1.3], [-4.7, 5.2, 1], [-5.7, 4.2, 1.2], [-2.6, 5.2, 0.9], [3.1, 5.9, 1.2], [6.5, 3.6, 1.25], [7.3, 2.6, 1], [3.3, 4.5, 0.95], [-7.6, 2, 1.1], [5.9, 2.6, 0.95], [-4.9, -5, 1.2], [-3.6, -5.6, 1], [2.6, -5.6, 1.2], [4.1, -5.2, 1]]) pine(b, x, z, s);
    chalet(b);
  },
  solid: [{ z: 0.4, r: 6.9 }, { x: -5.2, z: -0.4, r: 4.2 }, { x: 5.2, z: -0.4, r: 4.2 }, { x: -4.4, z: 2.8, r: 3.6 }, { x: 4.6, z: 2.8, r: 3.7 }, { x: -4, z: -3.6, r: 3.1 }, { x: 4.2, z: -3.6, r: 3.2 }],
} satisfies Model;
