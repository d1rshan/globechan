import { random, smooth } from '../../../geometry';
import type { Builder, Model } from '../../../kit/builder';

type Point = readonly [x: number, y: number, z: number];
const STONE = '#bcb7ac';
const SHADE = '#817b78';
const BRICK = '#cac6bc';
const CAP = '#e2decc';
const SLATE = '#65686e';
const ARCH = '#49434a';

// The walk between the towers bends back on itself as it follows the spur.
// Heights here are the paving, not the tops of the battlements.
const west: Point = [-16.7, 9.42, -5.6];
const pass: Point = [0, 3.8, 4.6];
const east: Point = [16.6, 5.12, -0.1];
const routes: Point[][] = [
  [west, [-14.27, 9.42, -4.53], [-11.2, 8.12, -3.26], [-9.06, 6.2, -1.46],
    [-8.46, 5.49, 1.2], [-7.5, 5.61, 3.6], [-5.25, 4.7, 4.6], [-3.26, 3.8, 4.6], pass],
  [pass, [3.23, 3.8, 4.6], [5.52, 4.04, 4.52], [7.67, 4.89, 3.1],
    [8.53, 6.25, -0.2], [9.25, 7.67, -3.21], [11.14, 8.23, -4.63], [13.45, 6.64, -3.8], [14.91, 5.12, -1.96], east],
];

/** Sample each walk at regular intervals and find its local cross-sections. */
function course(points: Point[]) {
  const plan = smooth(points.map(([x, , z]) => [x, z]), false, 10);
  const levels = smooth(points.map(([x, y]) => [x, y]), false, 10);
  const distances = [0];
  for (let i = 1; i < plan.length; i++) {
    distances.push(distances[i - 1] + Math.hypot(plan[i][0] - plan[i - 1][0], plan[i][1] - plan[i - 1][1]));
  }
  const length = distances[distances.length - 1];
  const n = Math.round(length / 0.42);
  return Array.from({ length: n + 1 }, (_, j) => {
    const d = j === n ? length : length * j / n;
    const i = Math.max(1, distances.findIndex((v) => v >= d));
    const t = (d - distances[i - 1]) / (distances[i] - distances[i - 1]);
    const [x0, z0] = plan[i - 1];
    const dx = plan[i][0] - x0;
    const dz = plan[i][1] - z0;
    const a = Math.atan2(dz, dx);
    const x = x0 + t * dx;
    const z = z0 + t * dz;
    const y = levels[i - 1][1] * (1 - t) + levels[i][1] * t;
    const across = (offset: number, up = 0): Point => [x - offset * Math.sin(a), y + up, z + offset * Math.cos(a)];
    return { x, y, z, a, d, across };
  });
}

type Walk = ReturnType<typeof course>;

/** Solid merlons with capstones and a slit just below each cap. */
function merlon(b: Builder, w: number) {
  b.box(w, 0.58, 0.39, BRICK, {}, 0);
  b.box(w + 0.065, 0.095, 0.45, CAP, { at: [0, 0.53, 0] }, 0);
  b.relief([[-0.075, 0], [0.075, 0], [0.075, 0.19], [-0.075, 0.19]], 0, SLATE, { at: [0, 0.2, 0.202] });
}

function ramparts(b: Builder, walk: Walk) {
  const n = walk.length - 1;
  for (let i = 0; i < n; i++) {
    const a = walk[i];
    const c = walk[i + 1];
    const rise = c.y - a.y;
    // Flat treads on steeper parts. Each riser faces down the slope.
    const step = Math.abs(rise) > 0.035 ? rise : 0;
    const left = a.across(-1.18);
    const right = a.across(1.18);
    b.sheet([left, right, c.across(1.18, -step), c.across(-1.18, -step)], i % 3 ? '#bdaea0' : '#cbbcad', [0, 1, 0]);
    if (step) b.sheet([c.across(-1.18, -step), c.across(-1.18), c.across(1.18), c.across(1.18, -step)], SHADE, [-step * Math.cos(c.a), 0, -step * Math.sin(c.a)]);
  }
  for (const s of [-1, 1]) {
    const run = s > 0 ? walk : [...walk].reverse();
    const row = (w: number, y: number) => run.map(({ across }) => across(w * s, y));
    b.loft([run.map(({ across, y }) => across(1.69 * s, -y - 0.12)), row(1.5, -0.47)], STONE, {}, SHADE);
    b.loft([row(1.5, -0.47), row(1.55, -0.41), row(1.55, -0.27), row(1.48, -0.22)], CAP);
    b.loft([row(1.48, -0.24), row(1.48, 0.61), row(1.09, 0.61), row(1.09, -0.36)], BRICK);
    // Space blocks by the length of each edge. Inside and outside a bend have
    // very different lengths, even though the steps between them line up.
    let length = 0;
    let last = run[0].across(s * 1.29);
    for (const p of run.slice(1)) {
      const at = p.across(1.29 * s, 0.47);
      length += Math.hypot(at[0] - last[0], at[2] - last[2]);
      last = at;
      if (length < 0.88) continue;
      length -= 0.88;
      if (p.d < 2.2 || p.d > walk[n].d - 2.2) continue;
      b.group({ at, rot: [0, -p.a + (s < 0 ? Math.PI : 0), 0] }, () => {
        merlon(b, 0.56);
        if (Math.floor(p.d) % 3 === 1) {
          // Scattered patches of brighter brick break up the broad stone walls.
          for (const [x, lift] of [[0, 0], [0.51, 0], [0.26, 0.24]]) {
            const depth = 1.42 + 0.75 * Math.sin(p.d * 2) - lift;
            const z = 0.215 + 0.19 * (depth - 0.47) / (p.y - 0.35);
            b.relief([[-0.23, 0], [0.23, 0], [0.23, 0.19], [-0.23, 0.19]], 0.018, lift ? BRICK : '#c1bbae', { at: [x, -0.47 - depth, z] });
          }
        }
      });
    }
  }
}

