import type { Builder, Model } from '../../../kit/builder';
import { bowl, steam } from '../../../kit/parts/food';
import { stool } from '../../../kit/parts/stall';

const TABLE = '#c89c73';
const LEG = '#a47455';
const METAL = '#c3976d';
const RIM = '#f0c48d';
const RED = '#c36b50';
const CREAM = '#f0d49e';
const PORCELAIN = '#d9e1dd';

function pot(b: Builder): void {
  b.lathe([[0, 0], [0.65, 0], [0.81, 0.062], [0.86, 0.21], [0.99, 0.22], [1.12, 0.34], [1.28, 0.59], [1.34, 0.77], [1.4, 0.8], [1.4, 0.88], [1.32, 0.91], [1.27, 0.85], [1.22, 0.72], [1.1, 0.49], [0.9, 0.36], [0, 0.32]], METAL, {}, 42, '#946f62');
  b.torus(1.366, 0.055, RIM, { at: [0, 0.86, 0], rot: [-Math.PI / 2, 0, 0] });
  for (const s of [-1, 1]) {
    b.tube([[s * 1.24, 0.67, -0.23], [s * 1.53, 0.77, -0.28], [s * 1.71, 0.86, -0.17], [s * 1.73, 0.86, 0.16], [s * 1.53, 0.76, 0.28], [s * 1.25, 0.66, 0.23]], [0.061, 0.065, 0.07, 0.07, 0.065, 0.061], RIM, {}, 9, 3);
    for (const z of [-0.2, 0.2]) b.ball(0.07, RIM, { at: [s * 1.24, 0.68, z], scale: [0.55, 1, 1] }, 8);
  }
  // The curving divider makes two broths in one pot. The filling reaches the metal on both sides.
  const n = 22;
  const r = 1.284;
  const edge = (z: number) => 0.28 * Math.sin((z / r) * Math.PI);
  const divider = Array.from({ length: n + 1 }, (_, i) => {
    const z = r * ((i / n) * 2 - 1);
    return [edge(z), z] as const;
  });
  for (const s of [-1, 1]) {
    const arc = Array.from({ length: n - 1 }, (_, i) => {
      const a = ((i + 1) * Math.PI) / n;
      return [s * r * Math.sin(a), r * Math.cos(a)] as const;
    });
    b.prism([...divider, ...arc], 0.029, s > 0 ? RED : CREAM, { at: [0, 0.773, 0] });
  }
  const path = divider.filter((_, i) => i % 2 === 0);
  b.loft([path.map(([x, z]) => [x, 0.68, z] as const), path.map(([x, z]) => [x, 0.872, z] as const)], '#e0b584', {}, undefined, true);
  b.tube(path.map(([x, z]) => [x, 0.875, z] as const), [0.022], RIM, {}, 6, 1);
  // Tofu, fish balls, mushrooms, peppers and scallions break the two surfaces.
  for (const [x, z, turn] of [[-0.58, -0.49, 0.24], [-0.81, 0.16, 0.51], [-0.61, 0.38, -0.36], [-0.32, -0.77, 0.13], [0.47, 0.42, -0.42]] as const)
    b.box(0.208, 0.144, 0.19, '#f6e8bd', { at: [x, 0.767, z], rot: [0.14, turn, 0.12] }, 0.026);
  for (const [x, z] of [[-0.44, 0.65], [-0.38, 0.78], [-0.31, 0.57], [0.73, 0.34], [0.88, 0.38]] as const)
    b.ball(0.105, '#f5d8a7', { at: [x, 0.786, z], scale: [1, 0.88, 1] }, 10);
  for (const [x, z, turn] of [[0.58, -0.55, 0.1], [0.67, -0.24, -0.65], [0.94, 0.24, 0.2], [0.44, 0.81, 0.8], [0.29, -0.91, -0.8]] as const) {
    b.group({ at: [x, 0.815, z], rot: [0, turn, 0] }, () => {
      b.tube([[-0.13, 0, 0.04], [-0.038, 0.036, 0.015], [0.078, 0.029, 0], [0.15, 0.005, -0.08]], [0.047, 0.042, 0.031, 0.012], '#a8413c', {}, 7, 2);
      b.tube([[-0.13, 0.005, 0.04], [-0.18, 0.022, 0.061]], [0.022, 0.013], '#779261', {}, 5, 1);
    });
  }
  for (const [x, z] of [[-0.8, 0.52], [-0.53, -0.22], [0.72, 0.63], [0.9, -0.4]] as const) {
    b.ball(0.136, '#967561', { at: [x, 0.79, z], scale: [1, 0.77, 0.86] }, 10);
    for (const a of [0, Math.PI / 3, (2 * Math.PI) / 3])
      b.box(0.13, 0.011, 0.025, '#d4b294', { at: [x, 0.892, z], rot: [0, a, 0] }, 0);
  }
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996;
    const r = 0.94 * Math.sqrt((i + 1) / 26);
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    if (Math.abs(x - edge(z)) < 0.1) continue;
    b.box(0.08, 0.031, 0.033, i % 2 ? '#86a873' : '#a7bc7d', { at: [x, 0.801, z], rot: [0, a, 0.13] }, 0.011);
  }
  steam(b, 0.77, { at: [-0.48, 0.95, -0.34], rot: [0, 0.65, 0.13] });
  steam(b, 1.02, { at: [0.42, 0.98, -0.61], rot: [0, -0.22, -0.16] });
}

