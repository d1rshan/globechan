import type { Builder, Model } from '../../../kit/builder';

const [CREAM, TRIM, SLATE, SLATE_DARK, IRON, GLASS] = ['#f8e9c8', '#fff8e8', '#98a9c8', '#7d8db0', '#525c78', '#8fa8d6'];

/** A flat pane facing +z, its foot at `y`: two triangles where a box would take twelve. */
function pane(b: Builder, w: number, h: number, color: string, x: number, y: number, z: number) {
  b.relief([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], 0, color, { at: [x, y, z] });
}

/** A tall French window: stone surround, a lintel, a white glazing bar. */
function window(b: Builder, w = 0.62, h = 1.02) {
  b.box(w + 0.18, h + 0.12, 0.07, TRIM, {}, 0);
  pane(b, w, h, GLASS, 0, 0.04, 0.055);
  pane(b, 0.06, h, TRIM, 0, 0.04, 0.075);
  b.box(w + 0.3, 0.1, 0.16, TRIM, { at: [0, h + 0.11, 0.05] }, 0);
}

/** An iron balcony: stone slab, thin bars, a handrail. */
function balcony(b: Builder, w: number) {
  b.box(w, 0.11, 0.42, TRIM, { at: [0, 0, 0.16] }, 0).box(w, 0.07, 0.07, IRON, { at: [0, 0.48, 0.34] }, 0);
  const n = Math.round(w / 0.38);
  for (let i = 0; i <= n; i++) pane(b, 0.06, 0.4, IRON, (i / n - 0.5) * (w - 0.05), 0.1, 0.36);
}

function dormer(b: Builder) {
  b.box(0.72, 0.78, 0.55, TRIM, {}, 0);
  pane(b, 0.44, 0.52, GLASS, 0, 0.13, 0.295);
  pane(b, 0.05, 0.52, TRIM, 0, 0.13, 0.31);
  b.cyl(0.43, 0.43, 0.66, SLATE_DARK, { at: [0, 0.72, -0.3], rot: [Math.PI / 2, 0, 0], scale: [1, 1, 0.62] }, 6);
}

export default {
  draw: (b) => {
    b.box(5, 2.05, 4, '#f1ddb6', {}, 0).box(4.9, 3.5, 3.9, CREAM, { at: [0, 2, 0] }, 0);
    for (const [y, h] of [[2, 0.18], [3.75, 0.1], [5.4, 0.22]]) b.box(5.14, h, 4.14, TRIM, { at: [0, y, 0] }, 0);

    // Windows all round: [turn, distance out, places along the wall].
    for (const [turn, out, xs] of [[0, 1.96, [-1.5, 0, 1.5]], [Math.PI, 1.96, [-1.5, 0, 1.5]], [Math.PI / 2, 2.46, [-0.9, 0.9]], [-Math.PI / 2, 2.46, [-0.9, 0.9]]] as const)
      b.group({ rot: [0, turn, 0] }, () => {
        for (const x of xs) for (const y of [2.32, 4.05]) b.group({ at: [x, y, out] }, () => window(b));
      });
    for (const turn of [0, Math.PI]) b.group({ at: [0, 2.2, turn ? -1.95 : 1.95], rot: [0, turn, 0] }, () => balcony(b, 4.6));

    // The mansard: four steep slate faces and a low cap.
    const [x0, z0, x1, z1, y0, y1] = [2.55, 2.05, 1.95, 1.45, 5.6, 7.05];
    for (const s of [-1, 1]) {
      b.sheet([[-x0, y0, s * z0], [x0, y0, s * z0], [x1, y1, s * z1], [-x1, y1, s * z1]], SLATE, [0, 0, s]);
      b.sheet([[s * x0, y0, -z0], [s * x0, y0, z0], [s * x1, y1, z1], [s * x1, y1, -z1]], SLATE, [s, 0, 0]);
      for (const t of [-1, 1]) b.tube([[s * x0, y0, t * z0], [s * x1, y1, t * z1]], [0.08, 0.08], SLATE_DARK, {}, 3, 1);
    }
    b.box(4.05, 0.14, 3.05, TRIM, { at: [0, 7, 0] }, 0).box(3.6, 0.28, 2.6, SLATE_DARK, { at: [0, 7.1, 0] }, 0);
    for (const x of [-1.25, 0, 1.25]) for (const s of [-1, 1]) b.group({ at: [x, 5.75, s * 1.75], rot: [0, s > 0 ? 0 : Math.PI, 0] }, () => dormer(b));
    for (const s of [-1, 1]) b.group({ at: [s * 2.22, 5.75, 0], rot: [0, (s * Math.PI) / 2, 0] }, () => dormer(b));
    for (const [x, z] of [[-1.3, -0.5], [1.4, 0.3]]) {
      b.box(0.75, 0.6, 0.45, '#eeb48d', { at: [x, 7.2, z] }, 0);
      for (const d of [-0.18, 0.18]) b.cyl(0.09, 0.11, 0.26, '#d98468', { at: [x + d, 7.78, z] }, 6);
    }

    // The café front: teal panelling, big panes, a door and a striped awning.
    b.box(4.5, 1.72, 0.1, '#3f9c94', { at: [0, 0, 2] }, 0);
    for (const x of [-1.38, 1.38]) {
      pane(b, 1.45, 1.05, '#bfe0ee', x, 0.42, 2.07);
      for (const d of [-0.36, 0.36]) pane(b, 0.06, 1.05, TRIM, x + d, 0.42, 2.09);
    }
    b.arch(0.9, 1.6, TRIM, { at: [0, 0, 2.04] }, 0.05).arch(0.72, 1.48, '#f0907f', { at: [0, 0, 2.07] }, 0.05);
    b.ball(0.06, '#ffd66e', { at: [0.2, 0.7, 2.15] }, 5);
    for (let i = 0; i < 9; i++) {
      const [a, c] = [-2.34 + i * 0.52, -2.34 + (i + 1) * 0.52];
      const red = i % 2 ? TRIM : '#f0907f';
      b.sheet([[a, 2.02, 2.03], [c, 2.02, 2.03], [c, 1.64, 2.75], [a, 1.64, 2.75]], red, [0, 1, 1]);
      b.sheet([[a, 2.02, 2.03], [c, 2.02, 2.03], [c, 1.64, 2.75], [a, 1.64, 2.75]], '#d9b4ad', [0, -1, -1]);
      b.relief([[a, 1.65], [a + 0.26, 1.46], [c, 1.65]], 0, red, { at: [0, 0, 2.75] });
    }
    // Back door and side windows at street level.
    b.group({ at: [0, 0, -2], rot: [0, Math.PI, 0] }, () => b.arch(0.95, 1.6, TRIM, {}, 0.05).arch(0.75, 1.48, '#5b7fb0', { at: [0, 0, 0.03] }, 0.05));
    for (const x of [-1.5, 1.5]) b.group({ at: [x, 0.55, -2], rot: [0, Math.PI, 0] }, () => window(b, 0.7, 0.85));
    for (const s of [-1, 1]) for (const z of [-0.9, 0.9]) b.group({ at: [s * 2.5, 0.55, z], rot: [0, (s * Math.PI) / 2, 0] }, () => window(b, 0.62, 0.85));
  },
  solid: { w: 5.1, d: 4.2 },
} satisfies Model;
