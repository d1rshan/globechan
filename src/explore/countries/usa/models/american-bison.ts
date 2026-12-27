import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const DARK = '#53383a';
const BEARD = '#67413a';
const HOOF = '#4d393f';

function head(b: Builder, calf: boolean): void {
  const coat = calf ? '#eaa062' : '#79503f';
  const shade = calf ? '#b06a42' : DARK;
  b.blob(0.83, coat, { scale: [1.07, 1.08, 0.97] }, { foot: shade, lump: 0.035, detail: 3 });
  if (!calf) {
    // The beard hangs below the chin, separate from the wool of the neck.
    for (const i of [-1, 0, 1]) {
      b.tube([[i * 0.24, -0.34, 0.2], [i * 0.21, -0.83, 0.48], [i * 0.15, -1.23 + Math.abs(i) * 0.16, 0.33]], [0.29, 0.21, 0.047], BEARD, {}, 8, 2, DARK);
    }
  }
  for (const s of [-1, 1]) {
    b.blob(0.23, coat, { at: [s * 0.985, 0.174, 0.025], scale: [1.59, 0.82, 0.85], rot: [0, 0, s * 0.27] }, { foot: shade, lump: 0.03 });
    b.ball(0.14, calf ? '#f5b17d' : '#b97755', { at: [s * 1.085, 0.184, 0.16], scale: [1.31, 0.73, 0.6], rot: [0, 0, s * 0.27] }, 7);
    if (!calf) {
      b.tube([[s * 0.5, 0.36, 0.12], [s * 0.9, 0.48, 0.16], [s * 1.13, 0.72, 0.13], [s * 0.97, 1.06, 0.01]], [0.215, 0.152, 0.114, 0.023], C.sand, {}, 9, 3, '#957667');
      for (let i = 0; i < 3; i++) {
        b.blob(0.27, BEARD, { at: [s * (0.65 + 0.053 * i), -0.22 + i * 0.13, 0.19 - i * 0.28], scale: [0.84, 1.67, 1] }, { foot: DARK, seed: i });
      }
    }
    b.ball(0.137, C.ink, { at: [s * 0.478, 0.058, 0.619], scale: [1, 1.12, 1] }, 10);
    b.ball(0.049, C.white, { at: [s * 0.49 - 0.017, 0.113, 0.741] }, 6);
    b.ball(0.023, C.marble, { at: [s * 0.505 + 0.03, 0.035, 0.744] }, 5);
  }
  // A curly forelock and broad, bare nose.
  for (let i = -2; i <= 2; i++) {
    b.blob(0.29, calf ? '#ffb765' : '#8b5a42', { at: [i * 0.283, 0.668 - i * i * 0.049, 0.397 - Math.abs(i) * 0.055], scale: [1.09, i % 2 ? 1.19 : 1.07, 1.12] }, { foot: shade, seed: i });
  }
  b.blob(0.46, calf ? '#ffc27d' : '#9c6b53', { at: [0, -0.306, 0.631], scale: [1.22, 1, 1] }, { foot: shade, lump: 0.03, detail: 2 });
  b.ball(0.362, calf ? '#9f6853' : '#58434a', { at: [0, -0.351, 0.995], scale: [1.19, 0.69, 0.66] }, 12);
  for (const s of [-1, 1]) b.ball(0.078, '#382f38', { at: [s * 0.194, -0.299, 1.202], scale: [0.81, 1.2, 0.64], rot: [0, 0, s * 0.51] }, 7);
}

function bison(b: Builder, calf: boolean): void {
  const coat = calf ? '#f5a65b' : '#a56a48';
  const foot = calf ? '#c8774d' : '#69413b';
  const wool = calf ? '#f8af67' : '#87513c';
  // Smooth, short coat on the rump. Much deeper wool over the shoulders.
  b.blob(1, coat, { at: [0.43, 1.88, 0], scale: [1.75, 1.02, 0.81] }, { foot, lump: 0.017, detail: 3 });
  b.blob(1, wool, { at: [-0.67, 1.98, 0], scale: [1.17, 1.29, 0.99] }, { foot, detail: 3, lump: 0.043 });
  if (!calf) {
    b.blob(0.94, '#a76a48', { at: [-0.29, 2.55, 0], scale: [1.58, 0.87, 0.94], rot: [0, 0, -0.32] }, { foot: BEARD, detail: 2, lump: 0.042 });
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        b.blob(0.32, '#8f583f', { at: [-1.24 + i * 0.33, 1.69 - 0.14 * Math.sin(i), s * (0.58 + 0.12 * Math.sin(i))], scale: [1.07, 1.87, 1], rot: [0, 0, 0.21] }, { foot: BEARD, seed: i });
      }
    }
  }
  for (const s of [-1, 1]) {
    for (const fore of [true, false]) {
      const x = fore ? -0.86 + 0.24 * s : 1.29 - 0.23 * s;
      const z = s * (fore ? 0.48 : 0.41);
      b.blob(fore ? 0.41 : 0.47, fore ? wool : coat, { at: [x, 1.32, z], scale: [1, 1.73, 0.88] }, { foot, lump: 0.028 });
      b.tube([[x, 1.21, z], [x + (fore ? 0 : 0.21), 0.64, z], [x, 0.18, z]], [0.243, 0.193, 0.145], foot, {}, 8, 2, calf ? '#efaf78' : DARK);
      b.lathe([[0.21, 0], [0.244, 0.047], [0.202, 0.207], [0.139, 0.244], [0, 0.248]], HOOF, { at: [x - 0.055, 0, z], scale: [1.27, 1, 0.85] }, 8);
    }
  }
  b.tube([[1.63, 2.19, 0], [2.04, 1.97, -0.07], [2.12, 1.36, -0.16], [2.19, 1.06, -0.34]], [0.123, 0.089, 0.064, 0.054], coat, {}, 6, 2, foot);
  b.blob(0.156, foot, { at: [2.18, 0.95, -0.372], scale: [0.96, 1.72, 0.94], rot: [0.31, 0, 0] }, { foot: HOOF });
  b.group({ at: [-1.71, calf ? 2.17 : 1.89, 0.33], rot: [calf ? -0.28 : 0.095, calf ? -0.42 : -0.57, calf ? -0.16 : 0.035], scale: calf ? 1.12 : 1 }, () => head(b, calf));
}

export default {
  draw: (b) => {
    b.group({ at: [-0.05, 0, -0.59], rot: [0, -0.012, 0] }, () => bison(b, false));
    b.group({ at: [1.54, 0, 1.12], rot: [0, -0.15, 0], scale: 0.484 }, () => bison(b, true));
  },
  solid: [{ x: -0.12, z: -0.55, w: 4.7, d: 1.91 }, { x: -1.83, z: 0.04, r: 1.09 }, { x: 1.45, z: 1.21, w: 2.61, d: 1.17 }],
} satisfies Model;
