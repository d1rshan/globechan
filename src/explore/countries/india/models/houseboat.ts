import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';
import { archBand, archLine } from '../../../kit/parts/arches';
import { fair, hull, widthAt, type Rib } from '../../../kit/parts/hull';
import { hoopRing } from '../../../kit/parts/ring';

const HULL = '#7d5e52';
const HULL_DEEP = '#5f463f';
const RIM = '#c99a6c';
const MAT = ['#e8c78e', '#dfba7d'];
const MAT_DEEP = '#c4975c';
const ROPE = '#f3e2b8';
/** The deck, above the water. */
const DECK = 0.92;

/** Low in the middle, its ends swept up. */
const RIBS: readonly Rib[] = fair([
  { z: -5.1, w: 0.12, top: 1.95, keel: 1.1 },
  { z: -4.6, w: 0.62, top: 1.42, keel: 0.3 },
  { z: -3.4, w: 1.32, top: 1.1, keel: -0.18 },
  { z: -2, w: 1.6, top: 1, keel: -0.2 },
  { z: 0, w: 1.7, top: 0.98, keel: -0.2 },
  { z: 2, w: 1.6, top: 1, keel: -0.2 },
  { z: 3.4, w: 1.28, top: 1.13, keel: -0.18 },
  { z: 4.6, w: 0.66, top: 1.55, keel: 0.25 },
  { z: 5.3, w: 0.14, top: 2.2, keel: 1.1 },
]);

function boat(b: Builder): void {
  hull(b, RIBS, HULL, HULL_DEEP);
  const line = RIBS.filter((_, i) => i % 2 === 0);
  for (const s of [-1, 1]) {
    b.tube(line.map((r) => [s * r.w, r.top + 0.03, r.z] as const), [0.1], RIM, {}, 6, 2);
    b.tube(line.map((r) => [s * (r.w + 0.03), r.top - 0.36, r.z] as const), [0.05], ROPE, {}, 4, 2);
  }
  const side = line.slice(1, -1).map((r) => [widthAt(r, DECK - 0.02) - 0.03, r.z] as const);
  b.prism([...side, ...[...side].reverse().map(([x, z]) => [-x, z] as const)], 0.14, C.wood, { at: [0, DECK - 0.14, 0] });
  // The curled stem and stern, with a brass cap: what tells this boat apart.
  b.tube([[0, 0.05, 4.3], [0, 0.65, 4.95], [0, 1.6, 5.35], [0, 2.45, 5.45], [0, 2.85, 5.2]], [0.16, 0.2, 0.2, 0.16, 0.1], HULL_DEEP, {}, 7, 2);
  b.tube([[0, 0.1, -4.1], [0, 0.7, -4.8], [0, 1.5, -5.15], [0, 2.15, -5.15]], [0.16, 0.19, 0.18, 0.1], HULL_DEEP, {}, 7, 2);
  b.ball(0.17, C.gold, { at: [0, 2.86, 5.17] }, 8).ball(0.14, C.gold, { at: [0, 2.2, -5.15] }, 8);
  for (const y of [1.35, 1.6]) hoopRing(b, 0.2, 0.06, ROPE, { at: [0, y, 5.3 + (y - 1.35) * 0.2] }, 10);
}

/** A round, slightly boxy hoop from foot to foot, `w` to each side. */
const hoop = (w: number, h: number, steps = 12): [number, number][] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * Math.PI;
    const soft = (v: number) => Math.sign(v) * Math.abs(v) ** 0.72;
    return [w * soft(Math.cos(a)), h * soft(Math.sin(a))];
  });

/** A round thatch from one z to another, in overlapping courses of woven mat, open underneath. */
function thatch(b: Builder, from: number, to: number, w: number, h: number, lift: number, tone: number): void {
  const n = Math.round((to - from) / 0.38);
  const d = (to - from) / n;
  for (let i = 0; i < n; i++) {
    const out = i % 2 ? 0 : 0.045;
    const line = [...hoop(w + out, h + out), ...hoop(w - 0.12, h - 0.12).reverse()];
    b.group({ at: [0, DECK + lift, from + i * d] }, () => {
      b.relief(line, d, MAT[(i + tone) % 2], {}, MAT_DEEP);
      // Its far end, which `relief` leaves open.
      if (!i) b.relief(line, 0, MAT[1], { rot: [0, Math.PI, 0] }, MAT_DEEP);
    });
  }
}

