/** Pointed arches with real depth: a wall with an opening in it, and bands to trim them. */
import type { Builder, Pose } from '../builder';

/** From the right foot of a pointed arch, over its tip, to the left one. */
export function archLine(w: number, h: number, steps = 5): [number, number][] {
  const spring = Math.max(h * 0.25, h - w * 0.72);
  const half: [number, number][] = [[w / 2, 0]];
  for (let i = 0; i <= steps; i++) {
    // A quarter ellipse, pulled up to a soft point at the end.
    const a = (i / steps) * (Math.PI / 2);
    const lift = (i / steps) ** 4 * 0.14;
    half.push([(w / 2) * Math.cos(a), spring + (h - spring) * (Math.sin(a) * 0.86 + lift)]);
  }
  return [...half, ...half.slice(0, -1).reverse().map(([x, y]): [number, number] => [-x, y])];
}

/** The band around an arch, `t` wide, on the inside of w × h. */
export function archBand(b: Builder, w: number, h: number, t: number, depth: number, color: string, pose: Pose = {}, steps = 5): void {
  b.relief([...archLine(w, h, steps), ...archLine(w - 2 * t, h - 1.25 * t, steps).reverse()], depth, color, pose);
}

export interface Niche {
  /** The wall around it. */
  w: number;
  h: number;
  /** The opening, and how high its foot is. */
  arch: readonly [w: number, h: number];
  sill?: number;
  depth: number;
  wall: string;
  /** The band around the opening and the sides of the recess. */
  band: string;
  back: string;
  /** What its back lightens to at the foot, as if lit from the floor. */
  glow?: string;
  steps?: number;
}

/** A piece of wall with a pointed recess: its back is at z = 0 and its face at z = depth. */
export function niche(b: Builder, { w, h, arch: [aw, ah], sill = 0, depth, wall, band, back, glow, steps = 5 }: Niche, pose: Pose = {}): void {
  b.group(pose, () => {
    if (sill) b.box(w, sill, depth, wall, { at: [0, 0, depth / 2] }, 0);
    b.group({ at: [0, sill, 0] }, () => {
      const top = h - sill;
      b.relief([[-w / 2, 0], [-w / 2, top], [w / 2, top], [w / 2, 0], ...archLine(aw, ah, steps)], depth, wall);
      archBand(b, aw + 0.02, ah + 0.01, Math.min(0.13, aw * 0.1), depth + 0.04, band, {}, steps);
      b.group({ at: [0, 0, 0.03] }, () => b.relief(archLine(aw, ah, steps), 0, back, {}, glow));
    });
  });
}
