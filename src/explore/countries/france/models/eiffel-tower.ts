import { Euler, Quaternion, Vector3 } from 'three';
import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { archLine } from '../../../kit/parts/arches';

type V3 = [number, number, number];

const IRON = '#bd8a61';
const LACE = '#d6a87c';
/** The faces that look inwards: darker, so the lattice in front of them stays readable. */
const INNER = '#a37553';
const BEAM = '#ad7a54';
const TRIM = '#e6bd8f';
const PALE = '#f6dfba';
const HOLE = '#8d6650';
const GLASS = '#cfe6f0';

/** Half the tower's width, and the side of one (square) leg, by height. Shorter than the real one, so the arches keep their size. */
const HALF: [number, number][] = [[0.8, 9.45], [3, 8.05], [5.5, 6.85], [9.4, 5.3], [11.8, 4], [13.9, 3.05], [16.8, 2.12], [19.5, 1.55], [22.5, 1.15], [25, 0.95]];
const LEG: [number, number][] = [[0.8, 3.9], [4, 3.3], [9.4, 2.5], [13.9, 1.75]];

/** A smooth curve through the points. */
function through(line: readonly [number, number][], y: number): number {
  const n = line.length;
  const i = Math.max(0, Math.min(n - 2, line.findIndex(([at]) => at > y) - 1 + (y >= line[n - 1][0] ? n : 0)));
  const slope = (k: number) => {
    const [a, b] = [line[Math.max(0, k - 1)], line[Math.min(n - 1, k + 1)]];
    return (b[1] - a[1]) / (b[0] - a[0]);
  };
  const [[x0, a], [x1, c]] = [line[i], line[i + 1]];
  const [d, t] = [x1 - x0, (y - x0) / (x1 - x0)];
  return a * (1 + 2 * t) * (1 - t) ** 2 + slope(i) * d * t * (1 - t) ** 2 + c * t * t * (3 - 2 * t) + slope(i + 1) * d * t * t * (t - 1);
}
const half = (y: number) => through(HALF, y);
const leg = (y: number) => through(LEG, y);

/** A straight iron bar. Open at its ends, which are always inside a thicker piece: there are hundreds. */
function bar(b: Builder, from: V3, to: V3, r: number, color: string, sides = 4): void {
  const way = new Vector3(...to).sub(new Vector3(...from));
  const long = way.length();
  const turn = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.normalize()));
  b.lathe([[r, 0], [r, long]], color, { at: from, rot: [turn.x, turn.y, turn.z] }, sides);
}

const four = (b: Builder, fn: (i: number) => void) => {
  for (let i = 0; i < 4; i++) b.group({ rot: [0, (i * Math.PI) / 2, 0] }, () => fn(i));
};

/** One leg between two heights: thick corners, and a cross in every panel of its four faces. */
function legPart(b: Builder, levels: readonly number[], thick: number): void {
  const corner = (y: number, k: number): V3 => {
    const [e, s] = [half(y), leg(y)];
    return [k === 1 || k === 2 ? e - s : e, y, k > 1 ? e - s : e];
  };
  for (let k = 0; k < 4; k++) {
    b.tube(levels.map((y) => corner(y, k)), [thick, thick * 0.85], k === 2 ? INNER : IRON, {}, 6, 1);
    const inside = k === 1 || k === 2;
    const color = inside ? INNER : LACE;
    levels.slice(1).forEach((y, i) => {
      const low = levels[i];
      const [p, q, r, s] = [corner(low, k), corner(low, (k + 1) % 4), corner(y, k), corner(y, (k + 1) % 4)];
      bar(b, p, s, thick * 0.46, color, 3);
      bar(b, q, r, thick * 0.46, color, 3);
      if (i < levels.length - 2) bar(b, r, s, thick * 0.55, inside ? INNER : IRON);
    });
  }
}