function cabin(b: Builder): void {
  // The house: woven walls under arched mats, each a little over the next.
  thatch(b, -3.75, -2.2, 1.42, 2.1, 0, 1);
  thatch(b, -2.35, -0.4, 1.52, 2.32, 0, 0);
  thatch(b, -0.55, 1.15, 1.46, 2.2, 0, 1);
  // Bamboo hoops where they meet.
  for (const [z, w, h] of [[-3.72, 1.5, 2.17], [-2.28, 1.59, 2.4], [-0.47, 1.59, 2.4], [1.12, 1.54, 2.28]] as const) b.tube(hoop(w, h, 8).map(([x, y]) => [x, DECK + y, z] as const), [0.075], RIM, {}, 5, 1);
  // Ends, with a door to the front deck and a window behind.
  b.relief(hoop(1.38, 2.1), 0.06, '#f7e3bb', { at: [0, DECK, 0.95] });
  archBand(b, 1.15, 1.62, 0.12, 0.08, RIM, { at: [0, DECK, 1.01] }, 4);
  b.relief(archLine(0.95, 1.48, 4), 0.02, '#c5765c', { at: [0, DECK, 1.01] }, '#a85f4b');
  b.ball(0.05, C.gold, { at: [0.3, DECK + 0.7, 1.06] }, 5);
  b.relief(hoop(1.34, 2), 0.06, '#f7e3bb', { at: [0, DECK, -3.6], rot: [0, Math.PI, 0] });
  b.cyl(0.42, 0.42, 0.1, RIM, { at: [0, DECK + 1.15, -3.62], rot: [-Math.PI / 2, 0, 0] }, 12).cyl(0.32, 0.32, 0.04, '#ffdc9a', { at: [0, DECK + 1.15, -3.7], rot: [-Math.PI / 2, 0, 0] }, 12);
  // Windows along both sides, standing out from the curve like dormers, with little shutters open.
  for (const s of [-1, 1])
    for (const z of [-3.05, -1.4, 0.35])
      b.group({ at: [s * 1.36, DECK + 0.42, z], rot: [0, (s * Math.PI) / 2, 0] }, () => {
        b.relief(archLine(0.98, 1.2, 4), 0.24, RIM);
        b.relief(archLine(0.74, 1.02, 4), 0, '#ffe9b0', { at: [0, 0.06, 0.25] }, '#ffc978');
        b.box(0.05, 0.92, 0.04, RIM, { at: [0, 0.06, 0.25] }, 0).box(0.7, 0.05, 0.04, RIM, { at: [0, 0.48, 0.25] }, 0);
        b.box(1.05, 0.09, 0.34, C.wood, { at: [0, -0.06, 0.15] }, 0);
        // A window box of flowers.
        b.ball(0.13, C.leaf, { at: [0, 0.1, 0.3], scale: [3.7, 1, 0.9] }, 7);
        for (const x of [-0.32, 0, 0.32]) b.blob(0.09, x ? C.coral : C.butter, { at: [x, 0.2, 0.36] }, { detail: 0, lump: 0 });
      });
  // A raised second roof along the top, for the breeze.
  const cap = [[-0.62, 0], [-0.5, 0.2], [0, 0.36], [0.5, 0.2], [0.62, 0], [0.5, 0.06], [0, 0.2], [-0.5, 0.06]] as const;
  b.box(0.7, 0.3, 2.5, '#b58a5a', { at: [0, DECK + 2.12, -1.1] }, 0);
  b.group({ at: [0, DECK + 2.36, -2.6] }, () => b.relief(cap, 3, MAT[0], {}, MAT_DEEP).relief(cap, 0, MAT[0], { rot: [0, Math.PI, 0] }, MAT_DEEP));
}

