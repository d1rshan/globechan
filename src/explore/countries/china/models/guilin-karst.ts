import type { Builder, Model } from '../../../kit/builder';

type Point = readonly [number, number, number];

const HILLS = [
  [-4.45, -1.03, 1.55, 1.45, 4.87],
  [-2.67, -2.43, 1.79, 1.32, 6.56],
  [-0.82, -3.02, 1.37, 1.52, 4.7],
  [1.2, -3.29, 1.58, 1.18, 5.7],
  [3.52, -2.03, 2.14, 1.68, 6.63],
  [4.08, 0.06, 1.64, 1.25, 3.36],
  [-3.83, 0.74, 1.24, 1.21, 2.59],
] as const;
const STRATA = [
  [0, 1.1], [0.07, 1], [0.21, 0.83], [0.45, 0.71], [0.62, 0.61],
  [0.76, 0.51], [0.88, 0.4], [0.95, 0.25], [0.99, 0.13], [1, 0.001],
] as const;
const LIMESTONE = ['#8ea69a', '#a9b5a4', '#91a79e'];
const FOREST = ['#76a988', '#8ab68c', '#6c9f86', '#a0bd8e'];

function peak(b: Builder, hill: (typeof HILLS)[number], seed: number): void {
  const [x, z, rx, rz, h] = hill;
  const lean = Math.sin(seed * 2) * 0.85;
  const point = (y: number, r: number, a: number, extra = 0): Point => {
    const rib = 1 + (0.11 * Math.sin(a * 3 + seed) + 0.06 * Math.cos(a * 7 - y * 2)) * Math.min(1, r * 3);
    const shoulder = 1 + 0.25 * Math.sin(seed * 1.47) * Math.sin(y * Math.PI);
    r *= shoulder;
    return [x + Math.sin(a) * (rx * r + extra) * rib + lean * y ** 1.4, 0.13 + y * h, z + Math.cos(a) * (rz * r + extra) * rib - 0.26 * y];
  };
  b.loft(STRATA.map(([y, r]) => Array.from({ length: 23 }, (_, j) => point(y, r, j * Math.PI / 11))), LIMESTONE[seed % LIMESTONE.length], {}, '#607e78');
  // Dense forest at the foot and on the humps, with the limestone showing through in steep runs.
  for (const [row, count, scale] of [[1, 7, 0.43], [3, 3, 0.37], [5, 4, 0.32], [6, 3, 0.27], [7, 3, 0.26], [8, 2, 0.21]] as const) {
    const [y, r] = STRATA[row];
    for (let j = 0; j < count; j++) {
      const clump = 0.19 * Math.sin(j * 2.8 + seed * 0.7);
      const a = ((j + row * 0.31 + seed * 0.17 + clump) / count) * Math.PI * 2;
      const at = point(y - 0.018 + 0.022 * Math.sin(j + seed), r, a, -0.095);
      b.blob(scale * (1 + 0.19 * Math.sin(j * 7 + seed)), FOREST[(row + j) % FOREST.length], { at, scale: [1.3, 0.91 + 0.4 * Math.abs(clump), 1.13] }, { seed: seed + j, foot: '#618e76', detail: 1, lump: 0.13 });
    }
  }
}

