/** What stands about in a village: small, cheap, and made to be put in groups. */
import type { Model } from '../builder';
import { pot, tiledRoof } from '../parts/building';
import { fair, hull, widthAt } from '../parts/hull';

const WOOD = '#c39a76';
const WOOD_DEEP = '#a57f60';

export default {
  // A cart of fruit under a scalloped awning.
  market: {
    draw: (b) => {
      b.box(3, 0.7, 1.4, WOOD, { at: [0, 0.35, 0] }, 0.08).box(3.2, 0.12, 1.6, '#f3e2c4', { at: [0, 1.02, 0] }, 0);
      for (const y of [0.52, 0.78]) b.box(3.04, 0.05, 1.44, WOOD_DEEP, { at: [0, y, 0] }, 0);
      for (const x of [-1.05, 1.05]) b.cyl(0.36, 0.36, 0.14, WOOD_DEEP, { at: [x, 0.36, 0.72], rot: [Math.PI / 2, 0, 0] }, 12).cyl(0.13, 0.13, 0.18, '#ffd66e', { at: [x, 0.36, 0.73], rot: [Math.PI / 2, 0, 0] }, 6);
      for (const x of [-1.45, 1.45]) for (const z of [-0.65, 0.65]) b.cyl(0.05, 0.06, z > 0 ? 1.35 : 1.7, WOOD_DEEP, { at: [x, 1.05, z] }, 5);
      for (let i = 0; i < 6; i++) {
        const c = i % 2 ? '#ffffff' : '#ff9f6b';
        b.box(0.58, 0.08, 2.1, c, { at: [-1.45 + i * 0.58, 2.58, 0.12], rot: [0.17, 0, 0] }, 0);
        b.cyl(0.29, 0.29, 0.07, c, { at: [-1.45 + i * 0.58, 2.4, 1.13], rot: [Math.PI / 2, 0, 0] }, 10);
      }
      // Heaped in baskets, brightest at the front.
      [['#ffb04f', '#ee9150'], ['#f0907f', '#d9705f'], ['#b9e08a', '#7fbf7c'], ['#ffdf7e', '#eebc55']].forEach(([top, foot], k) =>
        b.group({ at: [(k - 1.5) * 0.74, 1.14, 0.12] }, () => {
          b.cyl(0.35, 0.27, 0.2, WOOD, {}, 8);
          for (const [x, y, z] of [[0.16, 0.24, 0.12], [-0.16, 0.24, 0.12], [0, 0.24, -0.16], [0, 0.4, 0.03]]) b.blob(0.17, top, { at: [x, y, z] }, { foot, detail: 0, lump: 0 });
        })
      );
      b.group({ at: [-1.9, 0, 0.75] }, () => b.lathe([[0.32, 0], [0.44, 0.45], [0.36, 0.72], [0.4, 0.8], [0, 0.72]], '#f3e2c4', {}, 9).blob(0.34, '#ffd98a', { at: [0, 0.72, 0], scale: [1, 0.5, 1] }, { foot: '#e8b45e' }));
    },
    solid: { w: 3.7, d: 1.8 },
  } satisfies Model,

  well: {
    draw: (b) => {
      b.lathe([[1.02, 0], [0.98, 0.75], [1.08, 0.8], [1.06, 0.95], [0.76, 0.95], [0.74, 0.5], [0, 0.5]], '#d3d5e5', {}, 14);
      b.cyl(0.74, 0.74, 0.04, '#8fc7e8', { at: [0, 0.52, 0] }, 14);
      // A few stones showing in the wall.
      for (const [a, y] of [[0.3, 0.2], [0.8, 0.5], [1.6, 0.25], [2.4, 0.5], [3.3, 0.2], [4.2, 0.45], [5.2, 0.22], [5.8, 0.52]]) b.box(0.42, 0.2, 0.1, '#b9bbd2', { at: [Math.sin(a) * 0.96, y, Math.cos(a) * 0.96], rot: [0, a, 0] }, 0);
      for (const x of [-0.92, 0.92]) b.box(0.14, 1.75, 0.14, WOOD_DEEP, { at: [x, 0.6, 0] }, 0);
      b.cyl(0.09, 0.09, 1.9, WOOD, { at: [-0.95, 1.75, 0], rot: [0, 0, -Math.PI / 2] }, 7).cyl(0.02, 0.02, 0.6, '#fff3d9', { at: [0.1, 1.15, 0] }, 4);
      b.lathe([[0.15, 0], [0.2, 0.3], [0.16, 0.28], [0, 0.22]], '#e0a26f', { at: [0.1, 0.88, 0] }, 8);
      b.group({ at: [0, 2.2, 0] }, () => tiledRoof(b, 2.5, 1.9, 0.75, ['#ee9f80', '#dd8568'], 2));
    },
    solid: { r: 1.1 },
  } satisfies Model,

  // Three shaggy layers round a pole, tied near the top.
  haystack: {
    draw: (b) => {
      ([[0, 1.3, 1.06, 0.98, '#f3d083'], [0.72, 1.16, 0.78, 0.95, '#f8dc94'], [1.42, 0.82, 0.2, 0.92, '#fce6a8']] as const).forEach(([y, wide, top, h, color], k) => {
        b.lathe([[wide * 0.9, y ? -0.12 : 0], [wide, 0.02], [wide * 0.98, 0.2], [top, h], [top * 0.8, h + 0.06]], color, { at: [0, y, 0] }, 14, '#e2b866');
        // Ends of straw along each rim.
        const n = 13 - k * 3;
        for (let i = 0; i < n; i++) b.leaf(0.36 + (i % 3) * 0.08, 0.13, i % 2 ? '#fbe5a6' : '#eec876', { at: [Math.sin((i / n) * 6.283) * wide * 0.93, y + 0.28, Math.cos((i / n) * 6.283) * wide * 0.97] }, { turn: (i / n) * 6.283, lift: -0.72, steps: 1, wide: 0.3, droop: 0.1 });
      });
      b.lathe([[0.2, 2.3], [0.13, 2.45], [0.26, 2.72], [0, 2.78]], '#f3d083', {}, 9).cyl(0.17, 0.17, 0.09, '#e8705a', { at: [0, 2.4, 0] }, 9);
      b.cyl(0.05, 0.05, 0.4, WOOD_DEEP, { at: [0, 2.6, 0] }, 5);
      b.blob(0.5, '#f8dc94', { at: [1.3, 0.16, 0.75], scale: [1.2, 0.7, 1] }, { foot: '#e2b866', lump: 0.12 });
    },
    solid: { r: 1.35 },
  } satisfies Model,

  signpost: {
    draw: (b) => {
      b.tube([[0, -0.05, 0], [0.03, 1.2, 0], [0, 2.6, 0]], [0.13, 0.1, 0.09], WOOD_DEEP, {}, 6, 1);
      ([[2, 0.35, '#ff9f6b'], [1.56, -0.5, '#7fcdbf'], [1.12, 2.4, '#ffd66e']] as const).forEach(([y, turn, c]) =>
        b.group({ at: [0, y, 0], rot: [0, turn, 0] }, () => {
          b.group({ rot: [Math.PI / 2, 0, 0] }, () => b.prism([[-0.3, 0], [0.85, 0], [1.12, -0.17], [0.85, -0.34], [-0.3, -0.34]], 0.09, c, { at: [0, 0.07, 0] }));
          b.box(0.6, 0.05, 0.02, '#ffffff', { at: [0.3, 0.15, 0.17] }, 0);
        })
      );
      // Somebody small, resting.
      b.group({ at: [0, 2.72, 0], rot: [0, 0.4, 0] }, () => {
        b.blob(0.17, '#8fb8f0', { scale: [0.9, 0.95, 1.15] }, { foot: '#ffffff', lump: 0 }).cone(0.04, 0.12, '#ffb04f', { at: [0, 0.03, 0.17], rot: [Math.PI / 2, 0, 0] }, 4);
        for (const s of [-1, 1]) b.ball(0.025, '#34405a', { at: [s * 0.08, 0.06, 0.15] }, 4);
        b.leaf(0.24, 0.12, '#6f96dd', { at: [0, 0, -0.14] }, { turn: Math.PI, lift: 0.4, steps: 1 });
      });
      b.blob(0.3, '#b5dfa0', { at: [0.1, 0, 0.12], scale: [1.2, 0.5, 1] }, { foot: '#69b488' });
    },
    solid: { r: 0.3 },
  } satisfies Model,

  // Crooked rails, 3 units long.
  fence: {
    draw: (b) => {
      for (const [x, tilt] of [[-1.3, 0.05], [0, -0.06], [1.3, 0.04]]) b.tube([[x, -0.05, 0], [x + tilt, 0.9, 0], [x + tilt, 1, 0]], [0.12, 0.1, 0.02], WOOD_DEEP, {}, 6, 1);
      for (const [y, k] of [[0.3, 0.03], [0.65, -0.03]]) b.tube([[-1.55, y - k, 0.08], [0, y, 0.1], [1.55, y + k, 0.08]], [0.065, 0.075, 0.06], WOOD, {}, 5, 1);
    },
    solid: { w: 3.1, d: 0.3 },
  } satisfies Model,

  pots: {
    draw: (b) => {
      b.group({}, () => pot(b, 0.42, '#ffa24a'));
      b.group({ at: [0.78, 0, 0.3] }, () => pot(b, 0.3, 'leaves'));
      b.group({ at: [0.2, 0, 0.72] }, () => pot(b, 0.24));
      // One lying down.
      b.group({ at: [-0.5, 0.2, 0.62], rot: [0, 0.6, Math.PI / 2 - 0.1] }, () => pot(b, 0.24));
    },
    solid: { r: 0.55, x: 0.2, z: 0.2 },
  } satisfies Model,

  bench: {
    draw: (b) => {
      for (const [y, z] of [[0.48, -0.16], [0.48, 0.12]]) b.box(1.9, 0.08, 0.24, WOOD, { at: [0, y, z] }, 0);
      for (const y of [0.76, 1.02]) b.box(1.9, 0.2, 0.07, WOOD, { at: [0, y, -0.32 - (y - 0.7) * 0.2], rot: [-0.2, 0, 0] }, 0);
      for (const x of [-0.78, 0.78]) b.tube([[x, 0, 0.24], [x, 0.44, 0.2], [x, 0.44, -0.2], [x, 0, -0.34]], [0.06, 0.05, 0.06], '#5b678a', {}, 5, 2).tube([[x, 0.44, -0.24], [x, 1.2, -0.44]], [0.05, 0.04], '#5b678a', {}, 5, 1);
    },
    solid: { w: 1.9, d: 0.8 },
  } satisfies Model,

  // Flags on a string over a road along z: walk under them. High enough for the camera behind you too.
  bunting: {
    draw: (b) => {
      for (const s of [-1, 1]) {
        b.tube([[s * 3.1, -0.05, 0], [s * 3.15, 2.6, 0], [s * 3.1, 5.6, 0]], [0.14, 0.11, 0.08], WOOD, {}, 6, 1).ball(0.15, '#ffd66e', { at: [s * 3.1, 5.66, 0] }, 7);
        b.lathe([[0.34, 0], [0.3, 0.18], [0.12, 0.26]], '#d6d8e6', { at: [s * 3.1, 0, 0] }, 8);
      }
      const line = (x: number) => 4.8 + (x / 3.1) ** 2 * 0.72;
      b.tube([-3.1, -1.55, 0, 1.55, 3.1].map((x) => [x, line(x), 0] as const), [0.025, 0.025], '#ffffff', {}, 3, 2);
      const colors = ['#ff9f6b', '#ffffff', '#7fcdbf', '#ffd66e', '#a9b6ff'];
      for (let i = 0; i < 11; i++) {
        const x = (i - 5) * 0.55;
        b.leaf(0.62, 0.46, colors[i % 5], { at: [x, line(x) + 0.04, 0.01], rot: [Math.PI / 2 + (i % 3) * 0.12 - 0.1, 0, 0] }, { steps: 1, wide: 0.02, droop: 0 });
      }
    },
    solid: [{ x: -3.1, r: 0.3 }, { x: 3.1, r: 0.3 }],
  } satisfies Model,

  // A low bridge for a road along z, 4 wide and `d` long. The ground is flat, so its planks are too.
  bridge: {
    draw: (b) => {
      const n = 13;
      for (let i = 0; i < n; i++) b.box(3.9 + (i % 3) * 0.12, 0.07, 0.5, i % 2 ? '#d9b48d' : '#cfa67e', { at: [0, 0, (i - (n - 1) / 2) * 0.54], rot: [0, (i % 2 ? 1 : -1) * 0.012, 0] }, 0);
      for (const s of [-1, 1]) {
        for (const z of [-3.4, -1.15, 1.15, 3.4]) {
          const y = 1.15 + (1 - Math.abs(z) / 3.4) * 0.25;
          b.box(0.26, y, 0.26, '#b98d6c', { at: [s * 2.12, 0, z] }, 0).ball(0.18, '#ffe3a3', { at: [s * 2.12, y + 0.08, z] }, 6);
        }
        for (const y of [0.45, 0.92]) b.tube([[s * 2.12, y, -3.5], [s * 2.12, y + 0.28, 0], [s * 2.12, y, 3.5]], [0.08, 0.1, 0.08], WOOD, {}, 5, 2);
      }
    },
    solid: [{ x: -2.12, w: 0.4, d: 7 }, { x: 2.12, w: 0.4, d: 7 }],
  } satisfies Model,

  // Afloat on a river (which is level with the land): a painted rowing boat, high at both ends.
  boat: {
    draw: (b) => {
      const ribs = fair([{ z: -2.3, w: 0.05, top: 1.02, keel: 0.5 }, { z: -1.5, w: 0.62, top: 0.66, keel: -0.08 }, { z: 0, w: 0.86, top: 0.5, keel: -0.12 }, { z: 1.4, w: 0.66, top: 0.66, keel: -0.08 }, { z: 2.5, w: 0.05, top: 1.2, keel: 0.55 }]);
      hull(b, ribs, '#6cc7b8', '#3f9d92');
      // The floor, a white rail, and a stripe of marigold orange under it.
      const inside = ribs.filter((r) => Math.abs(r.z) < 1.8);
      b.prism([...inside.map((r) => [widthAt(r, 0.22) - 0.02, r.z] as const), ...[...inside].reverse().map((r) => [-widthAt(r, 0.22) + 0.02, r.z] as const)], 0.05, '#c79a74', { at: [0, 0.2, 0] });
      for (const s of [-1, 1]) {
        b.tube(ribs.map((r) => [s * r.w, r.top, r.z] as const), [0.07, 0.07], '#ffffff', {}, 5, 1);
        b.tube(ribs.map((r) => [s * (r.w * 0.99 + 0.01), r.top - 0.17, r.z] as const), [0.045, 0.045], '#ffa24a', {}, 4, 1);
      }
      for (const [z, w] of [[-0.75, 1.5], [0.55, 1.5]]) b.box(w, 0.09, 0.4, '#e0b78e', { at: [0, 0.4, z] }, 0);
      for (const z of [-2.3, 2.5]) b.ball(0.12, '#ffd66e', { at: [0, z > 0 ? 1.24 : 1.06, z] }, 7);
      b.tube([[0.1, 0.72, -0.3], [0.86, 0.66, 0.15], [1.65, 0.12, 0.95]], [0.05, 0.05], WOOD_DEEP, {}, 5, 1).box(0.34, 0.06, 0.7, WOOD, { at: [1.75, 0.04, 1.1], rot: [0.2, 0.72, 0] }, 0);
      // A basket of flowers for the river.
      b.lathe([[0.22, 0], [0.32, 0.26], [0.36, 0.3], [0.26, 0.26]], '#f3e2c4', { at: [-0.05, 0.25, 1.15] }, 10);
      for (const [x, y, z, c] of [[-0.18, 0.56, 1.08, '#ffb04f'], [0.1, 0.56, 1.04, '#ff9f6b'], [-0.04, 0.57, 1.3, '#ffd66e'], [-0.04, 0.68, 1.14, '#ffb04f']] as const) b.ball(0.15, c, { at: [x, y, z], scale: [1, 0.75, 1] }, 7);
    },
    solid: { w: 1.7, d: 4.4 },
  } satisfies Model,

  // Tied to a peg, high in the wind.
  kite: {
    draw: (b) => {
      b.cone(0.1, 0.4, WOOD_DEEP, {}, 5);
      b.tube([[0, 0.3, 0], [0.7, 3, 0.4], [2.4, 7.6, 1]], [0.02, 0.018], '#ffffff', {}, 3, 4);
      b.group({ at: [2.4, 7.6, 1], rot: [0.35, 0.4, 0.25] }, () => {
        const corner = [[0, 1.05], [0.85, 0.15], [0, -1.05], [-0.85, 0.15]] as const;
        corner.forEach(([x, y], i) => {
          const [nx, ny] = corner[(i + 1) % 4];
          b.group({ rot: [Math.PI / 2, 0, 0] }, () => b.prism([[0, 0], [x, -y], [nx, -ny]], 0.04, ['#ff9f6b', '#ffd66e', '#7fcdbf', '#a9b6ff'][i]));
        });
        b.tube([[0, -1, 0], [0.3, -1.7, -0.1], [-0.2, -2.4, 0], [0.25, -3.1, -0.1]], [0.03, 0.025], '#ffffff', {}, 3, 2);
        for (const [x, y, c] of [[0.28, -1.65, '#ff9f6b'], [-0.16, -2.3, '#a9b6ff'], [0.2, -3, '#ffd66e']] as const) b.box(0.42, 0.13, 0.04, c, { at: [x, y, -0.05], rot: [0, 0, x] }, 0);
      });
      b.sway(0.018);
    },
  } satisfies Model,

  // Lotuses on a round pond, with reeds at one side.
  pond: {
    draw: (b) => {
      b.lathe([[3.1, 0], [2.9, 0.16], [2.6, 0.12], [2.5, 0.05]], '#f0e2bd', { scale: [1.15, 1, 0.9] }, 20);
      b.cyl(2.62, 2.62, 0.03, '#9fdce4', { at: [0, 0.045, 0], scale: [1.15, 1, 0.9] }, 20).cyl(1.9, 1.9, 0.02, '#86cde0', { at: [0.2, 0.07, -0.1], scale: [1.15, 1, 0.9] }, 16);
      ([[-1.3, 0.8, 0.5, 1], [-0.5, 1.4, 0.36, 0], [0.9, 0.9, 0.46, 1], [1.7, 0.1, 0.36, 0], [0.1, -0.2, 0.5, 1], [-1.6, -0.4, 0.38, 0], [0.9, -1.2, 0.4, 0]] as const).forEach(([x, z, r, bloom], i) => {
        // A pad with its notch, and maybe a flower.
        b.cyl(r, r, 0.05, i % 2 ? '#a3dba0' : '#8bcf98', { at: [x, 0.09, z] }, 10);
        if (!bloom) return;
        b.group({ at: [x, 0.16, z] }, () => {
          for (let k = 0; k < 7; k++) b.leaf(0.36, 0.32, '#ffe3ee', {}, { turn: k * 0.9, lift: 0.55, steps: 1, wide: 0.66, foot: '#f2a9c6' });
          for (let k = 0; k < 5; k++) b.leaf(0.32, 0.28, '#fff5f8', {}, { turn: k * 1.26 + 0.4, lift: 1.05, steps: 1, wide: 0.62, foot: '#f5bcd2' });
          b.ball(0.1, '#ffd66e', { at: [0, 0.1, 0] }, 6);
        });
      });
      for (const [x, z, h] of [[-2.2, -1.4, 1.5], [-1.9, -1.6, 1.8], [-2.5, -1.1, 1.3], [-1.6, -1.8, 1.4]]) b.tube([[x, 0, z], [x + 0.05, h * 0.6, z], [x + 0.14, h, z]], [0.04, 0.03, 0.02], '#74b98a', {}, 4, 1).tube([[x + 0.1, h * 0.8, z], [x + 0.16, h * 1.05, z]], [0.09, 0.08], '#a8795a', {}, 6, 1);
      for (const [x, z, t] of [[-2.3, -1.3, 0.4], [-1.8, -1.6, 2.6], [-2.1, -1.5, 4.2]]) b.leaf(1.2, 0.16, '#a3dba0', { at: [x, 0, z] }, { turn: t, lift: 1.3, droop: 0.9, foot: '#62b088' });
      for (const [x, z, r] of [[2.6, 1.4, 0.36], [3.1, 0.8, 0.26], [-3, 0.7, 0.3]]) b.blob(r, '#d6d8e6', { at: [x, 0.08, z], scale: [1.1, 0.75, 1] }, { foot: '#a3a5c0', lump: 0.1 });
    },
    solid: { w: 5.6, d: 4.4 },
  } satisfies Model,
};