function meatPlate(b: Builder): void {
  b.lathe([[0, 0], [0.48, 0], [0.54, 0.065], [0.52, 0.111], [0.44, 0.09], [0, 0.07]], PORCELAIN, {}, 18);
  for (const r of [0.23, 0.39]) b.ring(7, r, (i) => {
    b.tube([[-0.09, 0.05, 0.07], [0, 0.09, 0], [0.105, 0.05, -0.065]], [0.06, 0.068, 0.067], i % 2 ? '#ca7a75' : '#d99184', { at: [0, 0.059, -0.023] }, 8, 2, '#b86d6c');
    b.torus(0.035, 0.009, '#f5c1aa', { at: [0.134, 0.123, -0.115], rot: [0, 1.05, 0] }, Math.PI * 1.55);
  });
}

export default {
  draw(b) {
    b.ring(4, 1.55, () => b.box(0.25, 0.85, 0.25, LEG, { rot: [-0.1, 0, 0] }, 0.049), Math.PI / 4);
    // A low table keeps the two broths visible from the traveller's height.
    b.group({ at: [0, 1.02, 0] }, () => {
      b.lathe([[0, -0.3], [2.05, -0.3], [2.18, -0.25], [2.24, -0.155], [2.21, -0.05], [2.13, 0], [0, 0]], TABLE, {}, 52, LEG);
      b.torus(2.205, 0.021, '#a97a5a', { at: [0, -0.13, 0], rot: [-Math.PI / 2, 0, 0] });
      b.torus(2.166, 0.027, '#e1b587', { at: [0, -0.067, 0], rot: [-Math.PI / 2, 0, 0] });
      b.group({ at: [0, 0, -0.21], rot: [0, -0.14, 0], scale: 0.93 }, () => pot(b));
      b.group({ at: [-1.48, 0, 0.82], scale: 0.84 }, () => meatPlate(b));
      bowl(b, 0.36, PORCELAIN, '#93ae71', { at: [1.49, 0, 0.82] });
      b.group({ at: [1.49, 0.185, 0.82] }, () =>
        b.ring(7, 0.085, (i) => b.leaf(0.31, 0.125, i % 2 ? '#a8c782' : '#7ca877', {}, { lift: 0.82, droop: 1.35, steps: 4 })));
      bowl(b, 0.2, '#c8d3cd', '#a56e51', { at: [0.66, 0, 1.66] });
      bowl(b, 0.2, '#c8d3cd', '#96604c', { at: [-0.61, 0, 1.68] });
      for (const s of [-1, 1]) for (const z of [-0.05, 0.04])
        b.tube([[s * 0.2, 0.025, 1.66 + z], [s * 1.05, 0.021, 1.57 + z]], [0.014, 0.024], '#8d6557', {}, 6, 1);
    });
    stool(b, '#cd8870', [-2.48, 0, -0.63]);
    stool(b, '#cd8870', [2.43, 0, -0.66]);
  },
  solid: [{ r: 2.2 }, { x: -2.48, z: -0.63, r: 0.27 }, { x: 2.43, z: -0.66, r: 0.27 }],
} satisfies Model;
