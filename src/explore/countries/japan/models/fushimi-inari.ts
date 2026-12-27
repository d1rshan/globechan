import type { Builder, Footprint, Model, Pose } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { GREEN, puffs } from '../../../kit/parts/nature';

const RED = '#f4794f';
const LIT = '#ff9468';
const LOW = '#dd6444';
const BLACK = '#454860';
const FOX = '#fffaf0';
const FOX_LOW = '#e6dbe0';
const BIB = '#e8604c';
const STONE = '#ddd6ca';
const STONE_LOW = '#c3bbb4';

/**
 * The path: from the great gate into the tunnel, bending more and more to its right (our left is -x). Only so
 * much that the camera, 10 to 12 behind a player and following late, stays between the posts too.
 */
const STEP = 0.92;
const GATES = 9;
const PATH = (() => {
  let [x, z, a] = [-1, 3.05, 0];
  const all: { x: number; z: number; a: number }[] = [];
  for (let i = 0; i < GATES; i++) {
    all.push({ x, z, a });
    a -= 0.006 + i * 0.006;
    x -= Math.sin(a) * STEP;
    z -= Math.cos(a) * STEP;
  }
  return all;
})();
/** Half the space between a gate's posts. */
const HALF = 2.35;
/** The camera is 3.5 up behind a walker and 3.9 behind a moped: every beam's underside is clear above that. */
const CLEAR = 4.6;
const beside = ({ x, z, a }: { x: number; z: number; a: number }, out: number) => [x + Math.cos(a) * out, z - Math.sin(a) * out] as const;

/** A torii: two posts with black feet, and two beams, the top one curling up at its ends. */
function torii(b: Builder, w: number, h: number, r: number, sides: number, pose: Pose, small = true, low = h * 0.75): void {
  const lean = small ? 0 : 0.045;
  b.group(pose, () => {
    for (const s of [-1, 1]) {
      b.group({ at: [(s * w) / 2, 0, 0], rot: [0, 0, s * lean] }, () => {
        b.lathe([[r, 0], [r * 0.9, h * 0.93]], RED, {}, sides);
        b.cyl(r * 1.13, r * 1.2, h * 0.15, BLACK, {}, sides);
      });
    }
    const [half, t] = [w / 2 + r * (small ? 2.6 : 3.7), r * 1.35];
    const inside = w / 2 - lean * h * 0.8;
    // The lower beam goes through the posts, with wedges.
    b.box((inside + r * (small ? 2 : 3)) * 2, t * 1.15, r * 0.95, LIT, { at: [0, low, 0] }, small ? 0 : 0.05);
    const line = (y: number, z: number, long: number) => (small ? [-1, -0.5, 0.5, 1] : [-1, -0.82, -0.6, -0.3, 0.3, 0.6, 0.82, 1]).map((u) => [u * long, y + Math.abs(u) ** 2.6 * r * (small ? 0.5 : 1.5), z] as const);
    const beam = (y: number, tall: number, deep: number, long: number, color: string) => {
      const [f, k, up, back] = [line(y, deep, long), line(y, -deep, long), line(y + tall, deep, long * 1.02), line(y + tall, -deep, long * 1.02)];
      b.loft([f, up], color).loft([up, back], color).loft([back, k], color).loft([k, f], color);
      for (const e of [0, f.length - 1]) b.sheet([f[e], up[e], back[e], k[e]], color, [e ? 1 : -1, 0, 0]);
    };
    beam(h * 0.9, t * 0.95, r * 0.8, half * 0.95, RED);
    beam(h * 0.9 + t * 0.95, t * 0.62, r * 1.15, half, BLACK);
    if (small) return;
    b.box(r * 1.5, h * 0.91 - low, r * 0.7, RED, { at: [0, low, 0] }, 0);
    for (const s of [-1, 1]) for (const z of [-1, 1]) b.box(r * 0.8, r * 0.35, r * 0.5, LOW, { at: [s * (inside + r * 0.2), low + t * 1.1, z * r * 0.3] }, 0);
  });
}

