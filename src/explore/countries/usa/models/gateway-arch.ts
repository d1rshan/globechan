import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const half = 5.12;
const height = 10.68;
const bend = Math.acosh((54 / 17) ** 2);
type Point = readonly [number, number, number];

// The weight per foot (and so the area of each triangle) varies with the cosh.
function section(t: number) {
  const rise = Math.cosh(bend * t);
  const y = height * (1 - (rise - 1) / (Math.cosh(bend) - 1));
  const angle = Math.atan(height * bend * Math.sinh(bend * t) / (half * (Math.cosh(bend) - 1)));
  const w = 0.47 * Math.sqrt(rise);
  return (out: number, side: number): Point => [half * t + out * w * Math.sin(angle), y + out * w * Math.cos(angle), side * w];
}

function steel(b: Builder) {
  // Three long brushed faces with rounded arrises and a dark reflection of the lawn.
  const rim = [
    [0.29, -0.44, '#d6e1f1'], [0.29, 0.44, C.snow], [0.275, 0.478, C.white],
    [0.24, 0.477, '#dde5f4'], [0.14, 0.418, '#c1cfe2'], [-0.43, 0.089, '#a3b6cf'],
    [-0.532, 0.03, '#93a6c0'], [-0.552, 0, '#93a6c0'], [-0.532, -0.03, '#a3b6cf'],
    [-0.43, -0.089, '#c1cfe2'], [0.14, -0.418, '#dde5f4'], [0.24, -0.477, C.white],
    [0.275, -0.478, C.snow], [0.29, -0.44, C.snow],
  ] as const;
  const ribs = Array.from({ length: 73 }, (_, i) => section((i - 36) / 35.85));
  for (let i = 1; i < rim.length; i++) {
    const [u, v, color] = rim[i - 1];
    const [a, c] = rim[i];
    b.loft(ribs.map((p) => [p(u, v), p(a, c)]), color, {}, '#a4b7ce');
  }
  // The joins of the steel plates are easiest to see near the paving.
  for (const s of [-1, 1]) {
    for (let i = 1; i <= 9; i++) {
      const t = s * (1 - i / 36);
      const seam = (p: ReturnType<typeof section>) => [
        p(0.298, -0.435), p(0.298, 0.435), p(0.25, 0.491), p(-0.51, 0.053),
        p(-0.562, 0), p(-0.51, -0.053), p(0.25, -0.491), p(0.298, -0.435),
      ];
      const width = 0.00062 - i * 0.00005;
      b.loft([seam(section(t - width)), seam(section(t + width))], '#acbbd0');
    }
  }
  // The observation room's two rows of sixteen windows follow the crown.
  for (let i = -8; i < 8; i++) {
    const t = (i + 0.5) * 0.029;
    for (const s of [-1, 1]) {
      const [x, y, z] = section(t)(-0.13, s * 0.268);
      b.box(0.09, 0.058, 0.035, C.ink, { at: [x, y - 0.02, z], rot: [s * 0.52, 0, -t * 2] }, 0);
    }
  }
}

function plaza(b: Builder) {
  b.cyl(1.79, 1.88, 0.11, C.stone, {}, 24);
  b.cyl(1.56, 1.62, 0.04, C.road, { at: [0, 0.09, 0] }, 24);
  for (const s of [-1, 1]) {
    const wall = (z: number) => [[-0.38, 0.12, s * z], [-1.02, 0.12, s * z], [-1.52, 0.12, s * (z + 0.24)]] as const;
    b.tube(wall(0.7), [0.13, 0.102, 0.07], C.terracotta, {}, 7);
    b.tube(wall(0.85), [0.11, 0.082, 0.045], C.stone, {}, 6);
    b.blob(0.42, C.leaf, { at: [0.8, 0.32, s * 1.12], scale: [1.42, 0.94, 0.84] }, { foot: C.leafDeep });
    b.blob(0.32, C.leafLight, { at: [0.32, 0.3, s * 1.32] }, { foot: C.leaf });
    for (let i = 0; i < 5; i++) b.ball(0.085, i % 2 ? C.coral : C.butter, { at: [0.25 + i * 0.21, 0.46 + Math.sin(i * 0.8) * 0.085, s * (1.46 - i * 0.035)] }, 6);
  }
}

export default {
  draw(b) {
    steel(b);
    b.group({ at: [half, 0, 0] }, () => plaza(b));
    b.group({ at: [-half, 0, 0], rot: [0, Math.PI, 0] }, () => plaza(b));
  },
  solid: [-1, 1].map((s) => ({ x: s * half, r: 0.88 })),
} satisfies Model;
