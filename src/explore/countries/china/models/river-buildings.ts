import type { Builder, Model } from '../../../kit/builder';
import { door, gable, pot, shutters } from '../../../kit/parts/building';

const TILE = ['#627b86', '#405c6f'] as const;
const WOOD = '#a35447';

function pavilionRoof(b: Builder) {
  const tile = '#537c83';
  const trim = '#345e66';
  const widths = [2.53, 2.03, 1.35, 0.61, 0.29];
  const heights = [0, 0.12, 0.45, 0.94, 1.2];
  for (let side = 0; side < 4; side++) {
    b.group({ rot: [0, side * Math.PI / 2, 0] }, () => {
      const rows = widths.map((w, i) =>
        Array.from({ length: 7 }, (_, j) => {
          const s = (j - 3) / 3;
          return [s * w, heights[i] + (0.24 - i * 0.045) * s ** 6, w] as const;
        })
      );
      b.loft(rows, tile, {}, trim);
      b.tube(rows[0], [0.09, 0.07], trim, {}, 4, 1);
      for (let i = 0; i < rows[0].length; i += 3) b.tube(rows.map((row) => row[i]), [0.06, 0.036], trim, {}, 4, 1);
    });
  }
  b.box(0.61, 0.09, 0.61, trim, { at: [0, 1.2, 0] }, 0);
  b.lathe([[0.21, 0], [0.24, 0.15], [0.10, 0.4], [0, 0.53]], '#e1be77', { at: [0, 1.25, 0] }, 8);
}

export default {
  'river-house': {
    draw: (b) => {
      const white = '#fff1dc';
      b.box(4.06, 0.2, 3.6, '#b4b8ac', {}, 0);
      b.box(3.62, 2.22, 3.14, white, { at: [0, 0.18, 0] }, 0);
      b.group({ at: [0, 2.4, 0] }, () => {
        gable(b, 3.11, 1.02, 3.56, white);
        for (const side of [0, Math.PI]) b.group({ rot: [0, side, 0] }, () => {
          b.loft(
            [[0, 1.17], [0.7, 0.69], [1.35, 0.23], [1.88, 0.04]].map(([z, y]) =>
              [-2.09, -1.81, 0, 1.81, 2.09].map((x) => [x, y + 0.10 * (Math.abs(x) / 2.09) ** 8, z] as const)
            ),
            TILE[0], {}, TILE[1], true
          );
          for (const x of [-1.9, -1.38, -0.83, -0.28, 0.28, 0.83, 1.38, 1.9]) {
            b.cyl(0.1, 0.08, 0.24, TILE[1], { at: [x, 0.09, 1.68], rot: [1.26, 0, 0] }, 5);
          }
        });
        b.box(4.22, 0.12, 0.19, TILE[1], { at: [0, 1.14, 0] }, 0);
      });
      for (const s of [-1, 1]) {
        // Stepped gable end walls, each finished with a slim dark cap.
        for (const [z, h] of [[-1.12, 0.29], [-0.55, 0.58], [0, 0.92], [0.55, 0.58], [1.12, 0.29]]) {
          b.box(0.24, h, 0.57, white, { at: [s * 1.88, 2.59, z] }, 0);
          b.box(0.35, 0.1, 0.68, TILE[1], { at: [s * 1.88, 2.59 + h, z] }, 0);
        }
        b.group({ at: [s * 1.82, 1.16, 0], rot: [0, s * Math.PI / 2, 0] }, () => shutters(b, 0.8, 0.68, '#607f7c'));
      }
      b.group({ at: [-0.55, 0.19, 1.58] }, () => door(b, 0.81, 1.5, WOOD));
      b.group({ at: [0.85, 0.99, 1.59] }, () => shutters(b, 0.7, 0.72, '#607f7c'));
      b.group({ at: [-0.38, 1.1, -1.58], rot: [0, Math.PI, 0] }, () => shutters(b, 0.88, 0.68, '#607f7c'));
      b.group({ at: [1.37, 0.02, 1.8] }, () => pot(b, 0.3, 'leaves'));
    },
    solid: { w: 3.63, d: 3.18 },
  },
  'oasis-house': {
    draw: (b) => {
      const clay = '#dfb687';
      const shade = '#c58f65';
      b.box(3.7, 2.19, 3.03, clay, {}, 0.09);
      b.box(3.95, 0.14, 3.27, shade, { at: [0, 2.12, 0] }, 0);
      b.box(3.88, 0.14, 3.2, '#efcb94', { at: [0, 2.29, 0] }, 0);
      b.group({ at: [0.38, 0.02, 1.51] }, () => door(b, 0.92, 1.72, '#448779', '#e8c594'));
      b.group({ at: [-1.0, 1.02, 1.52] }, () => shutters(b, 0.68, 0.65, '#528a83'));
      for (const x of [-1.3, -0.65, 0, 0.65, 1.3]) {
        b.cyl(0.095, 0.095, 0.17, '#94735e', { at: [x, 1.96, 1.53], rot: [Math.PI / 2, 0, 0] }, 5);
      }
      b.box(0.7, 0.38, 0.05, '#b47d5c', { at: [-0.76, 1.12, -1.53] }, 0);
      b.box(0.05, 0.5, 0.53, '#af7f5a', { at: [1.87, 0.98, 0] }, 0);
    },
    solid: { w: 3.73, d: 3.08 },
  },
  'view-pavilion': {
    draw: (b) => {
      b.box(4.25, 0.25, 4.05, '#a9b3a9', {}, 0);
      b.box(4.03, 0.14, 3.84, '#e3d3b1', { at: [0, 0.25, 0] }, 0.045);
      for (const x of [-1.68, 1.68]) for (const z of [-1.65, 1.65]) {
        b.cyl(0.24, 0.28, 0.2, '#a9b3a9', { at: [x, 0.39, z] }, 8);
        b.cyl(0.14, 0.17, 2.78, WOOD, { at: [x, 0.56, z] }, 8);
        b.box(0.54, 0.15, 0.3, '#548677', { at: [x, 2.83, z] }, 0);
      }
      for (const z of [-1.7, 1.7]) b.box(3.68, 0.24, 0.23, WOOD, { at: [0, 3.04, z] }, 0);
      for (const x of [-1.7, 1.7]) {
        b.box(0.24, 0.23, 3.69, WOOD, { at: [x, 3.04, 0] }, 0);
        b.box(0.2, 0.15, 3.32, '#608e80', { at: [x, 1.13, 0] }, 0);
        for (const z of [-1.1, -0.37, 0.37, 1.1]) b.box(0.09, 0.67, 0.15, WOOD, { at: [x, 0.5, z] }, 0);
      }
      b.group({ at: [0, 3.29, 0] }, () => pavilionRoof(b));
    },
    solid: { w: 4.23, d: 4.04 },
  },
} satisfies Record<string, Model>;
