import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { GREEN, FRESH, puffs } from '../../../kit/parts/nature';

type V3 = readonly [number, number, number];
type P = readonly [number, number];

const WALL = '#f8e4bd';
const WALL_LOW = '#e6cda6';
const ROCK = '#ded2c0';
const ROCK_LOW = '#b3a29a';
const BLACK = '#3d3236';
const OCHRE = '#e0a04a';
const RUST = '#b9573a';

/** The painted wall: flat, so the animals keep their shape. */
const BACK = -1.5;
const W = 4.75;
const H = 5.1;

/** Points of a squarish arch, from its left foot over to its right one. */
const N = 26;
function arch(hw: number, h: number, z: (up: number) => number, rough = 0): V3[] {
  return Array.from({ length: N + 1 }, (_, i) => {
    const a = Math.PI * (1 - i / N);
    const [c, s] = [Math.cos(a), Math.max(0, Math.sin(a))];
    const k = 1 + rough * (Math.sin(i * 1.3 + z(0) * 1.9) + Math.sin(i * 0.62 - z(0) * 1.4));
    const up = s ** 0.72;
    return [Math.sign(c) * Math.abs(c) ** 0.72 * hw * k, up * h * k, z(up)] as const;
  });
}

/** A closed line smoothed through its points. */
function smooth(line: readonly P[], steps = 3): P[] {
  const n = line.length;
  return line.flatMap((b, i) => {
    const [a, c, d] = [line[(i + n - 1) % n], line[(i + 1) % n], line[(i + 2) % n]];
    return Array.from({ length: steps }, (_, s) => {
      const t = s / steps;
      const at = (k: 0 | 1) => b[k] + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k])));
      return [at(0), at(1)] as const;
    });
  });
}

/** A brush: flat paint on the wall, each layer a little in front of the last. Drawn facing right; `flip` turns the animal round. */
class Brush {
  constructor(private b: Builder, private x: number, private y: number, private size: number, private flip = 1) {}

  shape(line: readonly P[], color: string, layer: number, steps = 3): this {
    const pts = (steps > 1 ? smooth(line, steps) : line).map(([x, y]) => [this.x + x * this.size * this.flip, this.y + y * this.size] as const);
    this.b.relief(pts, 0, color, { at: [0, 0, BACK + 0.02 + layer * 0.022] });
    return this;
  }

  /** One stroke through the points, as wide as each says. */
  stroke(points: readonly (readonly [number, number, number])[], color: string, layer: number): this {
    const [left, right]: [P[], P[]] = [[], []];
    points.forEach(([x, y, w], i) => {
      const [a, c] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const [nx, ny] = [(-(c[1] - a[1]) / len) * (w / 2), ((c[0] - a[0]) / len) * (w / 2)];
      left.push([x + nx, y + ny]);
      right.unshift([x - nx, y - ny]);
    });
    return this.shape([...left, ...right], color, layer, 2);
  }

  dot(x: number, y: number, r: number, color: string, layer: number): this {
    return this.shape(Array.from({ length: 7 }, (_, i) => [x + Math.cos((i / 7) * 6.283) * r, y + Math.sin((i / 7) * 6.283) * r] as const), color, layer, 1);
  }
}