/** The great arch on one side: two bands with lace between them, lying in the lean of the legs. */
function bigArch(b: Builder): void {
  const n = 18;
  const at = (i: number, out: number, back = 0): V3 => {
    const a = (i / n) * Math.PI;
    const y = 1.5 + (6.2 + out) * Math.sin(a);
    return [-(5.15 + out) * Math.cos(a), y, half(y) + 0.06 - back];
  };
  const all = Array.from({ length: n + 1 }, (_, i) => i);
  b.tube(all.map((i) => at(i, 0)), [0.2, 0.2], TRIM, {}, 5, 1);
  b.tube(all.map((i) => at(i, 0.78)), [0.17, 0.17], IRON, {}, 5, 1);
  // Its underside, for whoever walks through.
  b.loft(all.map((i) => [at(i, 0), at(i, 0, 0.75)]), BEAM, {}, undefined, true);
  b.tube(all.map((i) => at(i, 0.02, 0.75)), [0.13, 0.13], INNER, {}, 4, 1);
  for (let i = 1; i < n; i++) {
    if (i % 2) bar(b, at(i, 0), at(i + 1, 0.78), 0.08, LACE, 3), bar(b, at(i, 0), at(i - 1, 0.78), 0.08, LACE, 3);
    else bar(b, at(i, 0), at(i, 0.78), 0.085, TRIM);
  }
}

/** A level band of crosses, `n` of them, along one side. */
function girder(b: Builder, y: number, h: number, n: number, r: number): void {
  const [low, top] = [half(y), half(y + h)];
  bar(b, [-low, y, low + 0.05], [low, y, low + 0.05], r * 1.7, IRON);
  for (let i = 0; i < n; i++) {
    const [p, q] = [(i / n) * 2 - 1, ((i + 1) / n) * 2 - 1];
    bar(b, [p * low, y, low + 0.05], [q * top, y + h, top + 0.05], r * 1.05, LACE, 3);
    bar(b, [q * low, y, low + 0.05], [p * top, y + h, top + 0.05], r * 1.05, LACE, 3);
    if (i) bar(b, [p * low, y, low + 0.05], [p * top, y + h, top + 0.05], r, IRON);
  }
}

/** One side of a balcony `w` out from the middle and `deep` wide: a frieze of little arches, and a rail. */
function balcony(b: Builder, w: number, deep: number, h: number, arches: number): void {
  // Each side stops where the next one starts, so they never overlap.
  const side = (y: number, tall: number, out: number, d: number, color: string) =>
    b.box(2 * out - d, tall, d, color, { at: [-d / 2, y, out - d / 2] }, 0);
  side(0, h, w, deep, BEAM);
  side(-0.1, 0.2, w + 0.12, 0.3, IRON);
  side(h - 0.06, 0.2, w + 0.26, deep + 0.26, TRIM);
  // Its underside, light and ribbed: that's what players see from under the arches.
  const [mid, z, long] = [-deep / 2, w - deep / 2, 2 * w - deep];
  const [x0, x1, z0, z1] = [mid - long / 2, mid + long / 2, z - deep / 2, z + deep / 2];
  b.sheet([[x0, -0.02, z0], [x1, -0.02, z0], [x1, -0.02, z1], [x0, -0.02, z1]], '#ffcf98', [0, -1, 0]);
  const ribs = Math.round(long / 1.5);
  for (let i = 0; i < ribs; i++) b.box(0.18, 0.2, deep - 0.3, LACE, { at: [x0 + ((i + 0.5) * long) / ribs, -0.2, z - 0.1] }, 0);
  const step = (2 * w) / arches;
  for (let i = 0; i < arches; i++) {
    const x = (i + 0.5) * step - w;
    b.relief(archLine(step * 0.86, h * 0.84, 2), 0.06, PALE, { at: [x, 0.08, w] });
    b.relief(archLine(step * 0.56, h * 0.62, 2), 0, HOLE, { at: [x, 0.12, w + 0.07] });
  }
  const rail = h + 0.55;
  bar(b, [-w - 0.12, rail, w + 0.12], [w + 0.12, rail, w + 0.12], 0.075, TRIM);
  for (let i = 0; i < arches; i++) bar(b, [i * step - w, h, w + 0.12], [i * step - w, rail, w + 0.12], 0.055, IRON, 3);
}