/** A sitting stone fox, white, with a red bib and something precious in its mouth. */
function fox(b: Builder, holds: 'key' | 'jewel', pose: Pose): void {
  b.group(pose, () => {
    // Haunches, a proud chest, straight forelegs.
    b.lathe([[0, 0], [0.4, 0.02], [0.47, 0.22], [0.4, 0.55], [0.29, 0.9], [0.2, 1.15], [0, 1.22]], FOX, { at: [0, 0, -0.08], rot: [0.12, 0, 0], scale: [0.88, 1, 1] }, 12, FOX_LOW);
    for (const s of [-1, 1]) {
      b.ball(0.28, FOX, { at: [s * 0.27, 0.27, -0.06], scale: [0.62, 1, 1.15] }, 9);
      b.tube([[s * 0.17, 0.75, 0.2], [s * 0.17, 0.35, 0.32], [s * 0.17, 0.04, 0.34]], [0.13, 0.1, 0.085], FOX, {}, 7, 1, FOX_LOW);
      b.ball(0.12, FOX, { at: [s * 0.17, 0.07, 0.4], scale: [0.95, 0.6, 1.3] }, 6);
      b.ball(0.12, FOX, { at: [s * 0.32, 0.07, 0.3], scale: [0.9, 0.55, 1.4] }, 6);
    }
    // The bib, tied behind.
    b.lathe([[0.4, 0], [0.39, 0.07], [0.24, 0.38], [0.2, 0.4]], BIB, { at: [0, 0.75, 0.06], rot: [0.2, 0, 0], scale: [0.86, 1, 0.95] }, 12, '#cf4c40');
    b.lathe([[0.2, 0], [0.265, 0.02], [0.265, 0.08], [0.2, 0.1]], '#ffd9cc', { at: [0, 1.11, 0.09], rot: [0.2, 0, 0] }, 11);
    b.ball(0.07, C.gold, { at: [0, 1.07, 0.32] }, 7);
    // Head: wide cheeks, a neat pointed nose, tall ears.
    b.group({ at: [0, 1.4, 0.13] }, () => {
      b.ball(0.33, FOX, { scale: [1.02, 0.86, 0.92] }, 10);
      for (const s of [-1, 1]) b.ball(0.17, FOX, { at: [s * 0.2, -0.09, 0.1], scale: [1.05, 0.75, 0.9] }, 8);
      b.lathe([[0.19, 0], [0.13, 0.18], [0.06, 0.34], [0, 0.36]], FOX, { at: [0, -0.09, 0.18], rot: [Math.PI / 2 + 0.12, 0, 0], scale: [1, 1, 0.8] }, 9);
      b.ball(0.05, C.ink, { at: [0, -0.09, 0.54], scale: [1.15, 0.85, 0.8] }, 7);
      for (const s of [-1, 1]) {
        // Calm, closed eyes: a curve each.
        b.tube([[s * 0.08, 0.015, 0.315], [s * 0.15, 0.06, 0.29], [s * 0.23, 0.03, 0.245]], [0.013, 0.026, 0.013], C.ink, {}, 4, 2);
        b.cone(0.14, 0.42, FOX, { at: [s * 0.19, 0.17, -0.02], rot: [-0.08, 0, -s * 0.2], scale: [1, 1, 0.55] }, 8);
        b.cone(0.085, 0.29, '#f2a08e', { at: [s * 0.19, 0.2, 0.045], rot: [-0.05, 0, -s * 0.2], scale: [1, 1, 0.4] }, 6);
      }
      if (holds === 'jewel') b.lathe([[0, 0], [0.1, 0.05], [0.115, 0.12], [0.06, 0.2], [0, 0.27]], C.gold, { at: [0, -0.33, 0.42] }, 9);
      else {
        b.tube([[-0.3, -0.21, 0.4], [0.24, -0.21, 0.4]], [0.034, 0.034], C.gold, {}, 6, 1);
        b.torus(0.085, 0.032, C.gold, { at: [0.32, -0.21, 0.4] });
        for (const x of [-0.27, -0.17]) b.box(0.05, 0.14, 0.05, C.gold, { at: [x, -0.33, 0.4] }, 0);
      }
    });
    // A great soft tail, held up behind.
    b.tube([[0, 0.12, -0.42], [0.02, 0.32, -0.72], [0, 0.85, -0.78], [0, 1.3, -0.6], [0, 1.52, -0.62]], [0.1, 0.21, 0.25, 0.15, 0], FOX, {}, 7, 2, FOX_LOW);
  });
}

