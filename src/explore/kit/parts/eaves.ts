/** East Asian tiled roofs with softly upturned corners: castles, temples, pagodas, town houses. */
import type { Builder, Pose } from '../builder';

type V3 = readonly [number, number, number];

export interface Eaves {
  /** The roof's outline at its eaves, overhang included: along x and along z. */
  w: number;
  d: number;
  /** From the eaves to the ridge (or to `top`). */
  h: number;
  /** Hip-and-gable: the share of the slope (0.3 to 0.7) that is hipped, with gables above it at both ends of the ridge. Leave out for a hipped roof. */
  gable?: number;
  /** A skirt round a tower instead, without a ridge: the [w, d] of the storey standing in it. */
  top?: readonly [number, number];
  /** The [w, d] of the walls below, where the underside ends. */
  wall?: readonly [number, number];
  /** How far the corners turn up. */
  lift?: number;
  /** How hollow the slope is: 0 straight, 0.5 a lot. */
  sag?: number;
  /** How thick the eaves are. */
  thick?: number;
  /** The space between rows of tiles; 0 for none (they take most of the triangles: about 10 each). */
  ribs?: number;
  /** How thick the ridges are. */
  ridge?: number;
  /** Slopes; rows of tiles; ridges; the eaves' edge; the underside; the gables' wall. */
  tile?: string;
  rib?: string;
  dark?: string;
  edge?: string;
  under?: string;
  wallColor?: string;
}

