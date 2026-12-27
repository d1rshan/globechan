import type { Model } from '../../../kit/builder';

const [WHITE, RED, STONE, IRON] = ['#fffaf0', '#ee7a6c', '#d9d3c6', '#4d5874'];

/** The tower's radius at a height. */
const girth = (y: number) => 1.3 - ((y - 1) / 5.4) * 0.45;

export default {
  draw: (b) => {
    // A Breton rock: rounded granite boulders, a little foam of sea pinks on top.
    b.cyl(1.85, 2.3, 0.95, '#b6b3c4', {}, 11);
    ([[-1.8, 0.3, 0.6, 0.95], [1.85, 0.2, 0.4, 0.85], [1.1, 0.15, -1.55, 1], [-1.05, 0.2, -1.6, 0.9], [1.55, 0.05, 1.45, 0.6], [-1.5, 0.05, 1.6, 0.55]] as const).forEach(([x, y, z, r], i) =>
      b.blob(r, i % 2 ? '#c3c1d1' : '#b6b3c4', { at: [x, y, z], scale: [1, 0.75, 1] }, { lump: 0.09, seed: i, foot: '#9491aa', detail: r > 0.9 ? 1 : 0 })
    );
    for (const [x, y, z] of [[-1.75, 1, 0.55], [1.8, 0.82, 0.35]]) {
      b.blob(0.25, '#8fcf9f', { at: [x, y, z], scale: [1.3, 0.6, 1] }, { detail: 0 });
      for (let i = 0; i < 2; i++) b.blob(0.13, '#ff9fb0', { at: [x + (i - 0.5) * 0.26, y + 0.14 + (i % 2) * 0.05, z + 0.05] }, { detail: 0 });
    }

    // Tower: white, one broad red band.
    for (const [a, c, color] of [[0.9, 3.4, WHITE], [3.4, 4.9, RED], [4.9, 6.4, WHITE]] as const) b.cyl(girth(c), girth(a), c - a, color, { at: [0, a, 0] }, 12);
    b.cyl(1.38, 1.46, 0.35, STONE, { at: [0, 0.9, 0] }, 12);

    // Gallery and rail.
    b.cyl(1.32, 0.95, 0.4, STONE, { at: [0, 6.3, 0] }, 12).cyl(1.38, 1.38, 0.14, STONE, { at: [0, 6.68, 0] }, 12);
    b.ring(8, 1.27, () => b.box(0.07, 0.5, 0.07, IRON, { at: [0, 6.8, 0] }, 0));
    b.tube(Array.from({ length: 13 }, (_, i) => [Math.sin((i / 12) * Math.PI * 2) * 1.27, 7.3, Math.cos((i / 12) * Math.PI * 2) * 1.27] as const), [0.06, 0.06], IRON, {}, 4, 1);
    // Lantern: a warm light behind iron bars, under a red cap.
    b.cyl(0.8, 0.82, 0.3, WHITE, { at: [0, 6.8, 0] }, 12).cyl(0.68, 0.68, 0.85, '#ffe394', { at: [0, 7.08, 0] }, 12);
    b.ring(6, 0.69, () => b.box(0.07, 0.85, 0.06, IRON, { at: [0, 7.08, 0] }, 0));
    b.lathe([[0.95, 7.9], [0.9, 8.05], [0.68, 8.4], [0.35, 8.65], [0, 8.73]], RED, {}, 14).cyl(0.95, 0.95, 0.08, '#c95f55', { at: [0, 7.86, 0] }, 14);
    b.ball(0.16, RED, { at: [0, 8.82, 0] }, 6).cone(0.05, 0.4, IRON, { at: [0, 8.9, 0] }, 5);

    // The keeper's door at the top of three steps, a little hood over it.
    for (let i = 0; i < 3; i++) b.box(1.25 - i * 0.1, 0.32 * (3 - i), 0.36, STONE, { at: [0, 0, 1.55 + i * 0.35] }, 0);
    b.group({ at: [0, 1.0, 1.29], rot: [-0.08, 0, 0] }, () => {
      // A round-headed plank door in a white frame.
      b.arch(0.96, 1.47, WHITE, {}, 0.09).relief([[-0.33, 0], [0.33, 0], [0.33, 0.92], [0, 1.27], [-0.33, 0.92]], 0, '#4f8fc0', { at: [0, 0, 0.11] });
      b.ball(0.06, '#ffd66e', { at: [0.18, 0.55, 0.14] }, 5);
    });
    b.relief([[-0.62, 0], [0.62, 0], [0, 0.45]], 0.55, RED, { at: [0, 2.42, 0.95] });
    // Round-headed windows winding up the tower, so no side is blank.
    for (const [turn, y, frame] of [[0, 3.75, WHITE], [Math.PI / 2, 2.4, STONE], [-Math.PI / 2, 5.2, STONE], [Math.PI, 3.75, WHITE], [Math.PI, 1.9, STONE], [0, 5.25, STONE]] as const) {
      b.group({ rot: [0, turn, 0] }, () =>
        b.group({ at: [0, y, girth(y + 0.3) - 0.04], rot: [-0.08, 0, 0] }, () => b.relief([[-0.26, 0], [0.26, 0], [0.26, 0.5], [0, 0.8], [-0.26, 0.5]], 0.09, frame).relief([[-0.16, 0.08], [0.16, 0.08], [0.16, 0.46], [0, 0.66], [-0.16, 0.46]], 0, '#6f86b8', { at: [0, 0, 0.11] }))
      );
    }
  },
  solid: [{ r: 2.3 }, { w: 1.3, d: 1, z: 2 }],
} satisfies Model;