/** The great bull: pale, in a heavy black outline, with horns like a lyre and freckles on its face. */
function bull(p: Brush, fill: string) {
  const far = '#5b4a4a';
  p.stroke([[-1.05, -0.2, 0.26], [-0.86, -0.55, 0.15], [-0.98, -0.82, 0.1], [-0.84, -1.04, 0.15]], far, 0);
  p.stroke([[0.42, -0.3, 0.24], [0.28, -0.62, 0.14], [0.36, -0.86, 0.1], [0.24, -1.02, 0.15]], far, 0);
  p.stroke([[-1.28, 0.05, 0.4], [-1.26, -0.42, 0.21], [-1.42, -0.76, 0.12], [-1.28, -1.08, 0.18]], BLACK, 1);
  p.stroke([[0.62, -0.18, 0.34], [0.74, -0.56, 0.17], [0.64, -0.84, 0.12], [0.78, -1.08, 0.18]], BLACK, 1);
  p.stroke([[-1.42, 0.5, 0.07], [-1.66, 0.3, 0.07], [-1.7, -0.2, 0.06], [-1.62, -0.5, 0.15]], BLACK, 1);
  p.stroke([[0.98, 0.62, 0.13], [0.92, 0.9, 0.12], [1.1, 1.12, 0.09], [1.06, 1.36, 0.03]], BLACK, 1);
  p.stroke([[1.12, 0.6, 0.14], [1.32, 0.8, 0.13], [1.56, 0.92, 0.09], [1.58, 1.18, 0.03]], BLACK, 1);
  p.stroke([[0.92, 0.56, 0.1], [0.74, 0.74, 0.14], [0.62, 0.78, 0.03]], BLACK, 1);
  p.shape([[-1.42, 0.54], [-0.8, 0.6], [-0.1, 0.56], [0.45, 0.76], [0.8, 0.68], [1.08, 0.66], [1.24, 0.5], [1.6, 0.12], [1.5, -0.06], [1.2, 0.02], [0.98, -0.02], [0.8, -0.26], [0.45, -0.42], [-0.1, -0.36], [-0.7, -0.38], [-1.05, -0.3], [-1.42, -0.1], [-1.52, 0.25]], BLACK, 2);
  p.shape([[-1.3, 0.42], [-0.8, 0.48], [-0.1, 0.44], [0.42, 0.62], [0.76, 0.54], [1.0, 0.53], [1.14, 0.42], [1.38, 0.14], [1.32, 0.08], [1.14, 0.13], [0.9, 0.1], [0.7, -0.14], [0.42, -0.28], [-0.1, -0.24], [-0.7, -0.25], [-1.0, -0.17], [-1.3, 0.0], [-1.39, 0.25]], fill, 3);
  p.dot(1.08, 0.36, 0.055, BLACK, 4);
  for (const [x, y] of [[0.86, 0.38], [0.92, 0.24], [0.76, 0.26], [0.62, 0.4], [0.6, 0.18]]) p.dot(x, y, 0.036, BLACK, 4);
}

/** A little round-bellied horse with a brush of a mane. */
function horse(p: Brush, coat: string, belly: string) {
  p.stroke([[-0.72, -0.1, 0.26], [-0.62, -0.42, 0.12], [-0.76, -0.62, 0.08], [-0.6, -0.76, 0.12]], BLACK, 0);
  p.stroke([[0.5, -0.1, 0.22], [0.42, -0.42, 0.1], [0.24, -0.56, 0.08], [0.3, -0.72, 0.11]], BLACK, 0);
  p.stroke([[-0.95, 0.05, 0.3], [-1.0, -0.34, 0.14], [-1.16, -0.56, 0.08], [-1.06, -0.76, 0.13]], BLACK, 0);
  p.stroke([[0.7, 0, 0.24], [0.86, -0.32, 0.12], [1.04, -0.46, 0.08], [1.04, -0.66, 0.12]], BLACK, 0);
  p.stroke([[-1.02, 0.24, 0.1], [-1.3, 0.16, 0.13], [-1.42, -0.2, 0.12], [-1.38, -0.46, 0.03]], BLACK, 0);
  p.shape([[0.2, 0.32], [0.42, 0.66], [0.66, 0.98], [0.95, 1.1], [1.02, 0.86], [0.72, 0.6], [0.5, 0.26]], BLACK, 1);
  p.shape([[-1.06, 0.26], [-0.45, 0.3], [0.2, 0.28], [0.48, 0.46], [0.7, 0.78], [0.92, 0.94], [1.08, 0.86], [1.36, 0.54], [1.26, 0.42], [1.04, 0.52], [0.94, 0.4], [0.88, 0.02], [0.6, -0.26], [0, -0.42], [-0.55, -0.32], [-1.0, -0.18], [-1.16, 0.04]], coat, 2);
  p.shape([[-0.75, -0.18], [-0.2, -0.14], [0.45, -0.1], [0.5, -0.2], [0, -0.35], [-0.5, -0.27]], belly, 3);
  p.shape([[1.2, 0.58], [1.33, 0.55], [1.26, 0.45], [1.14, 0.5]], BLACK, 3);
  p.dot(1.02, 0.76, 0.045, BLACK, 3);
}

