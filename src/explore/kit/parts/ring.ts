/** A plain ring, for far fewer triangles than Builder.torus: life rings, coils of rope, craters. */
import type { Builder, Pose } from '../builder';

/** Lies flat on `at`, its hole pointing up. */
export function hoopRing(b: Builder, r: number, tube: number, color: string, pose: Pose = {}, sides = 14): void {
  b.lathe([[r, -tube], [r + tube, 0], [r, tube], [r - tube, 0], [r, -tube]], color, pose, sides);
}