function frontDeck(b: Builder): void {
  // The verandah roof juts out over the deck, turned up at the front like a hat's brim.
  for (const x of [-1.22, 1.22]) b.cyl(0.07, 0.08, 1.75, RIM, { at: [x, DECK, 3.05] }, 6);
  b.group({ at: [0, 0, 1.1], rot: [-0.07, 0, 0] }, () => thatch(b, 0, 2.25, 1.5, 0.95, 1.38, 0));
  b.tube(hoop(1.56, 1, 8).map(([x, y]) => [x, DECK + 1.53 + y, 3.33] as const), [0.085], RIM, {}, 5, 1);

  // Two cane chairs and a table with a coconut.
  for (const s of [-1, 1])
    b.group({ at: [s * 0.68, DECK, 2], rot: [0, -s * 0.35, 0] }, () => {
      b.box(0.62, 0.34, 0.58, C.wood, {}, 0.06).box(0.52, 0.12, 0.5, s > 0 ? C.teal : C.coral, { at: [0, 0.32, 0.02] }, 0.05);
      b.box(0.62, 0.66, 0.12, C.wood, { at: [0, 0.3, -0.27], rot: [-0.18, 0, 0] }, 0.05);
    });
  b.cyl(0.26, 0.2, 0.34, RIM, { at: [0, DECK, 2.75] }, 8).cyl(0.3, 0.3, 0.05, C.stone, { at: [0, DECK + 0.33, 2.75] }, 10);
  b.blob(0.13, C.leafLight, { at: [0.04, DECK + 0.5, 2.75] }).cyl(0.012, 0.012, 0.26, C.coral, { at: [0.07, DECK + 0.55, 2.75], rot: [0, 0, -0.3] }, 4);

  // The railing.
  for (const s of [-1, 1]) {
    const rail = [[1.52, 1.25], [1.42, 2.4], [1.12, 3.45], [0.66, 4.2]] as const;
    b.tube(rail.map(([x, z], i) => [s * x, DECK + 0.62 + i * 0.05, z] as const), [0.05], RIM, {}, 5, 2);
    for (const [x, z] of [[1.47, 1.8], [1.42, 2.4], [1.28, 2.95], [1.12, 3.45], [0.9, 3.85], [0.66, 4.2]]) b.cyl(0.035, 0.04, 0.72, C.wood, { at: [s * x, DECK, z] }, 5);
    // A lantern at each corner of the roof.
    b.group({ at: [s * 1.32, DECK + 1.02, 3.36] }, () => {
      b.cyl(0.015, 0.015, 0.36, HULL_DEEP, { at: [0, 0.3, 0] }, 4);
      b.lathe([[0.05, 0], [0.13, 0.05], [0.15, 0.18], [0.09, 0.3]], '#ffdf8a', {}, 7, '#ffc25e').cone(0.15, 0.1, C.gold, { at: [0, 0.28, 0] }, 7);
    });
  }
  // A potted palm, and rope coiled ready on the bow.
  b.lathe([[0, 0], [0.17, 0], [0.24, 0.3], [0, 0.3]], C.terracotta, { at: [-0.95, DECK, 3.15] }, 8);
  b.group({ at: [-0.95, DECK + 0.28, 3.15] }, () => b.ring(6, 0.02, (i) => b.leaf(0.62, 0.2, i % 2 ? C.leaf : C.leafDeep, { rot: [-1 - (i % 3) * 0.12, 0, 0] }, { droop: 1.3, steps: 2 })));
  for (const y of [0, 0.09]) hoopRing(b, 0.24 - y * 0.4, 0.07, ROPE, { at: [0.12, DECK + 0.06 + y, 3.85] }, 10);
}

export default {
  draw: (b) => {
    // Afloat: the sea is at y = -1.3, so the hull starts under that.
    b.group({ at: [0, -1.4, 0], scale: [1, 1, 0.98] }, () => {
      boat(b);
      cabin(b);
      frontDeck(b);
      // Life rings on its sides.
      for (const s of [-1, 1])
        for (const z of [-2.2, 1.6]) hoopRing(b, 0.25, 0.1, z > 0 ? C.white : C.tangerine, { at: [s * 1.74, 0.6, z], rot: [0, 0, Math.PI / 2] });
      b.blob(0.3, C.leaf, { at: [0.45, DECK + 0.3, -4.05] }, { foot: C.leafDeep }).blob(0.22, C.leafLight, { at: [-0.3, DECK + 0.22, -4.15] }, { foot: C.leaf, seed: 2 });
    });
  },
  solid: { w: 3.7, d: 10.2 },
} satisfies Model;
