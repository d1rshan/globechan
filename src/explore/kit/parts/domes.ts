/** Onion domes and the little pavilions they sit on. */
import { smooth } from '../../geometry';
import type { Builder, Pose } from '../builder';
import { C } from '../palette';

/** A gold finial: beads on a stem. `s` is about its height. */
export function finial(b: Builder, s: number, pose: Pose = {}, color: string = C.gold, sides = 8): void {
  b.lathe(
    [[0.15, 0], [0.05, 0.14], [0.15, 0.28], [0.15, 0.36], [0.05, 0.5], [0.1, 0.6], [0.04, 0.7], [0, 1]].map(([r, y]) => [r * s, y * s] as const),
    color,
    pose,
    sides
  );
}

/** A chunky little bud, for where a finial is too much. */
export function bud(b: Builder, r: number, color: string, pose: Pose = {}): void {
  b.lathe([[0.4, 0], [1, 0.5], [0.85, 1.1], [0.3, 1.7], [0, 2.3]].map(([x, y]) => [x * r, y * r] as const), color, pose, 6);
}

/** A smooth onion dome of radius r, about 1.85 r tall, without its finial. */
export function onion(b: Builder, r: number, color: string, pose: Pose = {}, sides = 16, steps = 1, foot?: string): void {
  const line = smooth([[0.8, 0], [0.95, 0.22], [1, 0.55], [0.93, 0.92], [0.72, 1.25], [0.42, 1.52], [0.17, 1.7], [0.05, 1.85], [0, 1.86]], false, steps);
  b.lathe(line.map(([x, y]) => [Math.max(0, x) * r, y * r] as const), color, pose, sides, foot);
}

export interface Chhatri {
  dome: string;
  post: string;
  /** The dome's colour at its foot. */
  shade?: string;
  /** The eave's and the base's. */
  trim: string;
  posts?: number;
  sides?: number;
}

/** A domed pavilion on slim posts, about 3.6 r tall with its finial. */
export function chhatri(b: Builder, r: number, { dome, post, trim, shade, posts = 6, sides = 12 }: Chhatri, pose: Pose = {}): void {
  b.group(pose, () => {
    b.cyl(r * 0.98, r * 1.05, r * 0.14, trim, {}, sides);
    b.ring(posts, r * 0.78, () => b.lathe([[r * 0.12, r * 0.1], [r * 0.1, r * 1.1]], post, {}, 5), Math.PI / posts);
    // The lintel, then a wide sloping eave.
    b.lathe([[0, 1], [0.92, 1], [1.24, 1.1], [1.24, 1.19], [0.84, 1.36], [0.84, 1.48]].map(([x, y]) => [x * r, y * r] as const), trim, {}, sides);
    onion(b, r * 0.86, dome, { at: [0, r * 1.46, 0] }, sides, 1, shade);
    finial(b, r * 0.72, { at: [0, r * 2.98, 0] }, C.gold, 5);
  });
}
