import type { Builder, Model } from '../builder';
import { C } from '../palette';
import { bunting } from '../parts/flags';

const GRASS = ['#aee0ad', '#c2eabb'];
const WILLOW = '#f1d3a1';
const WILLOW_DEEP = '#d9b178';
const BALL = '#e4695c';
const FIELD = 7.9;
/** The stands: from here to there around the far side, 0 being straight behind the field. */
const SPAN = 1.16;
const SEATS = [C.lilac, C.teal, C.butter];
const KITS = ['#ffffff', C.coral, C.butter, C.lilac, C.tangerine, C.leafLight];
const SKINS = ['#f3cfae', '#c99470', '#8f644e'];

/** On a circle around the field, `a` from straight behind it. */
const spot = (a: number, r: number) => [Math.sin(a) * r, -Math.cos(a) * r] as const;

/** A curved block between two radii. */
function curve(b: Builder, from: number, to: number, near: number, far: number, y: number, h: number, color: string, steps: number): void {
  const arc = (r: number) => Array.from({ length: steps + 1 }, (_, i) => spot(from + ((to - from) * i) / steps, r));
  b.prism([...arc(near), ...arc(far).reverse()], h, color, { at: [0, y, 0] });
}

/** A gate with a round top, `w` to each side. */
const gate = (w: number, h: number): [number, number][] => [[w, 0], ...[0, 1, 2, 3, 4, 5, 6].map((i): [number, number] => [w * Math.cos((i * Math.PI) / 6), h - w + w * Math.sin((i * Math.PI) / 6)]), [-w, 0]];

function stands(b: Builder): void {
  curve(b, -SPAN, SPAN, 8.45, 8.6, 0, 0.75, C.white, 18);
  // Three blocks, with stairs between them.
  const blocks = [[-SPAN, -0.44], [-0.36, 0.36], [0.44, SPAN]] as const;
  curve(b, -SPAN - 0.02, SPAN + 0.02, 8.6, 11.3, 0, 0.42, '#d9d8ea', 18);
  blocks.forEach(([from, to], k) => {
    for (let row = 0; row < 4; row++) {
      const near = 8.8 + row * 0.6;
      curve(b, from, to, near, 11.2, row ? row * 0.5 : 0.1, 0.62, row % 2 ? '#f7f3ea' : '#ebe6f3', 6);
      const n = 6 + (row >> 1);
      for (let i = 0; i < n; i++) {
        const a = from + ((i + 0.5) / n) * (to - from);
        const [x, z] = spot(a, near + 0.4);
        b.group({ at: [x, 0.62 + row * 0.5, z], rot: [0, -a, 0] }, () => {
          b.relief([[-0.25, 0], [-0.25, 0.4], [-0.17, 0.47], [0.17, 0.47], [0.25, 0.4], [0.25, 0]], 0.14, SEATS[k], { at: [0, 0, -0.22], rot: [-0.12, 0, 0] });
          // A fan here and there; some have their arms up.
          const who = (i * 7 + row * 5 + k * 3) % 9;
          if (who > 2) return;
          b.lathe([[0.2, 0.05], [0.13, 0.5]], KITS[(i + row * 2 + k) % KITS.length], { at: [0, 0, 0.05] }, 6);
          b.blob(0.17, SKINS[(i + row) % 3], { at: [0, 0.6, 0.05] }, { detail: 0, lump: 0 });
          if (who === 1) for (const s of [-1, 1]) b.box(0.08, 0.34, 0.08, SKINS[(i + row) % 3], { at: [s * 0.18, 0.36, 0.05], rot: [0, 0, -s * 0.5] }, 0);
        });
      }
    }
  });
  for (const a of [-0.4, 0.4]) for (let i = 0; i < 6; i++) curve(b, a - 0.04, a + 0.04, 8.65 + i * 0.4, 11.2, 0.1 + i * 0.34, 0.36, '#c9c7df', 1);
  curve(b, -SPAN - 0.02, SPAN + 0.02, 11.2, 11.42, 0, 4.1, '#efeaf4', 18);
  // The outside has its own colours, for whoever comes from behind.
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) * 0.265;
    const [x, z] = spot(a, 11.4);
    b.group({ at: [x, 0, z], rot: [0, Math.PI - a, 0] }, () => {
      b.relief(gate(0.85, 2.5), 0.1, i % 2 ? '#ffe3a3' : '#c6e9e2');
      b.relief(gate(0.6, 2.15), 0, i % 2 ? '#ffb066' : C.teal, { at: [0, 0, 0.11] }, i % 2 ? '#e58a3c' : C.tealDeep);
      // A band of points under the eaves.
      const teeth = 6;
      b.relief([[-1.5, 0.62], [1.5, 0.62], ...Array.from({ length: teeth * 2 + 1 }, (_, k): [number, number] => [1.5 - (k / teeth) * 1.5, k % 2 ? 0 : 0.3])], 0.08, i % 2 ? C.teal : '#ffb066', { at: [0, 3.05, -0.02] });
      b.box(0.5, 0.1, 0.5, C.stone, { at: [0, 0, 0.3], scale: [3.4, 1, 1] }, 0);
    });
  }
  curve(b, -SPAN - 0.02, SPAN + 0.02, 11.42, 11.56, 0, 0.34, '#f3b3a6', 18);
  // Between the gates: pillars, each with a big badge: a ball, or a wicket.
  for (let i = 0; i < 8; i++) {
    const a = (i - 3.5) * 0.265;
    const [x, z] = spot(a, 11.4);
    b.group({ at: [x, 0, z], rot: [0, Math.PI - a, 0] }, () => {
      b.box(0.5, 3.95, 0.24, C.white, { at: [0, 0, 0.02] }, 0).box(0.7, 0.2, 0.36, '#ffe3a3', { at: [0, 3.75, 0.02] }, 0).box(0.7, 0.42, 0.4, '#e7e2f0', { at: [0, 0, 0.02] }, 0);
      b.group({ at: [0, 2.2, 0.14] }, () => {
        const disc = (r: number, d: number, color: string, sides = 14) => b.cyl(r, r, d, color, { rot: [Math.PI / 2, 0, 0] }, sides);
        disc(0.6, 0.1, i % 2 ? C.lilac : C.coral);
        disc(0.5, 0.13, C.white);
        if (i % 2) {
          for (const s of [-0.18, 0, 0.18]) b.box(0.09, 0.56, 0.08, WILLOW_DEEP, { at: [s, -0.32, 0.15] }, 0);
          b.box(0.5, 0.08, 0.09, WILLOW, { at: [0, 0.25, 0.15] }, 0);
        } else {
          b.ball(0.36, BALL, { at: [0, 0, 0.12], scale: [1, 1, 0.5] }, 12);
          b.group({ at: [0, 0, 0.12], rot: [0, 0, 0.45] }, () => b.torus(0.355, 0.03, C.white, { rot: [0, Math.PI / 2, 0], scale: [0.5, 1, 1] }, Math.PI));
        }
      });
    });
  }

  // The roof: a curved sail in panels of two colours, on slim posts, its front edge tipped up.
  const panels = 10;
  for (let i = 0; i < panels; i++) {
    const [from, to] = [i, i + 1].map((k) => -SPAN - 0.05 + (k / panels) * (2 * SPAN + 0.1));
    const line = (a: number) =>
      [[8.5, 4.75], [9.6, 4.95], [10.7, 4.65], [11.75, 4]].map(([r, y]) => {
        const [x, z] = spot(a, r);
        return [x, y, z] as const;
      });
    b.loft([line(from), line((from + to) / 2), line(to)], i % 2 ? C.white : '#ffb871', {}, undefined, true);
  }
  for (let i = 0; i <= 5; i++) {
    const a = -SPAN + 0.03 + (i / 5) * (2 * SPAN - 0.06);
    const [x, z] = spot(a, 10.9);
    b.cyl(0.08, 0.1, 4.45, C.rockDeep, { at: [x, 0, z] }, 6);
  }
  for (let i = 0; i < 4; i++) {
    const [a, c] = [i, i + 1].map((k) => spot(-SPAN + (k / 4) * 2 * SPAN, 8.5));
    bunting(b, [a[0], 4.72, a[1]], [c[0], 4.72, c[1]], 9, 0.28, [C.coral, C.butter, C.teal, C.white, C.lilac], 0.4);
  }
}