/** Stands on its eaves: y = 0 is their lower edge in the middle of a side. The ridge runs along x, so `w` is at least `d`. */
export function eaves(b: Builder, o: Eaves, pose: Pose = {}): void {
  const { w, d, h, top, gable: hip = 1, tile = '#a3aec2', rib = '#b7c0d1', dark = '#8f9bb0', edge = '#fdfbf5', under = '#dcdcec', wallColor = '#fdfbf5' } = o;
  const small = Math.min(w, d);
  const { lift = small * 0.06, sag = 0.3, thick = small * 0.035, ribs = 0.42, ridge = small * 0.03 } = o;
  const [wallW, wallD] = o.wall ?? top ?? [w - small * 0.26, d - small * 0.26];
  // `t` runs up the slope: 0 at the eaves, 1 at the ridge. The hips end at `end`.
  const end = top ? 1 : hip;
  const halfW = top ? top[0] / 2 : (w - d * hip) / 2;
  const halfD = top ? top[1] / 2 : (d * (1 - hip)) / 2;
  const height = (t: number) => thick + h * (t * (1 - sag) + sag * t * t);
  const bend = (u: number, t: number) => Math.abs(u) ** 3 * (1 - t / end) ** 2 * lift;

  b.group(pose, () => {
    for (let side = 0; side < 4; side++) {
      const [a0, a1, o0, o1] = side % 2 ? [d / 2, halfD, w / 2, halfW] : [w / 2, halfW, d / 2, halfD];
      const wall = side % 2 ? [wallD / 2, wallW / 2] : [wallW / 2, wallD / 2];
      const half = (t: number) => a0 + ((a1 - a0) * t) / end + lift * 0.6 * (1 - t / end) ** 2;
      const at = (u: number, t: number): V3 => [u * half(t), height(t) + bend(u, t), o0 + ((o1 - o0) * t) / end + bend(u, t) * 0.6];
      b.group({ rot: [0, (side * Math.PI) / 2, 0] }, () => {
        const across = [-1, -0.8, -0.5, 0.5, 0.8, 1];
        const up = (top ? [0, 0.4, 1] : [0, 0.3, 0.65, 1]).map((k) => k * end);
        const line = across.map((u) => at(u, 0));
        const low = line.map(([x, y, z]) => [x * 0.99, y - thick, z - thick * 0.4] as const);
        b.loft(up.map((t) => across.map((u) => at(u, t))), tile);
        b.loft([low, line], edge);
        b.loft([across.map((u) => [u * wall[0], thick * 0.6, wall[1]] as const), low], under);
        if (ribs) {
          const n = Math.max(1, Math.floor((half(0) * 2 - ribs * 0.6) / ribs));
          for (let i = 0; i < n; i++) {
            const x = (i - (n - 1) / 2) * ribs;
            // Straight up the slope, until it meets the hip.
            const stop = Math.abs(x) <= a1 ? end : (end * (a0 - Math.abs(x))) / (a0 - a1);
            if (stop < end * 0.12) continue;
            const r = ribs * 0.2;
            const rows = (top ? [0, 1] : [0, 0.5, 1]).map((k) => {
              const t = k * stop;
              const [, y, z] = at(Math.max(-1, Math.min(1, x / (half(t) || 1))), t);
              return [[x - r, y - r * 0.6, z], [x, y + r * 0.95, z], [x + r, y - r * 0.6, z]] as V3[];
            });
            const foot = rows[0].map(([px, , z]) => [px, rows[0][0][1] - thick * 0.7, z + 0.02] as const);
            b.loft([foot, rows[0].map(([px, y, z]) => [px, y, z + 0.03] as const), ...rows.slice(1)], rib);
          }
        }
        // The ridge down the hip on its right, with a curled end.
        const [cx, cy, cz] = at(1, 0);
        const curl = ridge * 1.6;
        b.tube([[cx + curl * 0.5, cy + curl * 0.9, cz + curl * 0.5], at(1, 0.06 * end), at(1, 0.45 * end), at(1, end)], [ridge * 1.25, ridge, ridge, ridge * 0.9], dark, {}, 4, 1);
      });
    }
    if (top) return;

    const over = hip < 1 ? small * 0.05 : 0;
    const long = halfW + over;
    if (hip < 1) {
      const up = [0, 0.5, 1].map((k) => hip + (1 - hip) * k);
      const out = (t: number) => (d / 2) * (1 - t);
      const gableLine = up.map((t) => [out(t), height(t)] as const);
      for (const side of [0, 1]) {
        b.group({ rot: [0, side * Math.PI, 0] }, () => {
          b.loft(up.map((t) => [-long, 0, long].map((x) => [x, height(t) + 0.005, out(t)] as const)), tile, {}, undefined, true);
          if (ribs) {
            const n = Math.floor((long * 2 - ribs * 0.6) / ribs);
            for (let i = 0; i < n; i++) {
              const x = (i - (n - 1) / 2) * ribs;
              const r = ribs * 0.2;
              b.loft(up.map((t) => [[x - r, height(t) - 0.01, out(t)], [x, height(t) + r * 0.95, out(t)], [x + r, height(t) - 0.01, out(t)]] as V3[]), rib);
            }
          }
          // The gable on this end: a wall set back under a thick white edge and a row of tiles.
          b.group({ rot: [0, Math.PI / 2, 0] }, () => {
            const foot = gableLine[0][1] - 0.04;
            b.relief([[-gableLine[0][0], foot], ...gableLine.map(([x, y]) => [-x, y] as const), ...[...gableLine].reverse().slice(1).map(([x, y]) => [x, y] as const), [gableLine[0][0], foot]], 0.05, wallColor, { at: [0, 0, halfW - 0.05] });
            for (const s of [-1, 1]) {
              const run = gableLine.map(([x, y]) => [s * x, y, long] as const);
              b.tube(run.map(([x, y, z]) => [x * 0.98, y - ridge * 1.5, z - ridge * 0.4] as const), [ridge * 1.05, ridge * 1.05], edge, {}, 5, 2);
              b.tube([[run[0][0] * 1.06, run[0][1] + ridge * 0.5, long], ...run.slice(1)], [ridge * 1.2, ridge, ridge], dark, {}, 5, 2);
            }
            // The pendant where they meet.
            const y = height(1) - ridge * 3.4;
            b.ball(ridge * 1.5, dark, { at: [0, y, long - ridge * 0.2], scale: [1, 1.3, 0.5] }, 6);
          });
        });
      }
    }
    // The main ridge: a white course under dark tiles, rising a little to its ends.
    const y = height(1);
    const reach = Math.max(long, ridge * 0.6);
    if (reach > ridge * 2) b.box(reach * 2, ridge * 2.2, ridge * 1.5, edge, { at: [0, y - ridge * 0.6, 0] }, 0);
    b.tube([[-reach - ridge, y + ridge * 2.6, 0], [-reach * 0.7, y + ridge * 1.9, 0], [0, y + ridge * 1.8, 0], [reach * 0.7, y + ridge * 1.9, 0], [reach + ridge, y + ridge * 2.6, 0]], [ridge * 1.5, ridge * 1.2, ridge * 1.2, ridge * 1.2, ridge * 1.5], dark, {}, 6, 1);
  });
}
