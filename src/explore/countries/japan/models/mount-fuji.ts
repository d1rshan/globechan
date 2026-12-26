import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const R = 13;
/** Low for its width, so its top stays in view from its foot. */
const TALL = 10.4;
/** Where the crater's rim is. */
const RIM = 1.6;
const AROUND = 54;

/** How deep the gullies are at this turn: uneven, so no two sides look alike. */
const gully = (a: number) => 0.6 * Math.cos(a * 9 + 0.7 * Math.sin(a * 2)) + 0.4 * Math.cos(a * 5 + 1.3);

/** Long, hollow sides that sweep out to nothing: what makes it Fuji and no other mountain. */
function height(a: number, r: number): number {
  if (r < RIM) return height(a, RIM) - 0.9 * (1 - (r / RIM) ** 2);
  const t = (r - RIM) / (R - RIM);
  const side = TALL * (0.86 * (1 - t) ** 2.3 + 0.14 * (1 - t));
  const rim = Math.max(0, 1 - t * 9) * (0.2 * Math.cos(a * 3 + 0.9) + 0.16 * Math.cos(a * 2 - 0.6));
  return side + rim - 0.34 * Math.sin(Math.PI * Math.min(1, t * 1.25) ** 0.8) * (0.6 + gully(a));
}

/** A skin over the mountain, `up` above it, between two distances from its middle that may change with the turn. */
function skin(b: Builder, from: (a: number) => number, to: (a: number) => number, up: number, steps: number, color: string, foot: string): void {
  const lines = Array.from({ length: AROUND + 1 }, (_, i) => {
    const a = (i / AROUND) * Math.PI * 2;
    return Array.from({ length: steps + 1 }, (_, k) => {
      const r = from(a) + (to(a) - from(a)) * (k / steps);
      // Both edges dip under what's below, so the skin looks thick.
      const y = height(a, r) + (k === steps ? -0.12 : up);
      return [Math.sin(a) * r, y, Math.cos(a) * r] as const;
    });
  });
  b.loft(lines, color, {}, foot);
}

export default {
  draw: (b) => {
    skin(b, () => 2.4, () => R, 0, 8, '#8b9fd4', '#b6c5ea');
    // Snow runs down the gullies in tongues, long and short.
    const tongue = (a: number) => 4.7 - 1.05 * gully(a) + 0.35 * Math.cos(a * 13 + 2);
    skin(b, () => RIM * 0.85, tongue, 0.13, 7, C.snow, '#dfe6f8');
    skin(b, () => 0, () => RIM * 0.9, 0.12, 2, '#eef2fc', '#cdd6f0');
    // The forest at its foot.
    skin(b, (a) => 8.9 + 0.5 * Math.cos(a * 7) + 0.3 * Math.cos(a * 11 + 1), () => R, 0.1, 3, C.leaf, '#b4dfa9');
    for (let i = 0; i < 11; i++) {
      // In clumps, not a ring of beads.
      const a = Math.floor(i / 3) * 1.63 + (i % 3) * 0.17 + 0.35;
      const r = 9.5 + Math.sin(i * 3.7) * 0.75;
      const s = 0.66 + 0.14 * Math.sin(i * 2.3);
      b.blob(s, i % 2 ? '#a3dba0' : C.leaf, { at: [Math.sin(a) * r, height(a, r) + s * 0.25, Math.cos(a) * r], scale: [1.25, 0.8, 1] }, { foot: '#62b088', seed: i, lump: 0.06 });
      const [c, d] = [a + 0.1, r + 0.55];
      b.cone(0.36, 1.05, C.leafDeep, { at: [Math.sin(c) * d, height(c, d) - 0.05, Math.cos(c) * d] }, 7);
    }
    // Clouds that have caught on its shoulders.
    ([[-0.62, 0, 0.75], [-0.42, 0.14, 1], [-0.19, -0.05, 0.75], [0, -0.1, 0.48], [2.5, 0.5, 0.7], [2.74, 0.62, 0.9], [2.98, 0.5, 0.6]] as const).forEach(([a, y, s], i) => {
      const r = 6.5;
      b.blob(s, C.white, { at: [Math.sin(a) * r, 3.7 + y, Math.cos(a) * r], rot: [0, a, 0], scale: [1.35, 0.62, 0.8] }, { foot: '#dfe6f8', seed: i, lump: 0.04 });
    });
  },
  solid: { r: 10.6 },
} satisfies Model;