/** A little lift on its way up inside a leg. */
function lift(b: Builder, y: number, color: string): void {
  const mid = half(y) - leg(y) / 2;
  b.group({ at: [mid, y, mid], rot: [0, Math.PI / 4, 0] }, () => {
    b.box(1.15, 1.15, 1.15, color, {}, 0.16).box(1.25, 0.16, 1.25, C.white, { at: [0, 1.1, 0] }, 0);
    for (let i = 0; i < 4; i++) b.group({ rot: [0, (i * Math.PI) / 2, 0] }, () => b.box(0.82, 0.5, 0.06, GLASS, { at: [0, 0.48, 0.57] }, 0));
  });
}

function foot(b: Builder, i: number): void {
  const mid = half(0.8) - leg(0.8) / 2;
  b.group({ at: [mid, 0, mid] }, () => {
    b.box(4.9, 0.4, 4.9, '#eadcc4', {}, 0.1).box(4.5, 0.36, 4.5, '#fbf1dd', { at: [0, 0.36, 0] }, 0.1);
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(0.42, 0.6, 0.42, '#fff8ea', { at: [(x * leg(0.8)) / 2, 0.66, (z * leg(0.8)) / 2], rot: [0, Math.PI / 4, 0] }, 4);
    // Bushes along the outside, a door on the inside.
    for (const [x, z, r] of [[2.35, 0.9, 0.42], [0.7, 2.4, 0.4]]) b.blob(r, i % 2 ? C.leaf : C.leafDeep, { at: [x, r * 0.6, z] }, { seed: i + x });
    b.group({ at: [0, 0.7, 0] }, () => {
      b.box(1.7, 1.25, 1.7, '#fff3df', {}, 0).box(1.95, 0.18, 1.95, C.coral, { at: [0, 1.2, 0] }, 0);
      for (const turn of [Math.PI, -Math.PI / 2, 0, Math.PI / 2]) b.group({ rot: [0, turn, 0] }, () => b.relief(archLine(0.7, 0.95, 2), 0.03, '#8d9cc4', { at: [0, 0.06, 0.85] }));
    });
  });
}

/** The cabin at the top, its lamp and the flag. */
function top(b: Builder): void {
  b.group({ at: [0, 24.6, 0] }, () => {
    b.cyl(1.55, 1.0, 0.55, IRON, { rot: [0, Math.PI / 4, 0] }, 4);
    b.box(2.5, 0.22, 2.5, TRIM, { at: [0, 0.5, 0] }, 0.08);
    b.box(1.75, 0.85, 1.75, PALE, { at: [0, 0.7, 0] }, 0.08);
    four(b, () => {
      for (const x of [-0.52, 0, 0.52]) b.box(0.36, 0.46, 0.05, '#8d9cc4', { at: [x, 0.9, 0.87] }, 0);
      bar(b, [-1.2, 1.08, 1.2], [1.2, 1.08, 1.2], 0.055, TRIM);
      for (const x of [-1.2, -0.4, 0.4]) bar(b, [x, 0.7, 1.2], [x, 1.08, 1.2], 0.045, IRON);
    });
    b.box(2.15, 0.2, 2.15, IRON, { at: [0, 1.52, 0] }, 0.08);
    b.lathe([[0.82, 0], [0.8, 0.25], [0.55, 0.62], [0.36, 0.72], [0.36, 0.8]], LACE, { at: [0, 1.7, 0] }, 12);
    b.cyl(0.27, 0.27, 0.42, '#ffeeb0', { at: [0, 2.48, 0] }, 10).cyl(0.4, 0.36, 0.12, IRON, { at: [0, 2.42, 0] }, 10);
    b.lathe([[0.42, 0], [0.36, 0.14], [0.13, 0.32], [0.1, 0.6], [0.07, 1.7], [0, 1.78]], IRON, { at: [0, 2.88, 0] }, 10);
    b.ball(0.15, C.gold, { at: [0, 4.68, 0] }, 8);
    // The flag that flew here on the opening day: three waves of colour.
    ['#7f93d8', C.white, C.coral].forEach((color, i) => {
      const edge = (x: number): [V3, V3] => [[x, 3.72, Math.sin(x * 4) * 0.09], [x, 4.42, Math.sin(x * 4) * 0.09]];
      b.loft([0, 0.5, 1].map((t) => edge(0.05 + (i + t) * 0.36)), color, {}, undefined, true);
    });
  });
}

