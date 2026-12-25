/** Pieces the houses share. All stand on y = 0 of where they're put and face +z. */
import type { Builder } from '../builder';

const WOOD = '#a57f60';

/** A tiled roof with its ridge along x: overlapping rows, and round tile ends along the eaves. */
export function tiledRoof(b: Builder, w: number, d: number, h: number, [tile, dark]: readonly [string, string], rows = 3): void {
  const slope = Math.hypot(d / 2, h);
  const tilt = Math.atan2(h, d / 2);
  for (const side of [0, Math.PI]) {
    b.group({ rot: [0, side, 0] }, () =>
      b.group({ at: [0, h, 0], rot: [tilt, 0, 0] }, () => {
        for (let i = 0; i < rows; i++) b.box(w, 0.13, slope / rows + 0.14, i % 2 ? dark : tile, { at: [0, -0.06, ((i + 0.5) * slope) / rows], rot: [0.07, 0, 0] }, 0);
        const n = Math.round(w / 0.42);
        for (let i = 0; i < n; i++) b.cyl(0.16, 0.16, 0.42, i % 2 ? tile : dark, { at: [((i + 0.5) / n - 0.5) * w, 0.02, slope - 0.26], rot: [Math.PI / 2, 0, 0] }, 6);
      })
    );
  }
  b.tube([[-w / 2 - 0.12, h + 0.04, 0], [0, h - 0.02, 0], [w / 2 + 0.12, h + 0.04, 0]], [0.17, 0.14, 0.17], dark, {}, 6, 1);
}

/** The triangle of wall under such a roof, `thick` deep along x. */
export function gable(b: Builder, d: number, h: number, thick: number, wall: string): void {
  b.group({ rot: [Math.PI / 2, 0, Math.PI / 2] }, () => b.prism([[-d / 2, 0], [d / 2, 0], [0, -h]], thick, wall, { at: [0, -thick / 2, 0] }));
}

/** An arched door in a frame, with a step. */
export function door(b: Builder, w: number, h: number, color: string, frame = '#fffaf0'): void {
  b.arch(w + 0.3, h + 0.2, frame, { at: [0, 0, -0.02] }, 0.1).arch(w, h, color, { at: [0, 0, 0.05] }, 0.07);
  b.box(0.05, h * 0.62, 0.02, '#ffffff', { at: [0, 0.1, 0.12] }, 0).ball(0.06, '#ffd66e', { at: [w * 0.24, h * 0.4, 0.15] }, 5);
  b.box(w + 0.5, 0.14, 0.5, '#e9dfcd', { at: [0, 0, 0.22] }, 0);
}

/** A window with open shutters, and flowers on its sill if `flowers` has a colour. */
export function shutters(b: Builder, w: number, h: number, color: string, flowers = ''): void {
  b.box(w + 0.16, h + 0.16, 0.08, '#fffaf0', { at: [0, -0.08, 0] }, 0).box(w, h, 0.06, '#8d9cc4', { at: [0, 0, 0.04] }, 0);
  b.box(0.05, h, 0.03, '#fffaf0', { at: [0, 0, 0.09] }, 0).box(w, 0.05, 0.03, '#fffaf0', { at: [0, h * 0.48, 0.09] }, 0);
  for (const s of [-1, 1]) {
    b.box(w * 0.52, h + 0.04, 0.06, color, { at: [s * w * 0.8, 0, 0.06], rot: [0, -s * 0.25, 0] }, 0);
    b.box(w * 0.36, 0.05, 0.03, '#ffffff', { at: [s * w * 0.8, h * 0.5, 0.11], rot: [0, -s * 0.25, 0] }, 0);
  }
  if (!flowers) return;
  b.box(w + 0.3, 0.2, 0.28, WOOD, { at: [0, -0.26, 0.16] }, 0);
  for (let i = 0; i < 4; i++) b.blob(0.13, i % 2 ? flowers : '#a3dba0', { at: [(i - 1.5) * w * 0.3, 0.02, 0.2] }, { detail: 0, lump: 0.04 });
}

/** A clay pot, with something growing in it. */
export function pot(b: Builder, r: number, plant: '' | 'leaves' | string = ''): void {
  b.lathe([[r * 0.6, 0], [r, r * 0.75], [r * 0.78, r * 1.4], [r * 0.98, r * 1.55], [r * 0.7, r * 1.5], [0, r * 1.35]], '#e09a78', {}, 11);
  if (!plant) return;
  for (let i = 0; i < 5; i++) b.leaf(r * 1.9, r * 0.8, '#a3dba0', { at: [0, r * 1.4, 0] }, { turn: i * 1.26, lift: 1.05, droop: 1.1, steps: 2, foot: '#62b088' });
  if (plant !== 'leaves') for (const [x, y, z] of [[0, 2.8, 0], [0.7, 2.4, 0.3], [-0.6, 2.5, 0.4]]) b.ball(r * 0.46, plant, { at: [x * r, y * r, z * r], scale: [1, 0.78, 1] }, 7);
}

/** Clothes drying on a line from one point to another, `drop` lower in the middle. */
export function washing(b: Builder, w: number, colors: readonly string[]): void {
  for (const x of [-w / 2, w / 2]) b.cyl(0.04, 0.05, 1.15, WOOD, { at: [x, 0, 0] }, 5);
  b.tube([[-w / 2, 1.1, 0], [0, 0.96, 0], [w / 2, 1.1, 0]], [0.015, 0.015], '#ffffff', {}, 3, 2);
  colors.forEach((c, i) => {
    const x = ((i + 0.5) / colors.length - 0.5) * w * 0.84;
    b.box((w / colors.length) * 0.66, i % 2 ? 0.55 : 0.72, 0.035, c, { at: [x, i % 2 ? 0.44 : 0.27, 0], rot: [i % 2 ? 0.12 : -0.1, 0, 0] }, 0);
  });
}