/** Round-headed embrasures set back into the brickwork. */
function opening(b: Builder, w: number, h: number, door: boolean) {
  const rim = (r: number): [number, number][] => [[r, 0], ...Array.from({ length: 9 }, (_, i): [number, number] =>
    [r * Math.cos(i * Math.PI / 8), h - w / 2 + r * Math.sin(i * Math.PI / 8)]), [-r, 0]];
  b.relief([...rim(w / 2), ...rim(w / 2 - 0.115).reverse()], 0.129, CAP);
  b.relief(rim(w / 2 - 0.108), 0, ARCH, { at: [0, 0, 0.035] }, door ? '#72615a' : '#675b52');
  if (!door) b.box(w + 0.14, 0.105, 0.24, CAP, { at: [0, -0.055, 0.05] }, 0);
}

function shelter(b: Builder) {
  b.box(2.68, 1.53, 2.29, '#c1ad97', {}, 0.05);
  for (const s of [-1, 1]) {
    b.group({ at: [0, 0, s * 1.13], rot: [0, s > 0 ? 0 : Math.PI, 0] }, () => opening(b, 0.83, 1.31, true));
    b.relief([[-1.17, 0], [0, 0.91], [1.17, 0]], 0.16, STONE, { at: [s * 1.18, 1.47, 0], rot: [0, s * Math.PI / 2, 0] });
    const tile = (x: number): Point[] => [[x, 2.38, 0], [x, 1.93, s * 0.7], [x, 1.57, s * 1.32], [x, 1.53, s * 1.62]];
    b.loft([tile(-1.75), tile(1.75)], '#4d5c66', {}, undefined, true);
    for (let i = -6; i <= 6; i++) b.tube(tile(i * 0.285), [0.071, 0.087], '#788891', {}, 5, 1);
  }
  b.tube([[-1.89, 2.63, 0], [-1.6, 2.45, 0], [1.6, 2.45, 0], [1.89, 2.63, 0]], [0.12, 0.14, 0.14, 0.12], SLATE);
}

function tower(b: Builder, [x, y, z]: Point, turn = 0) {
  const main = x === 0;
  const w = main ? 5.38 : 4.29;
  b.group({ at: [x, y, z], rot: [0, turn, 0] }, () => {
    b.box(w, 2.36, w, BRICK, {}, 0.08);
    b.box(w + 0.24, 0.19, w + 0.24, CAP, { at: [0, 2.24, 0] }, 0.045);
    b.box(w + 0.18, 0.15, w + 0.18, SLATE, { at: [0, -0.21, 0] }, 0);
    b.box(w + 0.28, 0.14, w + 0.28, CAP, { at: [0, -0.12, 0] }, 0);
    b.ring(4, w / 2, (side) => {
      const base = (u: number, lift: number): Point => [u * (w / 2 - lift * 0.072), lift, -lift * 0.072];
      b.sheet([base(-1, -y), base(1, -y), base(1, -0.12), base(-1, -0.12)], STONE, [0, 0, 1]);
      for (const dx of [-1, 0, 1]) {
        const door = dx === 0 && side % 2 === 1;
        b.group({ at: [dx * w * 0.295, door ? 0 : 0.61, -0.017] }, () => opening(b, door ? 1.31 : 0.92, door ? 1.96 : 1.23, door));
      }
      b.box(w - 0.35, 0.46, 0.4, STONE, { at: [0, 2.4, -0.15] }, 0);
      const count = main ? 6 : 5;
      for (let i = 0; i < count; i++) b.group({ at: [(i / count - 0.5) * (w - 0.3), 2.8, -0.15] }, () => merlon(b, 0.54));
      // A few exposed courses picked out among the larger stone blocks.
      for (const s of [-1, 1]) {
        for (const [dx, dy] of [[0, 0], [0.62, 0], [0.29, 0.26], [0.76, 1.25], [0.43, 1.51]]) {
          const level = -0.73 - dy;
          b.sheet([[-0.28, 0, 0.016], [0.28, 0, 0.016], [0.28, 0.21, 0.016], [-0.28, 0.21, 0.016]], dy ? BRICK : '#aba69c', [0, 0, 1],
            { at: [s * (w / 2 - 0.5 - dx), level, -level * 0.072], rot: [-0.072, 0, 0] });
        }
      }
    });
    if (x > 0) b.group({ at: [0, 2.43, 0] }, () => shelter(b));
    if (main) {
      b.box(1.06, 0.34, 0.08, '#9c8d79', { at: [0, -0.6, w / 2 + 0.065] }, 0);
      b.group({ at: [0, -3.02, w / 2 + 0.205], rot: [-0.072, 0, 0] }, () => {
        opening(b, 2.01, 2.6, true);
        // The timber doors sit just behind the arch stones.
        for (let i = -3; i <= 3; i++) {
          const x = i * 0.25;
          const h = 1.56 + Math.sqrt(0.73 - x * x);
          b.box(0.23, h, 0.06, i % 2 ? '#94654d' : '#9c6e52', { at: [x, 0, 0.043] }, 0);
        }
        for (const s of [-1, 1]) {
          for (const lift of [0.52, 1.46]) b.box(0.79, 0.12, 0.065, '#735045', { at: [s * 0.44, lift, 0.093] }, 0);
          b.ball(0.084, '#e2bd7a', { at: [s * 0.17, 1.03, 0.13] }, 6);
        }
      });
      for (let i = 0; i < 4; i++) b.box(2.38, 0.85 - i * 0.21, 0.35, i % 2 ? BRICK : CAP, { at: [0, -y, w / 2 + 0.42 + i * 0.31] }, 0);
    }
  });
}

