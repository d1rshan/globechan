import type { Builder, Footprint, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const honey = '#ecc686';
const pale = '#f7deaa';
const warm = '#d8a86a';

type P = [number, number];

/** A flat shape with a front and a back, so you can walk round it and look through the arches. */
function wall(b: Builder, outline: readonly P[], d: number, color: string, x: number): void {
  for (const turn of [0, Math.PI]) b.group({ at: [x, 0, 0], rot: [0, turn, 0] }, () => void b.relief(outline, d / 2, color));
}

const arc = (r: number, y: number, n: number): P[] => Array.from({ length: n + 1 }, (_, i) => [-Math.cos((i / n) * Math.PI) * r, y + Math.sin((i / n) * Math.PI) * r]);

/** A row of round arches on piers: from y0 up to y1, bays of these widths, centred. */
function tier(b: Builder, bays: readonly number[], y0: number, y1: number, pier: number, d: number, seg: number, rings: boolean): number[] {
  const total = bays.reduce((a, w) => a + w, 0);
  const edges = [-total / 2];
  for (const w of bays) edges.push(edges[edges.length - 1] + w);
  const top = y1 - y0;
  bays.forEach((w, i) => {
    const x = (edges[i] + edges[i + 1]) / 2;
    const r = (w - pier) / 2;
    const spring = y1 - r - (rings ? 0.42 : 0.2);
    wall(b, [[-w / 2, spring], ...arc(r, spring, seg), [w / 2, spring], [w / 2, y1], [-w / 2, y1]], d, i % 2 ? honey : '#e8c07e', x);
    // The ring of wedge stones round the opening, standing proud on both faces.
    if (rings) wall(b, [...arc(r + 0.24, spring, seg), ...arc(r, spring, seg).reverse()], d + 0.12, pale, x);
  });
  const r0 = bays.map((w) => (w - pier) / 2);
  edges.forEach((x, i) => {
    // The pier reaches up to the higher of its two arches' springing.
    const spring = y1 - Math.min(r0[i - 1] ?? r0[i], r0[i] ?? r0[i - 1]) - (rings ? 0.42 : 0.2);
    b.box(pier, spring - y0, d + 0.06, i % 2 ? warm : honey, { at: [x, y0, 0] }, 0);
    if (rings) b.box(pier + 0.22, 0.14, d + 0.3, pale, { at: [x, spring - 0.14, 0] }, 0);
    if (i === 0 || i === bays.length) b.box(pier / 2, y0 + top - spring, d + 0.04, warm, { at: [x + (i ? 1 : -1) * (pier / 4), spring, 0] }, 0);
  });
  return edges;
}

/** A ledge along the top of a tier, in blocks of two tones. */
function ledge(b: Builder, w: number, y: number, d: number): void {
  const n = Math.round(w / 1.5);
  for (let i = 0; i < n; i++) b.box(w / n - 0.02, 0.24, d + (i % 2) * 0.04, i % 2 ? pale : '#f1d298', { at: [(i + 0.5) * (w / n) - w / 2, y, 0] }, 0);
}

const BAYS = [2.15, 2.15, 3.3, 2.35, 2.15, 2.15];

function draw(b: Builder): void {
  const feet = tier(b, BAYS, 0, 3.7, 0.75, 4, 8, true);
  ledge(b, 15, 3.68, 4.35);
  tier(b, [1.9, ...BAYS, 1.9], 3.9, 7.05, 0.55, 2.6, 7, true);
  ledge(b, 18.6, 7.03, 2.95);
  tier(b, Array.from({ length: 24 }, () => 0.76), 7.25, 8.55, 0.28, 1.4, 4, false);
  ledge(b, 18.8, 8.53, 1.75);
  b.box(18.6, 0.18, 1.2, warm, { at: [0, 8.76, 0] }, 0);
  // Pointed cutwaters against the current, and stones left sticking out by the builders.
  for (const x of feet.slice(1, -1))
    for (const s of [-1, 1]) {
      b.prism([[-0.55, 0], [0.55, 0], [0, s * 1.15]], 1.7, warm, { at: [x, 0, s * 2] });
      b.prism([[-0.64, 0], [0.64, 0], [0, s * 1.3]], 0.22, pale, { at: [x, 1.7, s * 2] });
    }
  for (const [i, x] of feet.entries()) for (const s of [-1, 1]) b.box(0.16, 0.16, 0.26, pale, { at: [x + (i % 2 ? 0.18 : -0.16), 3.3, s * 2.1] }, 0);

  // The river, running through under the arches.
  b.box(13, 0.1, 8.4, C.river, {}, 0).box(5.4, 0.03, 8.45, C.seaDeep, { at: [-0.4, 0.09, 0] }, 0);
  for (const [x, z, w] of [[-1.6, 3, 0.9], [0.7, 3.6, 0.6], [-0.3, -3.1, 1], [3.4, 2.8, 0.7], [-3.6, -3.4, 0.6], [1.6, -3.7, 0.5]] as const)
    b.box(w, 0.04, 0.09, C.white, { at: [x, 0.11, z] }, 0);
  // Stepped crags at each end, laid in ledges of rock, that the tiers run into.
  for (const s of [-1, 1]) {
    // [from x, to x, depth, foot, height]
    const steps = [[6.5, 10.2, 5.6, 0, 1.3], [7.1, 10.1, 4.9, 1.3, 1.2], [7.6, 10, 4.2, 2.5, 1.35], [8.4, 10, 3.3, 3.85, 1.2], [8.9, 9.9, 2.5, 5.05, 1.1]] as const;
    steps.forEach(([near, far, d, y, h], i) => {
      const color = i % 2 ? '#cdb58c' : '#bfa67f';
      // An uneven plan, so it reads as rock and not as blocks.
      const j = (k: number) => Math.sin(i * 4.7 + k * 2.3 + s) * 0.3;
      const plan: P[] = [[near + j(0) * 0.6, -d * 0.36 + j(1)], [near + 0.6 + j(2), -d / 2 - j(3)], [far - 0.6, -d * 0.45 + j(4)], [far, -d * 0.2], [far - 0.15, d * 0.42], [near + 1 + j(5), d / 2 + j(6)], [near + j(7) * 0.6, d * 0.24], [near + 0.45, j(8)]];
      b.prism(plan.map(([x, z]) => [s * x, z]), h, color, { at: [0, y, 0] });
      b.prism(plan.map(([x, z]) => [s * (x + (x < 9 ? 0.08 : -0.08)), z * 0.96]), 0.14, '#e0cca2', { at: [0, y + h, 0] });
    });
    for (const [i, [x, y, z, r]] of ([[7, 1.45, 2, 0.5], [7.4, 1.45, -1.9, 0.6], [8, 2.65, 1.8, 0.48], [8.8, 4, -1.45, 0.55], [9.4, 6.3, 0.9, 0.55], [9.5, 6.2, -0.6, 0.45], [7.9, 4, 1.4, 0.4]] as const).entries())
      b.blob(r, i % 3 ? C.leaf : C.leafLight, { at: [s * x, y + r * 0.45, z], scale: [1.1, 0.85, 1] }, { seed: i + s, lump: 0.1, foot: C.leafDeep });
    for (const [x, z, h] of [[9.3, -2.55, 2.6], [8.2, -2.85, 1.8], [9.4, 2.5, 2]] as const) b.lathe([[0, 0], [0.3, 0.2], [0.36, h * 0.4], [0.2, h * 0.75], [0, h]], C.leafDeep, { at: [s * x, 0, z] }, 8);
  }
}

const half = BAYS.reduce((a, w) => a + w, 0) / 2;
let x = -half;
const piers: Footprint[] = [];
for (const w of BAYS.slice(0, -1)) {
  x += w;
  piers.push({ x, w: 1, d: 6 });
}

export default {
  draw,
  solid: [...piers, { x: -8.4, w: 3.8, d: 6 }, { x: 8.4, w: 3.8, d: 6 }],
} satisfies Model;
