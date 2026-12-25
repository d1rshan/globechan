/** Pieces the plants share: puffs of leaves, and the greens they come in. */
import type { Builder } from '../builder';

/** [sunny top, shaded underside] */
export type Tone = readonly [top: string, foot: string];

export const FRESH: Tone = ['#c3e8a2', '#7cc48f'];
export const GREEN: Tone = ['#a3dba0', '#62b088'];
export const DEEP: Tone = ['#86cc98', '#4b9a80'];

export type Puff = readonly [x: number, y: number, z: number, r: number, detail?: number];

/** A crown of overlapping puffs, each a little uneven in its own way, flatter below. */
export function puffs(b: Builder, [top, foot]: Tone, list: readonly Puff[], squash = 0.86): void {
  list.forEach(([x, y, z, r, detail], i) => b.blob(r, top, { at: [x, y, z], rot: [0, i * 1.9, 0], scale: [1, squash, 1] }, { foot, seed: i + 1, lump: 0.05, detail }));
}