function bambooRaft(b: Builder): void {
  b.group({ at: [0.24, 0.18, 2.15], rot: [0, 1.02, 0] }, () => {
    for (const x of [-0.28, -0.17, -0.055, 0.055, 0.17, 0.28]) {
      b.tube([[x, 0.17, -1.16], [x, 0.031, -0.82], [x, 0.012, 0], [x, 0.037, 0.81], [x, 0.22, 1.23]], [0.037, 0.052, 0.056, 0.05, 0.035], '#b9905d', {}, 6);
    }
    for (const z of [-0.77, -0.4, 0.46, 0.77])
      b.box(0.65, 0.07, 0.08, '#8d7658', { at: [0, 0.056, z] }, 0.02);
    for (const x of [-0.24, 0.24]) for (const z of [-0.35, 0.23])
      b.cyl(0.024, 0.027, 0.61, '#a8855d', { at: [x, 0.07, z] }, 6);
    for (const z of [-0.48, -0.25, -0.02, 0.21, 0.37]) {
      b.tube([[-0.34, 0.62, z], [-0.21, 0.745, z], [0, 0.79, z], [0.21, 0.745, z], [0.34, 0.62, z]], [0.078], '#d8b17b', {}, 7, 2);
    }
    b.box(0.42, 0.1, 0.24, '#a9845c', { at: [0, 0.075, 0.01] }, 0.028);
    b.tube([[0.48, -0.04, -0.14], [0.29, 0.35, -0.52], [0.03, 0.77, -0.9]], [0.03, 0.024, 0.021], '#806750', {}, 6);
  });
}

export default {
  draw(b) {
    // The Li River bends between the peaks. The shallows and wake keep the surface readable from above.
    const river = [[-6.24, -1.3], [-5.71, -3.08], [-3.92, -4.14], [-0.72, -4.65], [2.96, -4.6], [5.24, -3.66], [6.13, -2.04], [6.08, 0.67], [5.32, 2.6], [2.97, 3.91], [0.48, 4.15], [-2.39, 3.9], [-4.49, 2.72], [-5.73, 1.33]] as const;
    b.prism(river, 0.15, '#82bcb4', { at: [0, -0.035, 0] });
    b.prism(river, 0.025, '#9ed4c5', { at: [0.02, 0.115, -0.02], scale: [0.95, 1, 0.94] });
    HILLS.forEach((hill, i) => peak(b, hill, i));
    for (const [x, z, r, seed] of [[-4.22, 1.95, 0.4, 2], [-3.47, 1.99, 0.28, 3], [3.31, 1.29, 0.32, 1], [3.73, 1.68, 0.53, 5], [5.19, 0.48, 0.48, 7]] as const) {
      b.blob(r, '#a7b89f', { at: [x, 0.16, z], scale: [1.15, 0.54, 0.78] }, { seed, foot: '#7d9b8d' });
      b.blob(r * 0.79, '#9eb580', { at: [x - 0.14, 0.29, z - 0.03], scale: [1.2, 0.5, 0.9] }, { seed, foot: '#72947b' });
    }
    for (const [x, z, length, turn] of [[-2.02, 1.65, 1.52, 0.18], [-0.51, 2.75, 1.81, -0.18], [0.8, 3.16, 0.96, -0.16], [2.66, 1.16, 1.68, 0.12], [2.85, 0.77, 1.07, 0.27], [-4.53, 2.56, 0.68, -0.17], [0.41, -0.08, 1.43, -0.22]] as const)
      b.tube([[0, 0, 0], [length * 0.48, 0, 0.047], [length, 0, 0]], [0.013, 0.026, 0.014], '#d2ece0', { at: [x, 0.146, z], rot: [0, turn, 0] }, 5, 2);
    bambooRaft(b);
    // The bow parts the water, and the narrow wake bends back behind the raft.
    b.group({ at: [0.24, 0.146, 2.15], rot: [0, 1.02, 0] }, () => {
      for (const s of [-1, 1]) {
        b.tube([[s * 0.16, 0, 1.21], [s * 0.33, 0, 0.9], [s * 0.43, 0, 0.62]], [0.012, 0.023, 0.012], '#e2f2e4', {}, 5);
        b.tube([[s * 0.17, 0, -1.14], [s * 0.18, 0, -1.4], [s * 0.32, 0, -1.85]], [0.016, 0.017, 0.009], '#c9e9dc', {}, 5);
      }
    });
  },
  solid: HILLS.map(([x, z, rx, rz]) => ({ x, z, r: Math.min(rx, rz) * 0.85 })),
} satisfies Model;