/** The stag, with more antler than stag. */
function stag(p: Brush) {
  p.stroke([[-0.5, 0, 0.24], [-0.46, -0.36, 0.1], [-0.6, -0.56, 0.07], [-0.52, -0.82, 0.09]], RUST, 0);
  p.stroke([[-0.62, 0, 0.24], [-0.74, -0.34, 0.1], [-0.88, -0.52, 0.07], [-0.84, -0.8, 0.09]], RUST, 0);
  p.stroke([[0.4, 0, 0.2], [0.46, -0.4, 0.09], [0.4, -0.58, 0.07], [0.46, -0.82, 0.09]], RUST, 0);
  p.stroke([[0.5, 0, 0.2], [0.7, -0.3, 0.09], [0.72, -0.52, 0.07], [0.86, -0.7, 0.09]], RUST, 0);
  for (const [x, lean] of [[0.66, -0.3], [0.8, 0.16]]) {
    p.stroke([[x, 0.86, 0.09], [x + lean * 0.8, 1.2, 0.08], [x + lean * 1.3 - 0.04, 1.6, 0.07], [x + lean * 0.8, 1.95, 0.03]], BLACK, 1);
    for (const [t, out] of [[1.08, 0.26], [1.36, 0.3], [1.62, 0.26]]) p.stroke([[x + lean * (t - 0.8) * 1.5, t, 0.07], [x + lean * (t - 0.8) * 1.5 + out * 0.8, t + 0.1, 0.06], [x + lean * (t - 0.8) * 1.5 + out, t + 0.28, 0.02]], BLACK, 1);
  }
  p.shape([[-0.72, 0.26], [-0.2, 0.26], [0.3, 0.3], [0.5, 0.56], [0.62, 0.88], [0.8, 0.92], [1.1, 0.7], [1.04, 0.6], [0.82, 0.62], [0.74, 0.36], [0.62, -0.06], [0.3, -0.18], [-0.3, -0.12], [-0.68, -0.12], [-0.8, 0.08]], RUST, 2);
  p.stroke([[-0.74, 0.24, 0.06], [-0.9, 0.2, 0.08], [-0.92, 0.04, 0.03]], BLACK, 3);
  p.dot(0.8, 0.78, 0.04, BLACK, 3);
}

/** Drawn at its own size, then brought down to sit well next to a traveller. */
const SIZE = 0.88;

