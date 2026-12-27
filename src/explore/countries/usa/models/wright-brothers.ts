import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { statue } from '../../../kit/parts/statue';

const muslin = '#fff2d1';
const spruce = '#af6332';
const wire = '#5b5b70';
type Point = readonly [number, number, number];

// Both faces of the cloth follow the camber. The ribs catch the light from below, too.
function wing(b: Builder, y: number) {
  const profile = [[-0.61, 0], [-0.55, 0.078], [-0.13, 0.166], [0.37, 0.166], [0.58, 0.103], [0.6, 0.02], [0.51, -0.05], [0.03, 0.016], [-0.61, 0]];
  const sections = [-1, -0.99, -0.96, -0.9, -0.5, 0, 0.5, 0.9, 0.96, 0.99, 1].map((x) => {
    const k = Math.sqrt(1 - Math.min(1, Math.max(0, (Math.abs(x) - 0.9) / 0.1)) ** 2);
    return profile.map(([z, h]): Point => [3.45 * x, y + h * k, z * k]);
  });
  b.loft(sections, muslin, {}, '#e7b976');
  for (let i = -7; i <= 7; i++) {
    const x = i * 0.425;
    b.tube([[x, y + 0.04, -0.55], [x, y + 0.17, 0.05], [x, y + 0.11, 0.54]], [0.018, 0.022, 0.018], '#edce92', {}, 4, 1);
    b.tube([[x, y + 0.01, -0.56], [x, y - 0.037, 0.53]], [0.016, 0.02], '#c99057', {}, 4, 1);
  }
}

function flyer(b: Builder) {
  const rod = (a: Point, c: Point, r = 0.035, color = spruce) => b.tube([a, c], [r, r], color, {}, 5, 1);
  wing(b, 0);
  wing(b, 1.06);
  for (const y of [0.08, 0.71]) b.ball(1, muslin, { at: [0, y, 2.31], scale: [1.3, 0.105, 0.425] }, 10);
  for (const s of [-1, 1]) {
    for (const x of [0.38, 1.28, 2.18, 3.08]) {
      for (const z of [-0.42, 0.43]) rod([s * x, 0.04, z], [s * x, 1.11, z], 0.043);
      if (x < 3) rod([s * x, 0.04, 0.43], [s * (x + 0.9), 1.12, 0.43], 0.018, wire);
    }
    // The two skids curve up to meet the paired elevators out in front.
    const x = s * 0.38;
    b.tube([[x, -0.29, -0.84], [x, -0.31, 0.92], [x, -0.27, 1.82], [x, 0.08, 2.31]], [0.043, 0.055, 0.051, 0.044], spruce, {}, 6);
    for (const z of [-0.42, 0.43]) rod([x, -0.31, z], [x, 0.04, z]);
    rod([x, 1.11, 0.43], [x, 0.08, 2.31]);
    rod([x, 0.08, 2.31], [x, 0.71, 2.31], 0.047);
    rod([x, 0.71, 2.31], [x, -0.295, 1.56], 0.02, wire);
    // Two rudders carried on outriggers aft.
    for (const y of [0.04, 1.12]) rod([x, y, -0.42], [s * 0.22, 0.57, -1.88]);
    b.box(0.099, 1.18, 0.61, muslin, { at: [s * 0.22, -0.02, -1.85] }, 0.04);
    // Chain drive from the offset engine to the twin wooden pushers.
    const shaft = s * 1.28;
    rod([shaft, 0.54, -0.86], [shaft, 0.54, 0.43], 0.054, wire);
    rod([shaft, 0.54, -0.45], [-0.2, 0.23, -0.32], 0.025, C.ink);
    b.group({ at: [shaft, 0.54, -0.84], rot: [0, 0, s * 0.69] }, () => {
      for (const d of [-1, 1]) b.ball(1, '#98512e', { at: [0, d * 0.38, 0], scale: [0.122, 0.406, 0.069], rot: [0, d * 0.34, 0] }, 7);
      b.ball(0.116, C.gold, {}, 7);
    });
  }
  b.box(0.59, 0.265, 0.58, C.ink, { at: [-0.28, 0.072, -0.04] }, 0);
  for (let i = 0; i < 4; i++) b.cyl(0.062, 0.062, 0.196, C.bronze, { at: [-0.5 + i * 0.145, 0.23, 0.07] }, 7);
}

export default {
  draw(b) {
    // Bank the Flyer above the portraits so even the straight approach shows its depth.
    b.group({ at: [0, 0, -0.55] }, () => {
      b.cyl(0.61, 0.76, 0.21, C.stone, {}, 14);
      b.lathe([[0.5, 0.2], [0.29, 0.43], [0.135, 3.11], [0.27, 3.4], [0.27, 3.5], [0, 3.5]], C.bronze, {}, 12);
      b.group({ at: [0, 3.72, 0], rot: [-0.135, -0.945, -0.05] }, () => {
        b.box(0.84, 0.14, 0.38, C.bronze, { at: [0, -0.39, 0] }, 0);
        flyer(b);
      });
    });
    for (const s of [-1, 1]) {
      const orville = s < 0;
      const brother = statue({
        skin: orville ? '#f2bd97' : '#f6c7a3',
        hair: { style: orville ? 'short' : 'bald', color: orville ? '#513d37' : '#665148' },
        moustache: orville,
        dress: { kind: 'suit', color: orville ? '#847b77' : '#495671', under: C.marble, tie: orville ? '#8d4947' : C.ink },
        hands: orville
          ? { left: [0.57, 0.72, 0.18], right: [-0.52, 1.1, 0.49] }
          : { left: [0.53, 0.79, 0.23], right: [-0.36, 0.91, 0.48] },
      });
      b.group({ at: [s * 1.13, 0, 0.59], scale: 0.73, rot: [0, -s * 0.15, 0] }, () => brother.draw(b));
    }
  },
  solid: [{ w: 4.48, d: 2.15, z: 0.59 }, { r: 0.77, z: -0.55 }],
} satisfies Model;