export default {
  draw: (b) => {
    four(b, (i) => {
      foot(b, i);
      legPart(b, [0.95, 2.75, 4.5, 6.15, 7.75, 9.5], 0.25);
      legPart(b, [10.3, 11.5, 12.6, 13.6], 0.19);
      bigArch(b);
      girder(b, 8.62, 0.8, 10, 0.075);
      b.group({ at: [0, 9.4, 0] }, () => balcony(b, 5.7, 2.7, 0.95, 13));
      girder(b, 13, 0.78, 7, 0.06);
      b.group({ at: [0, 13.75, 0] }, () => balcony(b, 3.5, 2.2, 0.85, 9));
      // The slim part: one face of it, up to the cabin.
      const levels = [14.5, 16.1, 17.5, 18.7, 19.8, 20.8, 21.75, 22.65, 23.5, 24.6];
      const at = (y: number, k: number): V3 => [k * half(y), y, half(y)];
      b.tube(levels.map((y) => at(y, 1)), [0.17, 0.13], IRON, {}, 6, 1);
      levels.slice(1).forEach((y, k) => {
        // Two crosses side by side where it's still wide.
        for (const [p, q] of k < 2 ? [[-1, 0], [0, 1]] : [[-1, 1]]) {
          bar(b, at(levels[k], p), at(y, q), 0.075, LACE);
          bar(b, at(levels[k], q), at(y, p), 0.075, LACE);
        }
        if (k < 2) bar(b, at(levels[k], 0), at(y, 0), 0.1, IRON);
        bar(b, at(y, -1), at(y, 1), 0.075, IRON);
      });
      // A glass pavilion on the first floor, between the legs.
      b.group({ at: [0, 10.35, 4.3] }, () => {
        b.box(3.6, 1.05, 1.3, '#f7d9c0', {}, 0).box(3.9, 0.18, 1.6, C.coral, { at: [0, 1.02, 0] }, 0);
        for (let k = -2; k <= 2; k++) b.box(0.52, 0.62, 0.06, GLASS, { at: [k * 0.66, 0.22, 0.65] }, 0);
      });
    });
    lift3(b);
    // The lift shaft up the middle, and the landing halfway.
    b.cyl(0.32, 0.42, 10.1, INNER, { at: [0, 14.5, 0] }, 6);
    b.box(2 * half(19.8) + 0.5, 0.26, 2 * half(19.8) + 0.5, TRIM, { at: [0, 19.68, 0] }, 0.08);
    top(b);
  },
  // Only the feet: the way under the arches stays open.
  solid: [-1, 1].flatMap((x) => [-1, 1].map((z) => ({ x: x * 7.5, z: z * 7.5, w: 4.9, d: 4.9 }))),
} satisfies Model;

function lift3(b: Builder): void {
  lift(b, 4.3, C.butter);
  b.group({ rot: [0, Math.PI, 0] }, () => lift(b, 3.2, C.coral));
  b.group({ rot: [0, Math.PI / 2, 0] }, () => lift(b, 11, C.butter));
}
