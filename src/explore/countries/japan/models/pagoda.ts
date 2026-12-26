import type { Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { eaves } from '../../../kit/parts/eaves';

const [RED, RED_LIT, RED_DEEP] = ['#f07c62', '#f99c80', '#cf6250'];
const [TILE, RIB, RIDGE] = ['#90a4c8', '#a8b8d4', '#6f82a8'];
const CREAM = '#fff6e6';

/** Five roofs, each smaller than the one below: [half a side of the wall, its height, the roof's side]. */
const FLOORS = [[1.15, 1.35, 4.3], [0.98, 0.72, 3.8], [0.84, 0.66, 3.35], [0.71, 0.6, 2.9], [0.6, 0.55, 2.5]] as const;

export default {
  draw: (b) => {
    b.box(3.9, 0.28, 3.9, C.stone, {}, 0).box(3.3, 0.24, 3.3, C.marbleShade, { at: [0, 0.28, 0] }, 0);
    let y = 0.5;
    FLOORS.forEach(([r, h, roof], f) => {
      b.box(r * 2, h + 0.2, r * 2, CREAM, { at: [0, y, 0] }, 0);
      const last = f === FLOORS.length - 1;
      b.ring(4, 0, () => {
        // Posts at the corners and beams between them.
        b.box(0.16, h + 0.15, 0.16, RED, { at: [r, y, r] }, 0);
        b.box(r * 2, 0.13, 0.1, RED, { at: [0, y + h - 0.12, r + 0.03] }, 0);
        b.box(r * 2, 0.1, 0.1, RED, { at: [0, y + 0.06, r + 0.03] }, 0);
        if (f) {
          // A balcony's railing, and a window.
          b.box(r * 2 + 0.52, 0.07, 0.07, RED_LIT, { at: [0, y + 0.3, r + 0.23] }, 0);
          b.box(r * 0.95, h * 0.42, 0.06, '#7cb8a4', { at: [0, y + h * 0.36, r] }, 0);
          return;
        }
        // Doors on every side.
        b.box(0.84, 1.02, 0.08, RED_DEEP, { at: [0, y + 0.08, r] }, 0).box(0.05, 0.98, 0.04, C.gold, { at: [0, y + 0.1, r + 0.05] }, 0);
        for (const s of [-1, 1]) b.box(0.3, 0.6, 0.06, '#7cb8a4', { at: [s * 0.74, y + 0.4, r] }, 0);
        b.box(1.1, 0.26, 0.5, C.stone, { at: [0, 0, 2.05] }, 0);
      });
      y += h;
      const rise = last ? 0.85 : 0.55;
      const next = last ? undefined : ([FLOORS[f + 1][0] * 2 + 0.3, FLOORS[f + 1][0] * 2 + 0.3] as const);
      eaves(b, { w: roof, d: roof, h: rise, top: next, wall: [r * 2, r * 2], ribs: 0, lift: 0.3, sag: 0.42, thick: 0.13, ridge: 0.085, tile: TILE, rib: RIB, dark: RIDGE, edge: RED_LIT, under: RED }, { at: [0, y, 0] });
      // Little bells under the corners.
      if (f % 2 === 0) b.ring(4, 0, () => b.cone(0.07, 0.18, C.gold, { at: [roof / 2 + 0.05, y - 0.02, roof / 2 + 0.05] }, 5));
      y += rise + (last ? 0.1 : 0.02);
    });
    // The spire: a bowl, nine rings of bronze, a flame.
    b.lathe([[0.3, 0], [0.32, 0.12], [0.14, 0.26], [0.06, 0.3]], C.gold, { at: [0, y, 0] }, 9).cyl(0.045, 0.06, 1.7, C.gold, { at: [0, y + 0.2, 0] }, 6);
    for (let i = 0; i < 5; i++) b.cyl(0.21 - i * 0.022, 0.21 - i * 0.022, 0.08, C.gold, { at: [0, y + 0.42 + i * 0.2, 0] }, 9);
    b.ball(0.13, C.butter, { at: [0, y + 1.75, 0], scale: [1, 1.4, 1] }, 7);
  },
  solid: { w: 3.9, d: 3.9 },
} satisfies Model;