/** A single wooded ridge under the masonry, without a seam between the hills. */
function mountains(b: Builder, walks: Walk[]) {
  const samples = walks.flat().filter((_, i) => i % 3 === 0);
  const height = (x: number, z: number) => {
    let h = 0;
    for (const p of samples) {
      const d = Math.hypot(p.x - x, p.z - z);
      h = Math.max(h, (p.y - 2.44) * (1 - (d / 5.4) ** 2));
    }
    // Leave the pass itself clear, flanked by two shoulders.
    h *= Math.min(1, Math.hypot(x, z - 7.5) / 4);
    return h * (1 + 0.055 * Math.sin(1.52 * x + 0.23 * z) + 0.05 * Math.cos(1.13 * z + 0.47 * x)) - 0.18;
  };
  b.loft(Array.from({ length: 25 }, (_, j) => Array.from({ length: 47 }, (_, i): Point => {
    const x = i - 23;
    const z = 12 - j;
    return [x, height(x, z), z];
  })), '#9acd7e', {}, '#589d74');

  // Pines and changing leaves at the foot of the two ridges.
  for (const [x, z, h] of [[-18.4, -1.9, 2.36], [-17.3, -1.35, 1.81], [-6.28, 7.74, 1.5], [18.3, 3.38, 2.1], [19.58, 2.28, 1.81], [5.12, -2.7, 2.16]]) {
    b.group({ at: [x, height(x, z) - 0.28, z], scale: h }, () => {
      b.cyl(0.044, 0.084, 0.86, '#795745', {}, 6);
      b.blob(0.44, '#368c72', { at: [0, 0.65, 0], scale: [1, 0.91, 1] }, { foot: '#295f5b', seed: x });
      b.blob(0.31, '#66ad77', { at: [0, 1, 0], scale: [1, 1.19, 1] }, { foot: '#358464', seed: z });
    });
  }
  const rnd = random(98);
  for (const walk of walks) {
    for (let i = 0; i < walk.length; i += 4) {
      for (const s of [-1, 1]) {
        const [x, , z] = walk[i].across((3.3 + 0.93 * rnd()) * s);
        if (Math.abs(x) < 2.48 || walks.some((line) => line.some((p) => Math.hypot(x - p.x, z - p.z) < 2.85))) continue;
        const green = rnd();
        const top = green < 0.11 ? '#fab851' : green < 0.28 ? '#a7d271' : green < 0.59 ? '#5db18a' : '#408f75';
        const foot = green < 0.11 ? '#d46945' : green < 0.28 ? '#6eab65' : '#34735d';
        const r = 0.77 + rnd() * 0.45;
        const y = height(x, z);
        b.blob(r, top, { at: [x, y, z], scale: [1.11, 1.25, 1.08] }, { seed: i, foot });
        for (const u of [-1, 1]) {
          const a = x + u * r;
          const c = z + s * rnd() * 0.8;
          b.blob(r * 0.81, top, { at: [a, height(a, c), c], scale: [1.26, 1.14, 1.19] }, { seed: i + u, foot, detail: 0 });
        }
      }
    }
  }
}

export default {
  draw(b) {
    const walks = routes.map(course);
    mountains(b, walks);
    for (const walk of walks) ramparts(b, walk);
    tower(b, west, -0.41);
    tower(b, pass);
    tower(b, east, -0.83);
  },
  solid: [...routes[0], ...routes[1].slice(1)].map(([x, , z]) => ({ x, z, r: x === 0 ? 4.22 : 4.98 })),
} satisfies Model;
