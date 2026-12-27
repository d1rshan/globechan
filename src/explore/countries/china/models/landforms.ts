import type { Builder, Model } from '../../../kit/builder';

type Point = readonly [number, number, number];

const across = 16;
const turns = Array.from({ length: across + 1 }, (_, i) => i * 2 * Math.PI / across);

function strata(b: Builder, radius: number, height: number, colors: readonly string[], spread: number, seed: number) {
  const layers = colors.length;
  const ring = (level: number) => turns.map((a): Point => {
    const y = level / layers;
    const rib = 1 + 0.085 * Math.cos(a * 5 + seed) + 0.07 * Math.sin(a * 3 - 1);
    const r = radius * rib * (1 - y ** 1.34 * 0.91);
    return [Math.sin(a) * r + y * spread, y * (height + Math.sin(a * 3 + seed) * 0.2) + Math.cos(a + seed) * y * 0.62 - 0.13, Math.cos(a) * r * 0.83];
  });
  colors.forEach((color, i) => b.loft([ring(i), ring(i + 1)], color, {}, i ? colors[i - 1] : color));
  b.loft([ring(layers), turns.map((): Point => [spread, height + 0.02, 0])], colors[layers - 1]);
}

const danxia = ['#cc936c', '#e2a376', '#d68573', '#eeb383', '#e7a796', '#de8e77', '#ecd3a3'];
const karst = ['#649d83', '#78a99a', '#85b79a', '#94c4a2', '#91b898', '#a6c49d'];

export default {
  'danxia-ridge': {
    draw: (b) => {
      for (const [x, z, r, h, t] of [[-5, 0, 6.4, 8, 1], [1, -1, 7.2, 11.5, 2.4], [7, 2.3, 5.7, 6.2, -1.2]]) {
        b.group({ at: [x, 0, z], rot: [0, t * 0.16, 0] }, () => strata(b, r, h, danxia, t * 1.14, t));
      }
    },
    solid: [{ x: -5, r: 5.2 }, { x: 1, z: -1, r: 6.1 }, { x: 7, z: 2.3, r: 4.5 }],
  },
  'southern-karst': {
    draw: (b) => {
      for (const [x, z, r, h, t] of [[-3.9, 0, 4.5, 8.1, -2], [1.5, -1.2, 5.1, 13.9, 1.8], [4.7, 1.1, 3.6, 10.3, 1.4]]) {
        b.group({ at: [x, 0, z] }, () => {
          strata(b, r, h, karst, t, t);
          for (const [dx, dy, dz, s] of [[-0.8, 0.93, 0.32, 0.95], [0.65, 0.98, -0.3, 0.65], [0.72, 0.84, 0.38, 0.8]]) {
            b.blob(s, '#8ac994', { at: [t + dx, dy * h, dz], scale: [1, 0.7, 1] }, { foot: '#578c77', detail: 0, seed: x + dy });
          }
        });
      }
    },
    solid: [{ x: -3.9, r: 3.8 }, { x: 1.5, z: -1.2, r: 4.6 }, { x: 4.7, z: 1.1, r: 3.1 }],
  },
} satisfies Record<string, Model>;
