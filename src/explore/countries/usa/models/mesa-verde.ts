import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const SANDSTONE = ['#f2ca91', '#ffe0ae', '#e9b17e'];
const SHADE = '#794942';
const TIMBER = '#ab6b49';

// The shelter is a long, deep scoop under the lip of the mesa. Its ceiling
// rises towards the middle, leaving room for the tall square tower.
function alcove(b: Builder): void {
  const layers = [
    ['#a85745', '#dd905e', [[-0.08, 3.65], [0.42, 3.54], [0.88, 3.16]]],
    ['#e49861', '#ffd59a', [[0.88, 3.16], [1.04, 3.15], [1.17, 2.87], [1.22, -1.92]]],
    ['#a5634c', '#84493a', [[1.22, -1.92], [1.75, -2.37], [3.16, -2.58], [4, -2.22]]],
    ['#a56544', '#cc8255', [[4, -2.22], [4.61, -1.48], [4.97, -0.22]]],
    ['#d78554', '#edaa70', [[4.97, -0.22], [5.28, 1.1], [5.47, 1.43]]],
    ['#b86844', '#de8c55', [[5.47, 1.43], [5.62, 1.64], [5.94, 1.63]]],
    ['#f1b57e', '#ffdb9d', [[5.94, 1.63], [6.18, 1.7], [6.37, 1.41]]],
  ] as const;
  const row = (y: number, face: number) => {
    const points = (back: boolean) => Array.from({ length: 25 }, (_, i) => {
      const t = i / 12 - 1;
      const wave = 0.16 * Math.sin(15 * t + y * 0.49) + 0.08 * Math.sin(34 * t);
      const x = (6.02 + 0.102 * Math.cos(2 * y)) * t;
      const rise = 0.17 * Math.sin(9 * t) + 0.14 * Math.sin(3 * t - y);
      const z = back ? -3.23 + wave * 1.55 + 0.42 * t ** 8 : face + wave + t ** 2 * (face > 1.8 ? -0.59 : 1.31 - 0.61 * face);
      return [x, y + (y > 1.22 ? rise - Math.min(0.84, (y - 1.23) * 0.4) * t ** 4 : 0), z] as const;
    });
    const front = points(false);
    return [...front, ...points(true).reverse(), front[0]];
  };
  for (const [foot, color, profile] of layers) b.loft(profile.map(([y, face]) => row(y, face)), color, {}, foot);
  const rim = row(6.37, 1.41);
  b.loft([rim, rim.map(([x, y, z]) => [x * 0.95, y + 0.15, z * 0.92]), rim.map(([x, y]) => [x * 0.94, y + 0.22, -1])], '#ffd89f', {}, '#e7a878');
}

function room(b: Builder, x: number, z: number, w: number, d: number, h: number, color: string, turn = 0): void {
  b.group({ at: [x, 1.17, z], rot: [0, turn, 0] }, () => {
    b.box(w, h, d, color, {}, 0.075);
    b.box(w - 0.25, 0.035, d - 0.25, '#d09468', { at: [0, h - 0.02, 0] }, 0);
    const stories = Math.round(h);
    for (let i = 0; i < stories; i++) {
      const y = i * h / stories + 0.16;
      const door = i === 0;
      if (door && h > 1.4) b.box(0.47, 0.21, 0.1, SHADE, { at: [0, y + 0.34, d / 2 - 0.021] }, 0);
      b.box(door ? 0.30 : 0.2 + 0.09 * (i % 2), door ? 0.56 : 0.31, 0.09, SHADE, { at: [0, y, d / 2 - 0.026] }, 0);
      b.box(door ? 0.52 : 0.4, 0.078, 0.125, TIMBER, { at: [0, y + (door ? 0.55 : 0.3), d / 2 - 0.03] }, 0);
      for (const s of [-1, 1]) {
        b.box(0.073, 0.25, 0.21, SHADE, { at: [s * (w / 2 - 0.02), y + 0.19, 0] }, 0);
        b.box(0.29, 0.089, 0.087, C.sand, { at: [s * w * 0.32, y + (s > 0 ? 0.32 : 0.08), d / 2 - 0.024] }, 0);
      }
    }
    for (const s of [-1, 1]) {
      b.box(w * 0.46, s > 0 ? 0.24 : 0.14, 0.17, color, { at: [s * w * 0.236, h - 0.06, d / 2 - 0.1] }, 0);
      b.box(0.17, s > 0 ? 0.28 : 0.17, d * 0.58, color, { at: [s * (w / 2 - 0.1), h - 0.038, d * 0.19] }, 0);
      b.box(0.27, 0.12, 0.21, '#ecc087', { at: [s * w * 0.32, h + (s > 0 ? 0.17 : 0.064), d * 0.39] }, 0);
    }
  });
}

function kiva(b: Builder, x: number, z: number, r: number): void {
  b.group({ at: [x, 1.18, z], scale: r }, () => {
    b.lathe([[1, 0], [1, 0.3], [0.94, 0.38], [0.81, 0.38], [0.76, 0.31], [0.76, 0.08], [0, 0.08]], '#ffe1a9', {}, 16, '#ba714f');
    b.ring(6, 0.73, () => b.box(0.25, 0.23, 0.25, '#f4c28e', { at: [0, 0.08, 0] }, 0));
  });
}

