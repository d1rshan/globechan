import type { Footprint, Model } from '../builder';

/** One summit: [x, z, height, radius at its foot]. */
type Peak = readonly [number, number, number, number];

/** Joined softly, so ridges run from one summit to the next. */
function range(peaks: readonly Peak[], turn: number) {
  return (x: number, z: number) => {
    let sum = 0;
    for (const [px, pz, h, r] of peaks) {
      const [dx, dz] = [x - px, z - pz];
      const a = Math.atan2(dx, dz) + turn + px;
      // Spurs run down from each summit.
      // The square root rounds the top off.
      const d = Math.sqrt((Math.hypot(dx, dz) / r) ** 2 * (1 + 0.13 * Math.cos(a * 5) * Math.min(1, Math.hypot(dx, dz) / r / 0.3)) ** 2 + 0.012);
      const y = d >= 1 ? 0 : h * ((1 - d) ** 1.25 * 0.88 + 0.12 * (1 - d * d) ** 2);
      sum += y ** 5;
    }
    return sum ** 0.2;
  };
}

function mountain(r: number, peaks: Peak[], snowline: number, turn = 0): Model {
  const joined = range(peaks, turn);
  // The rim goes down below the sea, for those that stand at the coast.
  const h = (x: number, z: number) => joined(x, z) - 2.4 * Math.max(0, Math.hypot(x, z) / r - 0.86) / 0.14;
  const size = { rings: 9, around: 24 };
  return {
    draw: (b) => {
      b.mound(r, (x, z) => h(x, z) - 0.15, '#cfcdea', {}, { ...size, foot: '#a9bccb' });
      // Snow: the same shape a little higher, dipping under the rock along a wavy line.
      const snow = (x: number, z: number) => {
        const y = h(x, z);
        const line = snowline + Math.sin(Math.atan2(x, z) * 6 + turn) * snowline * 0.13 + Math.sin(x * 1.1 + z * 0.7) * snowline * 0.08;
        return y - 0.15 + Math.max(-1.2, Math.min(0.42, (y - line) * 0.5));
      };
      b.mound(r * 0.78, snow, '#ffffff', {}, { rings: 7, around: 24, foot: '#dfe3f8' });
      // Green shoulders, so it grows out of the land.
      b.mound(r, (x, z) => Math.min(h(x, z), 1.6) - 0.08 - Math.max(0, h(x, z) - 1.1 - Math.sin(x * 1.3 + z) * 0.35) * 0.5, '#bfe3c4', {}, { ...size, foot: '#c4e8cc' });
    },
    solid: peaks.map(([x, z, , pr]): Footprint => ({ x, z, r: pr * 0.9 })),
  };
}

export default {
  mountain: mountain(9.4, [[0, -0.6, 13, 7.6], [4.4, 1.6, 8, 4.8], [-4.2, 1.9, 7, 4.9]], 6.2),
  'mountain-big': mountain(13.4, [[0, -1, 22, 11], [6.6, 1.6, 14.5, 6.6], [-6.2, 2.4, 12.5, 6.8], [2, 6, 8.5, 5.6]], 9.4, 0.7),
};