function floodlight(b: Builder, a: number, r: number): void {
  const [x, z] = spot(a, r);
  b.group({ at: [x, 0, z], rot: [0, -a, 0] }, () => {
    b.cyl(0.34, 0.42, 0.4, C.rockDeep, {}, 8);
    for (const s of [-1, 1]) b.cyl(0.07, 0.11, 7.1, C.rock, { at: [s * 0.24, 0.2, 0], rot: [0, 0, s * 0.02] }, 6);
    for (let i = 1; i < 6; i++) b.box(0.5, 0.09, 0.09, C.rockDeep, { at: [0, i * 1.15, 0] }, 0);
    b.group({ at: [0, 7, 0.05], rot: [0.3, 0, 0] }, () => {
      b.box(1.95, 1.35, 0.24, '#5b6685', {}, 0.08);
      for (const u of [-0.6, 0, 0.6]) for (const v of [0.36, 0.98]) b.lathe([[0.27, 0], [0.24, 0.12], [0, 0.17]], '#fff3c4', { at: [u, v, 0.1], rot: [Math.PI / 2, 0, 0] }, 8, C.butter);
    });
  });
}

function wicket(b: Builder, z: number): void {
  b.group({ at: [0, 0.13, z] }, () => {
    for (const x of [-0.2, 0, 0.2]) b.cyl(0.06, 0.06, 1.15, WILLOW, { at: [x, 0, 0] }, 7).cyl(0.063, 0.063, 0.12, C.coral, { at: [x, 0.9, 0] }, 7);
    for (const x of [-0.1, 0.1]) b.box(0.2, 0.07, 0.08, WILLOW_DEEP, { at: [x, 1.15, 0] }, 0);
  });
  // The creases.
  const out = Math.sign(z);
  for (const [w, at] of [[1.9, z - out * 0.75], [1.9, z]]) b.box(w, 0.02, 0.09, C.white, { at: [0, 0.13, at] }, 0);
  for (const s of [-1, 1]) b.box(0.09, 0.02, 1, C.white, { at: [s * 0.72, 0.131, z - out * 0.15] }, 0);
}