function plinth(b: Builder, pose: Pose, holds: 'key' | 'jewel', turn: number): void {
  b.group(pose, () => {
    b.box(1.75, 0.3, 1.85, STONE_LOW, {}, 0.05).box(1.4, 0.5, 1.5, STONE, { at: [0, 0.28, 0] }, 0.05).box(1.6, 0.16, 1.7, '#ebe5da', { at: [0, 0.76, 0] }, 0.05);
    // A panel, and moss that has crept up.
    b.box(0.9, 0.24, 0.06, STONE_LOW, { at: [0, 0.4, 0.74] }, 0);
    for (const [x, z, r] of [[0.7, 0.78, 0.2], [-0.6, -0.8, 0.24], [0.8, -0.3, 0.17]]) b.blob(r, '#a9d99f', { at: [x, 0.3, z], scale: [1.2, 0.45, 1] }, { detail: 0, foot: '#7fc08f' });
    fox(b, holds, { at: [0, 0.9, 0.02], rot: [0, turn, 0], scale: 1.12 });
  });
}

/** An iron lantern with paper sides, on a hook. */
function lantern(b: Builder, pose: Pose): void {
  b.group(pose, () => {
    b.cyl(0.025, 0.025, 0.36, BLACK, { at: [0, 0.5, 0] }, 5);
    b.cyl(0.24, 0.2, 0.42, '#fff0c4', {}, 6).cyl(0.27, 0.22, 0.07, BLACK, { at: [0, -0.06, 0] }, 6);
    b.lathe([[0.42, 0], [0.4, 0.05], [0.16, 0.17], [0, 0.24]], BLACK, { at: [0, 0.4, 0] }, 6);
    b.ring(6, 0.225, () => b.box(0.04, 0.42, 0.04, BLACK, {}, 0), Math.PI / 6);
  });
}

const BIG = { x: -1, z: 4.35 };
const FOXES = [{ x: -4.1, z: 5.35 }, { x: 2.1, z: 5.35 }];

