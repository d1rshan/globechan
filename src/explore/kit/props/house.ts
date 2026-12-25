import type { Model } from '../builder';
import { door, gable, pot, shutters, tiledRoof, washing } from '../parts/building';

const TILE = ['#ee9f80', '#dd8568'] as const;

export default {
  // A cottage: tiled roof, shutters, a porch.
  house: {
    draw: (b) => {
      b.box(3.9, 0.22, 3.4, '#e6dccb', {}, 0);
      b.box(3.4, 2.1, 2.8, '#fffaf0', { at: [0, 0.15, 0] }, 0.14);
      b.group({ at: [0, 2.2, 0] }, () => {
        gable(b, 2.8, 1.3, 3.2, '#fffaf0');
        tiledRoof(b, 4.1, 3.7, 1.5, TILE, 3);
      });
      b.group({ at: [0.72, 0.18, 1.4] }, () => door(b, 0.78, 1.45, '#3fa99c'));
      b.group({ at: [-0.78, 0.95, 1.4] }, () => shutters(b, 0.62, 0.72, '#5bbcae', '#ffa24a'));
      b.group({ at: [1.7, 1, 0], rot: [0, Math.PI / 2, 0] }, () => shutters(b, 0.6, 0.7, '#5bbcae'));
      b.group({ at: [-1.7, 1, 0], rot: [0, -Math.PI / 2, 0] }, () => shutters(b, 0.6, 0.7, '#5bbcae'));
      b.group({ at: [-0.6, 1, -1.4], rot: [0, Math.PI, 0] }, () => shutters(b, 0.6, 0.7, '#5bbcae'));
      b.box(0.5, 1.2, 0.5, '#f0e3cf', { at: [-1, 2.9, -0.7] }, 0).box(0.66, 0.16, 0.66, TILE[1], { at: [-1, 4.05, -0.7] }, 0);
      b.group({ at: [1.62, 0, 1.75] }, () => pot(b, 0.24, '#ffc861'));
    },
    solid: { w: 3.9, d: 3.4 },
  } satisfies Model,

  // Desert sandstone: flat roof with battlements, a carved balcony, washing on the roof; painted bands and a
  // carpet airing at the back, so it's a home from every side.
  'house-sand': {
    draw: (b) => {
      const [wall, trim, dark, shade] = ['#f8dfb4', '#fff3d9', '#e2b98a', '#8d7fb0'];
      b.box(3.5, 2.5, 3, wall, {}, 0.14).box(3.7, 0.2, 3.2, trim, { at: [0, 2.45, 0] }, 0);
      b.box(3.56, 0.34, 3.06, '#eeb48d', {}, 0).box(3.54, 0.09, 3.04, '#eeb48d', { at: [0, 2.14, 0] }, 0);
      b.box(1.9, 1.6, 2, wall, { at: [-0.7, 2.6, -0.35] }, 0.12).box(2.1, 0.18, 2.2, trim, { at: [-0.7, 4.15, -0.35] }, 0);
      for (const [x, z] of [[-1.6, -1.25], [-0.7, -1.25], [0.2, -1.25], [-1.6, 0.55], [-0.7, 0.55], [0.2, 0.55]]) b.lathe([[0.17, 0], [0.21, 0.12], [0.12, 0.27], [0, 0.36]], trim, { at: [x, 4.3, z] }, 7);
      /** A window in its frame, on a wall that faces `turn`. */
      const window = (x: number, y: number, z: number, turn: number, w = 0.55, h = 0.85) =>
        b.group({ at: [x, y, z], rot: [0, turn, 0] }, () => b.arch(w + 0.2, h + 0.14, trim, { at: [0, -0.07, -0.01] }, 0.06).arch(w, h, shade, {}, 0.08).box(w + 0.3, 0.1, 0.2, dark, { at: [0, -0.12, 0.07] }, 0));
      b.group({ at: [0.85, 0, 1.5] }, () => door(b, 0.8, 1.5, '#5b9fc9', trim));
      // The balcony, on brackets, under its own little dome.
      b.group({ at: [-0.75, 1.15, 1.5] }, () => {
        b.cone(0.62, 0.55, dark, { at: [0, 0.05, 0.1], rot: [Math.PI, 0, 0] }, 8);
        b.box(1.3, 0.42, 0.75, trim, { at: [0, 0, 0.25] }, 0);
        for (const x of [-0.55, 0.55]) b.cyl(0.05, 0.05, 0.8, trim, { at: [x, 0.4, 0.55] }, 5);
        b.arch(0.9, 0.85, shade, { at: [0, 0.36, 0] }, 0.05);
        b.box(1.4, 0.12, 0.85, dark, { at: [0, 1.16, 0.25] }, 0);
        b.lathe([[0.55, 0], [0.5, 0.22], [0.26, 0.44], [0, 0.55]], trim, { at: [0, 1.26, 0.2] }, 9).ball(0.07, '#e8c15a', { at: [0, 1.85, 0.2] }, 5);
      });
      for (const s of [-1, 1]) for (const z of [0.55, -0.7]) window(s * 1.75, 1.05, z, (s * Math.PI) / 2);
      window(-0.7, 3.05, 0.65, 0, 0.5, 0.72);
      window(-1.65, 3.05, -0.35, -Math.PI / 2, 0.5, 0.72);
      // The back: a side door, a window, roof beams poking out, and a carpet over the edge to air.
      window(0.95, 1.05, -1.5, Math.PI);
      window(-0.7, 3.05, -1.35, Math.PI, 0.5, 0.72);
      b.group({ at: [-0.95, 0, -1.5], rot: [0, Math.PI, 0] }, () => door(b, 0.72, 1.35, '#d97f5e', trim));
      for (let i = 0; i < 5; i++) b.cyl(0.07, 0.07, 0.24, '#a57f60', { at: [-1.4 + i * 0.7, 2.3, -1.48], rot: [-Math.PI / 2, 0, 0] }, 6);
      b.group({ at: [1.05, 2.66, -1.62], rot: [0, Math.PI, 0] }, () => {
        b.box(0.8, 0.05, 0.4, '#e8705a', { at: [0, 0, -0.18] }, 0).box(0.8, 0.62, 0.05, '#e8705a', { at: [0, -0.57, 0.02] }, 0);
        b.box(0.5, 0.36, 0.05, '#ffd66e', { at: [0, -0.45, 0.035] }, 0).box(0.24, 0.16, 0.05, '#5bbcae', { at: [0, -0.35, 0.05] }, 0);
        for (let i = 0; i < 5; i++) b.box(0.07, 0.1, 0.03, '#fff3d9', { at: [(i - 2) * 0.17, -0.66, 0.02] }, 0);
      });
      b.group({ at: [0.98, 2.62, 0.2], rot: [0, Math.PI / 2, 0] }, () => washing(b, 2.2, ['#ffa24a', '#ffffff', '#7f93ff', '#5bbcae']));
      b.group({ at: [1.5, 0, 1.75] }, () => pot(b, 0.26, 'leaves')).group({ at: [0.12, 0, 1.72] }, () => pot(b, 0.2));
      b.group({ at: [0.1, 0, -1.72] }, () => pot(b, 0.24, '#ffc861'));
    },
    solid: { w: 3.7, d: 3.5 },
  } satisfies Model,

  // Stacked blue cubes with white trims and outside stairs, as in Jodhpur or by the Mediterranean.
  'house-blue': {
    draw: (b) => {
      const [wall, pale, white] = ['#a9c9f5', '#c4dbfb', '#ffffff'];
      b.box(2.6, 2.3, 2.9, wall, { at: [-0.5, 0, 0] }, 0.14).box(2.76, 0.18, 3.06, white, { at: [-0.5, 2.25, 0] }, 0);
      b.box(1.7, 1.55, 1.9, pale, { at: [-0.9, 2.4, -0.4] }, 0.12).box(1.86, 0.17, 2.06, white, { at: [-0.9, 3.9, -0.4] }, 0);
      b.box(1.3, 1.35, 1.7, pale, { at: [1.25, 0, -0.55] }, 0.1).box(1.42, 0.14, 1.82, white, { at: [1.25, 1.32, -0.55] }, 0);
      for (let i = 0; i < 5; i++) b.box(0.32, 0.27 * (5 - i), 0.62, i % 2 ? white : '#eef4ff', { at: [0.96 + i * 0.27, 0, 0.62] }, 0);
      b.group({ at: [-0.85, 0, 1.45] }, () => door(b, 0.8, 1.45, '#4d6fc4'));
      b.group({ at: [0.2, 0.95, 1.45] }, () => shutters(b, 0.46, 0.62, '#6f8fe0', '#ffd66e'));
      b.arch(0.6, 0.95, '#6f86c2', { at: [-0.9, 2.6, 0.53] }, 0.05);
      b.group({ at: [-1.8, 1, 0], rot: [0, -Math.PI / 2, 0] }, () => shutters(b, 0.6, 0.7, '#6f8fe0'));
      // The back and the far side: windows, a little door on the roof, a vine that has climbed up.
      const back = (x: number, y: number, z: number, turn: number) => b.group({ at: [x, y, z], rot: [0, turn, 0] }, () => shutters(b, 0.5, 0.64, '#6f8fe0'));
      back(-1.05, 0.95, -1.45, Math.PI);
      back(-0.9, 2.95, -1.35, Math.PI);
      back(1.9, 0.45, -0.55, Math.PI / 2);
      b.arch(0.56, 0.9, '#ffffff', { at: [-0.05, 2.42, -0.4], rot: [0, Math.PI / 2, 0] }, 0.03).arch(0.44, 0.8, '#6f86c2', { at: [-0.03, 2.42, -0.4], rot: [0, Math.PI / 2, 0] }, 0.04);
      b.tube([[0.35, 0, -1.5], [0.2, 0.9, -1.54], [0.4, 1.7, -1.52], [0.1, 2.35, -1.52]], [0.05, 0.03], '#8a9a72', {}, 4, 2);
      ([[0.34, 0.3, 0.26], [0.1, 0.75, 0.24], [0.42, 1.15, 0.27], [0.24, 1.6, 0.3], [0.5, 1.95, 0.24], [0, 2.1, 0.3]] as const).forEach(([x, y, r], i) => {
        b.blob(r, '#a3dba0', { at: [x, y, -1.5], scale: [1, 1, 0.5] }, { foot: '#62b088', seed: i });
        b.ball(0.08, i % 2 ? '#ff9fb0' : '#ffc3cd', { at: [x + (i % 2 ? 0.12 : -0.1), y + 0.05, -1.5 - r * 0.45] }, 5);
      });
      b.group({ at: [0.4, 2.42, 0.9] }, () => pot(b, 0.24, '#ffa24a')).group({ at: [-0.1, 2.42, 1.1] }, () => pot(b, 0.17, 'leaves'));
      b.group({ at: [1.35, 1.45, -0.5] }, () => pot(b, 0.24, '#ffffff'));
    },
    solid: [{ w: 2.8, d: 3.1, x: -0.5 }, { w: 1.6, d: 2.4, x: 1.4, z: -0.2 }],
  } satisfies Model,

  // A round mud hut under a shaggy thatch, painted by hand.
  'house-round': {
    draw: (b) => {
      b.lathe([[1.75, 0], [1.75, 0.16], [1.55, 0.2], [1.5, 1.75], [1.4, 1.85]], '#eeb48d', {}, 16);
      b.lathe([[2.15, 1.42], [2.2, 1.55], [1.6, 2.2], [0.75, 3.05], [0.16, 3.6], [0, 3.62]], '#f3d391', {}, 14);
      b.lathe([[2.18, 1.42], [1.9, 1.36], [1.45, 1.75]], '#cfa467', {}, 14);
      // The topknot, tied with rope.
      b.lathe([[0.32, 3.36], [0.2, 3.62], [0.3, 3.95], [0, 4.05]], '#e6bf78', {}, 8).torus(0.21, 0.05, '#c98e63', { at: [0, 3.6, 0], rot: [Math.PI / 2, 0, 0] });
      // White dots and zigzags round the wall.
      b.ring(9, 1.53, (i) => i && b.ball(0.08, '#ffffff', { at: [0, 0.55, 0], scale: [1, 1, 0.4] }, 5).leaf(0.34, 0.24, '#ffffff', { at: [0, 0.78, 0.02], rot: [-Math.PI / 2, 0, 0] }, { steps: 1, wide: 0.5 }));
      b.group({ at: [0, 0, 1.5] }, () => door(b, 0.75, 1.3, '#d97f5e'));
      b.group({ at: [0.95, 0, 1.6] }, () => pot(b, 0.24)).group({ at: [1.35, 0, 1.3] }, () => pot(b, 0.17));
    },
    solid: { r: 1.85 },
  } satisfies Model,
};
