import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { pot } from '../../../kit/parts/building';

const [STRAW, STRAW_FOOT, STRAW_LIT] = ['#dcc59b', '#ac9170', '#ead7ae'];
const [TIMBER, DARK, PLASTER] = ['#96705a', '#6f5545', '#fbf3e2'];

/** Paper doors in a dark frame, `n` side by side, facing +z. */
function screens(b: Builder, x: number, y: number, z: number, n: number, h: number): void {
  const w = 0.68;
  b.box(n * w + 0.16, h + 0.14, 0.1, DARK, { at: [x, y - 0.07, z] }, 0);
  for (let i = 0; i < n; i++) {
    const at = [x + (i - (n - 1) / 2) * w, y, z] as const;
    const flat = (x0: number, x1: number, y0: number, y1: number, out: number, color: string, foot?: string) => b.relief([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 0, color, { at: [at[0], at[1], z + out] }, foot);
    flat(-0.29, 0.29, 0, h, 0.06, '#fffaf0', '#ffe9bd');
    flat(-0.02, 0.02, 0, h, 0.075, TIMBER);
    for (const k of [0.33, 0.66]) flat(-0.29, 0.29, h * k, h * k + 0.04, 0.075, TIMBER);
  }
}

export default {
  // A farmhouse: a heavy, hipped straw roof like a hat, over paper doors and a porch to sit on.
  draw: (b) => {
    b.box(5, 0.2, 4, C.stone, {}, 0).box(4.3, 1.75, 3.2, PLASTER, { at: [0, 0.2, 0] }, 0);
    for (const x of [-2.12, 0, 2.12]) for (const z of [-1.6, 1.6]) b.box(0.18, 1.8, 0.18, DARK, { at: [x, 0.2, z] }, 0);
    for (const s of [-1, 1]) b.box(4.4, 0.42, 0.08, TIMBER, { at: [0, 0.2, s * 1.62] }, 0).box(0.08, 0.42, 3.2, TIMBER, { at: [s * 2.16, 0.2, 0] }, 0);

    // The straw: rings of a rounded oblong, thick and rolled under at its edge, steep above.
    const ring = (w: number, d: number, y: number) => Array.from({ length: 21 }, (_, i) => {
      const a = (i / 20) * Math.PI * 2 + Math.PI;
      const round = (v: number) => Math.sign(v) * Math.abs(v) ** 0.5;
      return [round(Math.sin(a)) * w, y + 0.05 * Math.sin((i % 20) * 1.9), round(Math.cos(a)) * d] as const;
    });
    const rows = (list: readonly (readonly [number, number, number])[]) => list.map(([w, d, y]) => ring(w, d, y));
    b.loft(rows([[2.15, 1.6, 1.95], [2.7, 2.15, 1.72], [2.95, 2.4, 1.85], [2.95, 2.4, 2.1]]), STRAW_FOOT);
    b.loft(rows([[2.96, 2.41, 2.08], [2.6, 1.95, 2.62], [2.16, 1.42, 3.2]]), STRAW, {}, '#c4aa82');
    b.loft(rows([[2.27, 1.54, 3.16], [1.9, 0.95, 3.8], [1.62, 0.3, 4.4]]), STRAW, {}, '#c4aa82');
    b.loft(rows([[2.16, 1.42, 3.13], [2.27, 1.54, 3.16]]), STRAW_FOOT);
    b.tube([[-1.95, 4.5, 0], [0, 4.38, 0], [1.95, 4.5, 0]], [0.36, 0.32, 0.36], STRAW_LIT, {}, 8, 2, STRAW);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.95;
      // Crossed poles that hold the ridge down.
      for (const s of [-1, 1]) b.tube([[x, 4.05, s * 0.62], [x, 4.92, -s * 0.2]], [0.07, 0.07], DARK, {}, 4, 1);
    }
    ([[1.05, 2.42, 2.12], [-0.9, 2.42, -2.12]] as const).forEach(([x, y, z], i) => b.blob(0.62, '#bcd3a0', { at: [x, y, z], rot: [z > 0 ? 0.85 : -0.85, 0, 0], scale: [1.3, 0.16, 0.8] }, { seed: i, lump: 0.1 }));

    // The front: paper doors, a porch, a round cushion and a radish harvest drying.
    screens(b, -0.75, 0.45, 1.62, 3, 1.25);
    b.box(1.05, 1.5, 0.1, '#54443f', { at: [1.3, 0.2, 1.62] }, 0);
    for (const s of [-1, 1]) b.box(0.44, 0.6, 0.05, '#d9705c', { at: [1.3 + s * 0.24, 1.15, 1.72] }, 0);
    b.box(2.5, 0.12, 0.62, C.wood, { at: [-0.75, 0.38, 1.95] }, 0);
    for (const x of [-1.8, 0.3]) b.box(0.12, 0.3, 0.12, DARK, { at: [x, 0.1, 2.12] }, 0);
    b.cyl(0.2, 0.22, 0.09, '#6f9bd8', { at: [-1.2, 0.5, 1.98] }, 9);
    b.group({ at: [2.15, 0.1, 1.9] }, () => pot(b, 0.24, '#ff9fb0'));
    // The sides and the back.
    for (const s of [-1, 1]) b.group({ rot: [0, (s * Math.PI) / 2, 0] }, () => screens(b, 0, 0.85, 2.16, 2, 0.75));
    b.group({ rot: [0, Math.PI, 0] }, () => {
      screens(b, 0.95, 0.85, 1.62, 2, 0.75);
      b.box(0.9, 1.45, 0.12, TIMBER, { at: [-0.95, 0.2, 1.62] }, 0);
      for (let i = 0; i < 5; i++) b.cyl(0.15, 0.15, 0.6, i % 2 ? '#c9a482' : '#b98f70', { at: [0.1 + (i % 3) * 0.31 + (i > 2 ? 0.16 : 0), 0.33 + (i > 2 ? 0.27 : 0), 1.62], rot: [Math.PI / 2, 0, 0] }, 6);
    });
  },
  solid: { w: 5, d: 4.3 },
} satisfies Model;