export default {
  draw: (b) => {
    // Paving: big flat stones, a course to each gate. Every other one a hair lower, as they overlap in the bend.
    const course = (x: number, z: number, a: number, i: number, long: number) =>
      b.group({ at: [x, 0, z], rot: [0, a, 0] }, () => {
        const cut = i % 2 ? [-1.75, -0.4, 0.75, 1.75] : [-1.75, -0.85, 0.35, 1.75];
        for (let k = 0; k < 3; k++) b.box(cut[k + 1] - cut[k] - 0.07, i % 2 ? 0.055 : 0.07, long - 0.07, ['#e6dfd3', '#d6cec4', '#ded6c9'][(i + k) % 3], { at: [(cut[k] + cut[k + 1]) / 2, 0, 0] }, 0);
      });
    for (let i = 0; i < 3; i++) course(-1, 6 - i * 0.98, 0, i, 0.98);
    PATH.forEach((p, i) => course(...[...beside(p, 0), p.a] as [number, number, number], i + 1, STEP));

    torii(b, 5.7, 6.5, 0.4, 14, { at: [BIG.x, 0, BIG.z] }, false, CLEAR + 0.2);
    for (const s of [-1, 1]) b.cyl(0.6, 0.68, 0.16, STONE, { at: [BIG.x + s * 2.85, 0, BIG.z] }, 12);

    PATH.forEach((p, i) => {
      b.group({ at: [p.x, 0, p.z], rot: [0, p.a, 0] }, () => {
        // No two quite the same height.
        torii(b, HALF * 2 + 0.48, 5.55 + (i % 3) * 0.08, 0.25, 8, {}, true, CLEAR + (i % 3) * 0.05);
        // Who gave it is written down the posts: only strokes here.
        for (const s of [-1, 1]) {
          for (const side of i % 3 ? [-1] : [1, -1]) {
            const long = [0.14, 0.2, 0.1, 0.17, 0.12];
            for (let k = 0; k < 5; k++) {
              const [x, y, z, w, h] = [s * (HALF + 0.24), 3.7 - k * 0.44, side * 0.252, 0.065 + ((k + i) % 2) * 0.035, long[(k + i) % 5] * 1.5];
              b.sheet([[x - w, y, z], [x + w, y, z], [x + w, y + h, z], [x - w, y + h, z]], BLACK, [0, 0, side]);
            }
          }
        }
      });
    });
    // Outside the posts, out of the walkers' way.
    lantern(b, { at: [BIG.x + 3.75, CLEAR - 0.62, BIG.z], scale: 0.95 });

    // Mossy banks along both sides, with ferns, stones and bushes.
    for (const s of [-1, 1]) {
      const at = (i: number) => PATH[Math.min(GATES - 1, Math.max(0, i))];
      const n = GATES + 1;
      const lines = [[2.65, 0.02], [2.8, 0.3], [3.15, 0.42], [3.6, 0.28], [3.85, 0]].map(([out, y]) =>
        Array.from({ length: n }, (_, i) => {
          const p = at(i);
          const end = i === GATES ? 0.45 : 0;
          const taper = i === 0 || i === GATES ? 0.05 : 1;
          const [x, z] = beside(p, s * (3.1 + (out - 3.1) * (taper < 1 ? 0.5 : 0.9 + 0.14 * Math.sin(i * 2.3 + s))));
          return [x - Math.sin(p.a) * end, y * taper * (1 + 0.25 * Math.sin(i * 1.7)), z - Math.cos(p.a) * end] as const;
        })
      );
      b.loft(s < 0 ? lines : lines.reverse(), '#a9d99f', {}, '#83c593');
      for (let i = 1; i < GATES; i += 2) {
        const [x, z] = beside(at(i), s * 3.15);
        if (i % 4 === 1) for (let k = 0; k < 4; k++) b.leaf(0.75, 0.24, '#a3dba0', { at: [x, 0.36, z] }, { turn: k * 1.57 + i, lift: 0.95, droop: 1.2, steps: 2, foot: '#62b088' });
        else b.blob(0.3, STONE, { at: [x, 0.42, z], scale: [1.2, 0.75, 1] }, { detail: 0, foot: STONE_LOW, seed: i });
      }
      const [x, z] = beside(at(s < 0 ? 5 : 6), s * 3.45);
      puffs(b, GREEN, [[x, 0.8, z, 0.72], [x + 0.55, 0.62, z + 0.6, 0.5, 0]]);
    }

    FOXES.forEach(({ x, z }, i) => plinth(b, { at: [x, 0, z] }, i ? 'jewel' : 'key', i ? -0.3 : 0.3));
    // Little torii left as wishes.
    for (const [x, z, h, a] of [[1.72, 6.42, 0.95, -0.12], [2.42, 6.45, 0.72, 0.14], [-4.55, 6.42, 0.85, 0.1]] as const) torii(b, h * 0.6, h, 0.05, 5, { at: [x, 0, z], rot: [-0.12, a, 0] });
  },
  // Only the posts and what's beside them: the tunnel can be walked through. All under 0.9, or the camera would shy away from them.
  solid: [
    ...[-1, 1].map((s): Footprint => ({ x: BIG.x + s * 2.85, z: BIG.z, r: 0.6 })),
    ...FOXES.map(({ x, z }): Footprint => ({ x, z, r: 0.89 })),
    ...PATH.flatMap((p) => [-1, 1].map((s): Footprint => {
      const [x, z] = beside(p, s * 2.9);
      return { x, z, r: 0.75 };
    })),
  ],
} satisfies Model;