function ladder(b: Builder, x: number, z: number, h: number): void {
  b.group({ at: [x, 1.17, z], rot: [-0.31, 0, 0] }, () => {
    for (const s of [-1, 1]) b.cyl(0.048, 0.057, h, TIMBER, { at: [s * 0.23, 0, 0] }, 6);
    for (let y = 0.27; y < h - 0.19; y += 0.26) b.cyl(0.033, 0.033, 0.61, C.woodDeep, { at: [0.305, y, 0], rot: [0, 0, Math.PI / 2] }, 5);
  });
}

export default {
  draw: (b) => {
    alcove(b);
    for (const [x, z, w, d, h, shade, turn] of [
      [-4.96, 0.18, 1.3, 1.37, 1.37, 0, 0.4], [-3.87, -0.51, 1.09, 1.53, 2.24, 1, 0.27],
      [-2.68, -0.74, 1.42, 1.61, 3.55, 0, 0.19], [-1.5, -0.77, 1.03, 1.45, 2.12, 1, 0.1],
      [-0.16, -0.85, 1.86, 1.57, 1.38, 0, -0.08], [1.77, -1.2, 1.56, 1.26, 2.81, 2, -0.18],
      [3.07, -0.97, 1.1, 1.26, 2.31, 1, -0.12], [4.37, -0.32, 1.71, 1.42, 1.44, 0, -0.38],
      [-3.2, 0.56, 1.13, 1.25, 1.11, 2, 0.19], [-0.92, 0.52, 1.5, 1.4, 0.81, 0, 0.13],
      [3.13, 0.57, 1.4, 1.23, 1.26, 0, -0.27],
    ]) room(b, x, z, w, d, h, SANDSTONE[shade], turn);
    b.lathe([[0.95, 1.14], [0.88, 3.61], [0.84, 3.72], [0.67, 3.72], [0.62, 3.43], [0, 3.43]], '#f9d99e', { at: [1.26, 0, 0.24] }, 18, '#dda16d');
    for (const turn of [-0.75, 0.41, 1.32]) {
      b.group({ at: [1.26, 0, 0.24], rot: [0, turn, 0] }, () => {
        for (const y of [1.78, 2.92]) b.box(0.24, 0.34, 0.12, SHADE, { at: [0, y, 0.882] }, 0);
      });
    }
    kiva(b, -4.14, 1.74, 0.8);
    kiva(b, -1.88, 1.95, 0.92);
    kiva(b, 0.57, 2.08, 0.88);
    kiva(b, 4.01, 1.71, 0.73);
    ladder(b, -1.79, 0.69, 2.96);
    ladder(b, 2.93, 1.6, 1.88);
    // Broken ledges at the lip of the alcove and on the canyon side.
    for (const [x, z, r] of [[-4.4, 3.27, 0.59], [2.13, 3.3, 0.68], [3.11, 3.18, 0.49], [-1.13, 3.59, 0.46], [-1.68, -3.09, 0.81], [-0.54, -3.25, 0.46], [3.97, -3.33, 0.43]]) {
      b.blob(r, '#ffc987', { at: [x, z > 0 ? r * 0.64 : r * 1.19, z], scale: [1.38, z > 0 ? 0.76 : 1.24, 0.91] }, { foot: '#c87a54', seed: x });
      b.blob(0.18, C.leafDeep, { at: [x - r, 0.13, z + Math.sign(z) * 0.3] });
    }
    for (const [x, y, z] of [[-1.91, 6.52, -1.63], [-1.41, 6.41, -1.45], [2.71, 6.17, 0.64], [3.04, 6.26, 0.18]]) {
      b.blob(0.37, '#f4b678', { at: [x, y, z], scale: [1.19, 0.87, 1] }, { foot: '#d48654', detail: 0 });
    }
    for (const [x, y, z, r] of [
      [-4.68, 5.91, 0.25, 1.12], [-3.62, 6.22, 0.12, 0.71], [4.36, 6.04, -0.78, 1.16],
      [3.67, 6.07, -1.1, 0.69], [1.14, 6.32, -2.09, 0.79], [-5.69, 1.08, 1.71, 1.14],
      [5.54, 1.1, 1.83, 1.32], [4.44, 0, -3.28, 1.26], [3.26, 0, -3.3, 0.97], [-4.62, 0, -3.25, 1.13],
    ]) {
      b.group({ at: [x, y, z], scale: r }, () => {
        b.cyl(0.071, 0.107, 0.74, TIMBER, { at: [0, -0.09, 0] }, 7);
        b.blob(0.45, '#80b278', { at: [-0.05, 0.84, 0], scale: [0.95, 1.37, 1] }, { foot: '#44785d' });
        b.blob(0.28, C.leafDeep, { at: [0.32, 0.58, 0.04] }, { foot: '#417858' });
        b.blob(0.28, '#72b47b', { at: [-0.29, 0.53, 0.09] }, { foot: '#417858' });
      });
    }
  },
  solid: { w: 12.5, d: 7.8 },
} satisfies Model;