/** A bat as tall as a tree and its ball: what tells you the game from far away. */
function giants(b: Builder): void {
  b.cyl(1.35, 1.5, 0.24, C.stone, {}, 18);
  b.group({ at: [-0.25, 0.2, -0.15], rot: [0.08, 0.32, 0.17], scale: 1.25 }, () => {
    b.box(1.15, 2.95, 0.34, WILLOW, {}, 0.16);
    // The ridge down its back, and tape at the toe.
    b.box(0.5, 2.7, 0.3, WILLOW_DEEP, { at: [0, 0.12, -0.17] }, 0.12);
    b.box(1.19, 0.34, 0.38, C.teal, { at: [0, 0.34, 0] }, 0.12).box(0.62, 0.95, 0.04, C.lilac, { at: [0, 1.45, 0.165] }, 0).box(0.36, 0.3, 0.03, C.white, { at: [0, 1.78, 0.18], rot: [0, 0, 0] }, 0);
    b.lathe([[0.42, 0], [0.24, 0.3], [0.17, 0.46]], WILLOW, { at: [0, 2.85, 0], scale: [1, 1, 0.55] }, 10);
    b.cyl(0.15, 0.16, 1.3, C.coral, { at: [0, 3.2, 0] }, 9).ball(0.2, C.coral, { at: [0, 4.5, 0], scale: [1, 0.6, 1] }, 9);
    for (let i = 0; i < 4; i++) b.cyl(0.175, 0.175, 0.07, '#f7b1a4', { at: [0, 3.42 + i * 0.28, 0] }, 9);
  });
  b.group({ at: [0.78, 0.86, 0.62], rot: [0.5, 0.3, 0.6], scale: 1.12 }, () => {
    b.ball(0.58, BALL, {}, 16);
    b.cyl(0.592, 0.592, 0.05, C.white, { at: [0, -0.025, 0] }, 20);
    for (const y of [-0.14, 0.1]) b.cyl(0.584, 0.584, 0.03, '#f8c8bf', { at: [0, y, 0] }, 20);
  });
}

export default {
  draw: (b) => {
    // The field, mown in stripes, inside its boundary rope.
    b.cyl(FIELD + 0.35, FIELD + 0.45, 0.05, '#98d3a0', {}, 40);
    const n = 9;
    for (let i = 0; i < n; i++) {
      const [x0, x1] = [i, i + 1].map((k) => Math.max(-0.999, Math.min(0.999, (k / n) * 2 - 1)) * FIELD);
      const edge = Array.from({ length: 5 }, (_, k) => x0 + ((x1 - x0) * k) / 4).map((x) => [x, Math.sqrt(FIELD ** 2 - x * x)] as const);
      b.prism([...edge.map(([x, z]) => [x, -z] as const), ...[...edge].reverse()], 0.08, GRASS[i % 2]);
    }
    b.lathe([[7.74, 0.07], [7.6, 0.21], [7.44, 0.07]], C.white, {}, 44);
    b.box(2.1, 0.05, 7.2, '#f3dfb4', { at: [0, 0.08, 0] }, 0);
    wicket(b, 2.8);
    wicket(b, -2.8);

    stands(b);
    for (const s of [-1, 1]) {
      floodlight(b, s * 1.36, 9.9);
      floodlight(b, s * 0.52, 12.1);
    }
    // The scoreboard, over the roof.
    b.group({ at: [0, 4.5, -10.9] }, () => {
      for (const x of [-1, 1]) b.box(0.18, 1, 0.18, C.rockDeep, { at: [x, 0, 0] }, 0);
      b.box(3.5, 1.7, 0.4, '#5b6685', { at: [0, 0.75, 0] }, 0.14).box(3.1, 1.3, 0.05, C.ink, { at: [0, 0.95, 0.19] }, 0);
      b.digits('100', 0.85, C.butter, { at: [0, 1.12, 0.24] });
      b.box(3.5, 0.18, 0.5, C.tangerine, { at: [0, 2.42, 0] }, 0.06);
    });
    b.group({ at: [-4.6, 0.06, 3.6] }, () => giants(b));
  },
  // The field is open: only the stands, the floodlights, the giants and the stumps are solid.
  solid: [
    ...[-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map((k) => ({ x: Math.sin(k * 0.215) * 10, z: -Math.cos(k * 0.215) * 10, r: 1.55 })),
    ...[-1.36, 1.36].map((a) => ({ x: Math.sin(a) * 9.9, z: -Math.cos(a) * 9.9, r: 0.45 })),
    { x: -4.6, z: 3.6, r: 1.45 },
    { z: 2.8, r: 0.3 },
    { z: -2.8, r: 0.3 },
  ],
} satisfies Model;