function cave(b: Builder) {
  // The mouth reaches out at the sides and stops short overhead.
  const mouth = (up: number) => 2.2 - 1.9 * up;
  const inner = [
    arch(0.02, 0.02, () => BACK),
    arch(W * 0.5, H * 0.5, () => BACK),
    arch(W * 0.95, H * 0.95, () => BACK),
    arch(W * 0.99, H * 0.985, () => BACK + 0.13),
    arch(W, H, (up) => BACK + 0.45 + 0 * up),
    arch(W * 1.02, H * 1.02, (up) => (mouth(up) + BACK + 0.45) / 2),
    arch(W * 1.05, H * 1.03, mouth),
  ];
  b.loft(inner.slice(0, 3), WALL);
  b.loft(inner.slice(2), WALL, {}, WALL_LOW);
  b.loft(
    [
      inner[6],
      arch(W + 0.42, H + 0.3, (up) => mouth(up) + 0.3, 0.008),
      arch(W + 0.95, H + 0.72, (up) => mouth(up) + 0.1, 0.014),
      arch(W + 1.2, H + 0.95, (up) => mouth(up) - 0.6, 0.018),
      arch(W + 1.15, H + 0.95, (up) => -0.7 - 0.3 * up, 0.028),
      arch(W + 0.75, H + 0.6, () => -1.9, 0.034),
      arch(W - 0.1, H - 0.35, () => -2.75, 0.04),
      arch(W - 1.6, H - 2, () => -3.15, 0.04),
      arch(0.02, 0.02, () => -3.2),
    ],
    ROCK,
    {},
    ROCK_LOW
  );

  // The paintings: two bulls face to face, as in the great hall, and the small ones at their feet.
  bull(new Brush(b, -2.12, 3.2, 1.12), '#fff6e2');
  bull(new Brush(b, 2.12, 3.2, 1.12, -1), '#fbe3b8');
  horse(new Brush(b, -2.55, 1.14, 1.02), OCHRE, '#f6dcab');
  stag(new Brush(b, -0.1, 1.0, 0.92));
  horse(new Brush(b, 2.6, 1.14, 1.02, -1), RUST, '#d98a62');
  const signs = new Brush(b, 0, 0, 1);
  for (let i = 0; i < 6; i++) signs.dot(-0.62 + i * 0.25, 4.62 + Math.sin(i * 1.4) * 0.05, 0.07, i % 2 ? BLACK : RUST, 0);

  // Earth, and what the painters left: a lamp, bowls of colour and a brush.
  b.prism(smooth([[-5, 1.6], [-3.6, 2.9], [-1.2, 3.3], [1.4, 3.2], [3.7, 2.9], [5, 1.6], [4.7, -1.5], [-4.7, -1.5]]).map(([x, z]) => [x, z] as const), 0.07, '#ead7b4');
  b.group({ at: [-1.55, 0.07, 1.75] }, () => {
    b.lathe([[0, 0], [0.34, 0], [0.42, 0.16], [0.34, 0.2], [0.26, 0.12], [0, 0.1]], '#b98a78', {}, 12);
    b.lathe([[0.13, 0], [0.17, 0.12], [0.1, 0.32], [0, 0.52]], '#ffb54d', { at: [0, 0.12, 0] }, 8).lathe([[0.09, 0], [0.11, 0.08], [0, 0.32]], '#fff0a8', { at: [0, 0.13, 0.08] }, 7);
  });
  for (const [x, z, color] of [[1.35, 1.9, RUST], [1.95, 1.55, OCHRE], [2.1, 2.15, BLACK]] as const) {
    b.group({ at: [x, 0.07, z] }, () => b.lathe([[0, 0], [0.17, 0], [0.27, 0.17], [0.23, 0.19], [0.2, 0.13]], '#d9c3a5', {}, 11).ball(0.21, color, { at: [0, 0.11, 0], scale: [1, 0.4, 1] }, 9));
  }
  b.tube([[1.2, 0.27, 1.95], [0.85, 0.12, 2.25]], [0.03, 0.035], C.wood, {}, 5).ball(0.06, RUST, { at: [1.23, 0.285, 1.925] }, 6);

  // Boulders round the mouth and the foot of the hill.
  const stones: [number, number, number, number, number?][] = [
    [-5.35, 0.35, 2.25, 0.95], [-4.6, 0.12, 2.95, 0.5], [5.3, 0.4, 2.2, 1], [4.55, 0.12, 2.95, 0.55], [5.75, 0.25, 0.9, 0.8], [-5.8, 0.2, 0.7, 0.75],
    [-5.35, 2.35, 1.35, 0.8, 0.8], [5.4, 2.6, 1.2, 0.72, 0.9], [-4.7, 4.35, 0.75, 0.85, 0.8], [4.75, 4.5, 0.65, 0.8], [-4.5, 0.2, -2.3, 0.95], [4.3, 0.25, -2.5, 1], [0.6, 0.2, -3.2, 0.85], [-1.6, 0.9, -3, 0.95], [2.4, 1.5, -2.85, 0.9],
  ];
  stones.forEach(([x, y, z, r, sq = 0.78], i) => b.blob(r, i % 3 ? ROCK : '#eae0cf', { at: [x, y, z], rot: [0, i * 1.7, 0.2], scale: [1.05, sq, 0.95] }, { foot: ROCK_LOW, seed: i, lump: 0.07 }));

  // The hill's turf lies over the top like icing, with oaks on it.
  b.blob(1, '#b9e0a0', { at: [0, 5.95, -0.95], scale: [3.4, 0.55, 1.35] }, { foot: '#84c08c', detail: 3, lump: 0.05, seed: 2 });
  b.blob(1, '#aedb9c', { at: [-3.1, 5.4, -1], scale: [1.9, 0.6, 1.25], rot: [0, 0, 0.42] }, { foot: '#7dbb89', detail: 2, lump: 0.06, seed: 4 });
  b.blob(1, '#aedb9c', { at: [3.2, 5.35, -1.05], scale: [1.9, 0.6, 1.25], rot: [0, 0, -0.45] }, { foot: '#7dbb89', detail: 2, lump: 0.06, seed: 6 });
  b.blob(1, '#aedb9c', { at: [0.2, 4.1, -2.65], scale: [2.6, 1.5, 0.7], rot: [0.35, 0, 0] }, { foot: '#7dbb89', detail: 2, lump: 0.07, seed: 7 });
  b.tube([[-1.7, 6.2, -1.1], [-1.6, 6.8, -1.1], [-1.75, 7.3, -1.05]], [0.2, 0.15, 0.13], C.woodDeep, {}, 6);
  puffs(b, GREEN, [[-1.75, 7.75, -1.05, 0.85, 2], [-2.4, 7.4, -1, 0.55], [-1.05, 7.35, -1.15, 0.55]]);
  puffs(b, FRESH, [[1.4, 6.5, -0.8, 0.5], [1.95, 6.35, -1, 0.42], [-3.6, 5.95, -0.6, 0.42], [5.35, 0.45, 3, 0.42], [-5.7, 0.3, 1.7, 0.4], [-0.6, 0.35, -3.6, 0.5]]);
  // Flowers, and ivy that hangs over the edge.
  for (const [x, y, z, color] of [[0.3, 6.5, -0.2, C.butter], [0.65, 6.46, -0.15, C.white], [-0.5, 6.5, -0.25, '#f7a9c0'], [2.6, 6.13, -0.35, C.butter]] as const)
    b.ball(0.12, color, { at: [x, y, z], scale: [1, 0.6, 1] }, 6);
  for (const [x, y, n] of [[-3.4, 5.35, 5], [-2.95, 5.6, 3], [3.5, 5.3, 4]] as const)
    for (let i = 0; i < n; i++) b.leaf(0.34, 0.3, i % 2 ? '#7cc48f' : '#9ad6a0', { at: [x + (i % 2 ? 0.09 : -0.09), y - i * 0.2, 0.95 + 0.05 * i] }, { lift: -1.1, droop: 0.3, steps: 1 });
  // Behind: ledges with ferns and bushes, a young oak, and the little hole it was found through.
  for (const [x, y, z, r, sq] of [[-3.1, 2.7, -2.75, 1.05, 0.5], [1.5, 2.55, -3.05, 1.15, 0.42], [3.7, 3.3, -2.3, 0.95, 0.55], [-0.7, 1.75, -3.2, 0.8, 0.5]]) {
    b.blob(r, ROCK, { at: [x, y, z], scale: [1.25, sq, 0.75] }, { foot: ROCK_LOW, seed: x, lump: 0.07 });
    b.blob(r * 0.92, '#b9e0a0', { at: [x, y + r * sq * 0.42, z], scale: [1.2, sq * 0.75, 0.72] }, { foot: '#84c08c', seed: x + 1, lump: 0.05 });
  }
  puffs(b, GREEN, [[-3.7, 3.35, -2.75, 0.42], [2.1, 3.15, -3.1, 0.45], [4.1, 3.95, -2.3, 0.4], [-3.2, 0.35, -3.4, 0.6], [3, 0.4, -3.5, 0.65]]);
  b.blob(0.62, '#8d7f80', { at: [0.4, 0.75, -3.12], scale: [1, 1.15, 0.3] }, { lump: 0.04 }).blob(0.5, BLACK, { at: [0.4, 0.72, -3.24], scale: [0.95, 1.12, 0.26] }, { lump: 0.04 });
  for (let i = 0; i < 6; i++) b.leaf(0.62, 0.24, i % 2 ? '#7cc48f' : '#9ad6a0', { at: [1.35, 0.1, -3.55] }, { turn: i * 1.05, lift: 0.95, droop: 1.2, steps: 2 });
}

export default {
  // The hill cut open: a shallow cave, so that nothing hides its wall from a camera above.
  draw: (all) => all.group({ scale: SIZE }, () => cave(all)),
  solid: [{ w: 8.5, d: 1.75, z: -2.05 }, { w: 1.35, d: 3.7, x: -4.65, z: 0.6 }, { w: 1.35, d: 3.7, x: 4.65, z: 0.6 }],
} satisfies Model;
