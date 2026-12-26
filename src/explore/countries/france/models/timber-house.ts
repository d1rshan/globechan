import type { Builder, Model } from '../../../kit/builder';

const [BEAM, TRIM, GLASS] = ['#7d5a48', '#fff8e8', '#8fa0c8'];

/** A timber from one point of a wall to another, seen face on. */
function beam(b: Builder, x0: number, y0: number, x1: number, y1: number, w = 0.14) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  b.group({ at: [(x0 + x1) / 2, (y0 + y1) / 2, 0], rot: [0, 0, Math.atan2(x0 - x1, y1 - y0)] }, () => b.relief([[-w / 2, -len / 2], [w / 2, -len / 2], [w / 2, len / 2], [-w / 2, len / 2]], 0, BEAM, { at: [0, 0, 0.03] }));
}

function window(b: Builder, x: number, y: number, flowers: string, w = 0.6, h = 0.7) {
  b.box(w + 0.16, h + 0.16, 0.1, TRIM, { at: [x, y - 0.08, 0.04] }, 0);
  for (const [pw, color, z] of [[w, GLASS, 0.1], [0.06, TRIM, 0.12]] as const) b.relief([[-pw / 2, 0], [pw / 2, 0], [pw / 2, h], [-pw / 2, h]], 0, color, { at: [x, y, z] });
  if (!flowers) return;
  b.box(w + 0.24, 0.18, 0.24, '#a57f60', { at: [x, y - 0.24, 0.16] }, 0).box(w + 0.18, 0.08, 0.2, '#8fcf9f', { at: [x, y - 0.08, 0.18] }, 0);
  for (let i = 0; i < 3; i++) b.cone(0.13, 0.17, flowers, { at: [x + (i - 1) * w * 0.34, y - 0.03 + (i % 2) * 0.05, 0.24] }, 5);
}

/** One house in two colours of plaster and flowers. */
function house(wall: string, lower: string, bloom: string): Model {
  return {
    draw: (b) => {
      // Stone footing, ground floor, and an upper floor that juts out over it.
      b.box(4.3, 0.35, 3.9, '#d9cdbb', {}, 0).box(4.1, 1.85, 3.7, lower, { at: [0, 0.3, 0] }, 0);
      b.box(4.45, 0.16, 4.05, BEAM, { at: [0, 2.15, 0] }, 0).box(4.35, 1.75, 3.95, wall, { at: [0, 2.3, 0] }, 0);

      // The steep roof runs front to back, so both ends show a tall timbered gable.
      const [half, eave, ridge] = [2.6, 3.85, 7.05];
      const slope = Math.hypot(half, ridge - eave);
      const tilt = Math.atan2(ridge - eave, half);
      for (const s of [-1, 1])
        b.group({ at: [0, ridge, 0], rot: [0, 0, -s * tilt] }, () => {
          for (let i = 0; i < 5; i++) b.box(slope / 5 + 0.12, 0.13, 4.6, i % 2 ? '#c9735f' : '#dd8a6c', { at: [(s * (i + 0.5) * slope) / 5, -0.05 + i * 0.008, 0] }, 0);
          // Round tile ends along the eaves.
          for (let i = 0; i < 10; i++) b.cyl(0.19, 0.19, 0.13, i % 2 ? '#dd8a6c' : '#c9735f', { at: [s * (slope + 0.04), -0.02, (i - 4.5) * 0.46] }, 5);
        });
      b.tube([[0, ridge + 0.08, -2.4], [0, ridge + 0.08, 2.4]], [0.17, 0.17], '#b86552', {}, 6, 1);
      b.box(0.46, 1.3, 0.46, lower, { at: [1.1, 5.2, -0.8] }, 0).box(0.62, 0.16, 0.62, '#c9735f', { at: [1.1, 6.45, -0.8] }, 0);

      // Front and back gable ends.
      for (const turn of [0, Math.PI])
        b.group({ rot: [0, turn, 0] }, () => {
          // The gable's plaster: a relief has no back, so each end is turned to face out.
          b.relief([[-2.175, 4.05], [2.175, 4.05], [0, 6.85]], 0.12, wall, { at: [0, 0, 1.855] });
          b.group({ at: [0, 0, 1.975] }, () => {
            beam(b, -2.17, 2.38, 2.17, 2.38);
            beam(b, -2.17, 4.05, 2.17, 4.05, 0.18);
            for (const x of [-2.08, -0.72, 0.72, 2.08]) beam(b, x, 2.38, x, 4.05);
            for (const s of [-1, 1]) {
              beam(b, s * 2.02, 2.4, s * 0.8, 4);
              beam(b, s * 2.1, 4.12, 0, 6.82, 0.18);
              beam(b, s * 0.55, 4.05, s * 0.55, 6.1);
              beam(b, s * 1.55, 4.1, s * 0.6, 4.95);
            }
            beam(b, -0.55, 5.25, 0.55, 5.25);
            window(b, 0, 2.95, bloom, 0.8, 0.8);
            window(b, 0, 4.4, bloom, 0.55, 0.62);
          });
        });
      // Long sides.
      for (const s of [-1, 1])
        b.group({ rot: [0, (s * Math.PI) / 2, 0] }, () =>
          b.group({ at: [0, 0, 2.175] }, () => {
            beam(b, -1.97, 2.38, 1.97, 2.38);
            for (const x of [-1.88, 0, 1.88]) beam(b, x, 2.38, x, 3.95);
            beam(b, -1.8, 3.9, -1.35, 2.4);
            beam(b, 1.8, 3.9, 1.35, 2.4);
            for (const x of [-0.85, 0.85]) window(b, x, 2.85, x * s > 0 ? bloom : '');
          })
        );
      for (const s of [-1, 1]) b.group({ rot: [0, (s * Math.PI) / 2, 0] }, () => b.group({ at: [0, 0, 2.05] }, () => window(b, s * 0.6, 0.95, bloom)));

      // Ground floor: a door between two windows, and a back window pair.
      b.group({ at: [0, 0, 1.85] }, () => {
        b.arch(1.05, 1.78, TRIM, {}, 0.07).arch(0.82, 1.64, '#5a9c92', { at: [0, 0, 0.05] }, 0.06);
        b.ball(0.06, '#ffd66e', { at: [0.22, 0.8, 0.15] }, 5);
        b.box(1.3, 0.14, 0.45, '#e9dfcd', { at: [0, 0, 0.25] }, 0);
        for (const x of [-1.35, 1.35]) window(b, x, 0.95, bloom);
      });
      b.group({ rot: [0, Math.PI, 0] }, () => b.group({ at: [0, 0, 1.85] }, () => [-1, 1].forEach((x) => window(b, x, 0.95, ''))));
    },
    solid: { w: 4.4, d: 4 },
  };
}

export default {
  'timber-house': house('#ffd9a0', '#fbe9cc', '#f07f80'),
  'timber-house-blue': house('#b9d3f3', '#f6e6d6', '#ff9fb0'),
};
