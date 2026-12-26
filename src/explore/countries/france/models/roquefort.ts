import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const paste = '#ffedb6';
const rind = '#ffe4a0';
const halo = '#a8cfa6';
const vein = '#3f8f8a';
const deep = '#285263';

const R = 3;
const H = 2.5;
/** Half the gap the wedge left, facing the front. */
const GAP = 0.82;

type P = [number, number];

/** The same numbers every time, so the cheese never changes. */
function dice(seed: number): () => number {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

/** A ragged blot: never a neat dot, or it's a cake with fruit in. */
function blot(rnd: () => number, x: number, y: number, rx: number, ry: number, tilt: number, n = 10): P[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const k = 0.3 + rnd() * 1.15;
    const [u, v] = [Math.cos(a) * rx * k, Math.sin(a) * ry * k];
    return [x + u * Math.cos(tilt) - v * Math.sin(tilt), y + u * Math.sin(tilt) + v * Math.cos(tilt)];
  });
}

/** Veins and holes scattered over a flat face, drawn in x and y, facing +z. */
function veins(b: Builder, seed: number, inside: (u: number, v: number) => P, cols: number, rows: number, size: number): void {
  const rnd = dice(seed);
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const [x, y] = inside((i + 0.2 + rnd() * 0.6) / cols, (j + 0.2 + rnd() * 0.6) / rows);
      const tilt = rnd() * Math.PI;
      const s = size * (0.6 + rnd() * 0.7);
      if ((i + j * 2) % 3 === 0) {
        b.relief(blot(rnd, x, y, s * 1.5, s * 0.8, tilt, 8), 0.008, halo);
        b.relief(blot(rnd, x, y, s * 1.05, s * 0.4, tilt, 8), 0.018, vein);
        b.relief(blot(rnd, x, y, s * 0.35, s * 0.22, tilt, 6), 0.028, deep);
      } else {
        b.relief(blot(rnd, x, y, s * 0.95, s * 0.34, tilt, 7), 0.016, (i + j) % 2 ? vein : '#79a89a');
        b.relief(blot(rnd, x + s * 0.35, y + s * 0.15, s * 0.6, s * 0.14, tilt + 1.2, 6), 0.02, vein);
        b.relief(blot(rnd, x + s * 0.8, y + s * 0.5, s * 0.22, s * 0.18, tilt, 5), 0.024, deep);
      }
    }
}

/** A slice of the wheel between two angles (0 is the front), with its cut faces marbled. */
function slice(b: Builder, from: number, to: number, seed: number): void {
  const span = to - from;
  const n = Math.max(4, Math.round(span * 4.5));
  const arc = (r: number): P[] => Array.from({ length: n + 1 }, (_, i) => [Math.sin(from + (span * i) / n) * r, Math.cos(from + (span * i) / n) * r]);
  b.prism([[0, 0], ...arc(R)], H, paste);
  // The rind: a band round the outside and a rounded rim above and below.
  const band = (y: number, h: number, r: number, color: string) => {
    const [inner, outer] = [arc(R - 0.04), arc(r)];
    for (let i = 0; i < n; i++) b.prism([inner[i], outer[i], outer[i + 1], inner[i + 1]], h, color, { at: [0, y, 0] });
  };
  band(0.02, H - 0.04, R + 0.035, rind);
  for (const y of [0.06, H - 0.04]) b.tube(arc(R).map(([x, z]) => [x, y, z]), [0.085, 0.085], '#f6cd7c', {}, 5, 1);
  // The crust isn't blank: it's mottled with mould and dimples.
  const skin = dice(seed + 5);
  for (let i = 0; i < Math.round(span * 3); i++) {
    const a = from + span * ((i + 0.5) / Math.round(span * 3));
    b.group({ at: [Math.sin(a) * (R + 0.02), 0, Math.cos(a) * (R + 0.02)], rot: [0, a, 0] }, () => {
      b.relief(blot(skin, 0, 0.4 + skin() * 1.6, 0.2, 0.12, skin() * 3, 6), 0.022, i % 3 ? '#eec878' : '#c9c98a');
    });
  }
  const face = (u: number, v: number): P => [0.25 + u * (R - 0.5), 0.25 + v * (H - 0.5)];
  b.group({ rot: [0, to + Math.PI / 2, 0] }, () => veins(b, seed, (u, v) => { const [x, y] = face(u, v); return [-x, y]; }, 4, 3, 0.34));
  b.group({ rot: [0, from - Math.PI / 2, 0] }, () => veins(b, seed + 7, face, 4, 3, 0.34));
  // A few specks showing on top.
  const rnd = dice(seed + 3);
  const count = Math.round(span * 4);
  for (let i = 0; i < count; i++) {
    const a = from + span * ((i + 0.5) / count);
    const r = R * (0.3 + rnd() * 0.55);
    b.group({ at: [Math.sin(a) * r, H, Math.cos(a) * r], rot: [-Math.PI / 2, 0, 0] }, () => void b.relief(blot(rnd, 0, 0, 0.22, 0.1, rnd() * 3, 5), 0.012, i % 2 ? halo : vein));
  }
}

/** The stand's top, where the wheel rests. */
const TOP = 0.95;

function stand(b: Builder): void {
  // A thick slab of tree trunk on stout legs, bark round the edge and rings on top.
  b.cyl(3.45, 3.35, 0.42, C.woodDeep, { at: [0, TOP - 0.45, 0] }, 20).cyl(3.3, 3.3, 0.04, '#d9ae7c', { at: [0, TOP - 0.04, 0] }, 20);
  for (const r of [3.14]) b.torus(r, 0.025, C.wood, { at: [0, TOP, 0], rot: [Math.PI / 2, 0, 0] });
  b.ring(4, 2.4, () => void b.cyl(0.32, 0.42, 0.55, '#8d6a4f', {}, 9), Math.PI / 4);
}

function grapes(b: Builder): void {
  const at = [[0, 0, 0], [0.34, 0, 0.1], [-0.33, 0, 0.02], [0.14, 0, 0.36], [-0.18, 0, 0.34], [0.12, 0, -0.3], [0.02, 0.27, 0.12], [-0.24, 0.26, 0.1], [0.27, 0.26, -0.06], [-0.02, 0.48, 0.02]] as const;
  at.forEach(([x, y, z], i) => b.ball(0.2, i % 3 ? '#8a70c4' : '#a68fda', { at: [x, y + 0.18, z] }, 6));
  b.tube([[0, 0.6, 0], [0.1, 0.82, -0.04], [0.24, 0.86, -0.06]], [0.045, 0.04, 0.035], C.woodDeep, {}, 5, 1);
  b.leaf(0.65, 0.5, C.leaf, { at: [0.08, 0.7, -0.05] }, { turn: -1.4, lift: 0.35 });
}

function draw(b: Builder): void {
  stand(b);
  // Tipped towards you a little, the back propped on a wedge of wood.
  const tilt = 0.14;
  b.group({ at: [0, TOP + R * Math.sin(tilt), -0.35], rot: [tilt, 0, 0] }, () => slice(b, GAP, Math.PI * 2 - GAP, 11));
  b.box(2.6, 0.62, 0.7, C.wood, { at: [0, TOP - 0.02, -2.5] }, 0.15);
  // The wedge that came out, off to one side with its marbled face to the front.
  b.group({ at: [3.45, 0, 2.15] }, () => {
    b.cyl(1.25, 1.3, 0.28, C.wood, {}, 18).cyl(1.15, 1.15, 0.03, '#d9ae7c', { at: [0, 0.27, 0] }, 18);
    // Its face at angle -0.3 turned to look straight ahead (and a little inwards).
    b.group({ at: [0.75, 0.3, 0.1], rot: [0, -Math.PI / 2 + 0.12, 0], scale: 0.72 }, () => slice(b, -0.36, 0.36, 29));
  });
  // Grapes and bread at the other side, and more round the back.
  b.group({ at: [-3.3, 0, 2], scale: 0.95 }, () => grapes(b));
  for (const [x, y, z, turn] of [[-2.35, 0, 2.95, 0.5], [-2.3, 0.2, 2.9, 1.1], [-1.5, TOP, -2.75, -0.6]] as const)
    b.group({ at: [x, y, z], rot: [0, turn, 0] }, () => {
      b.cyl(0.4, 0.42, 0.2, '#d99a52', { scale: [1.2, 1, 0.85] }, 11).cyl(0.33, 0.33, 0.03, '#fbe9bd', { at: [0, 0.19, 0], scale: [1.2, 1, 0.85] }, 11);
      for (const [hx, hz, r] of [[0.1, 0.06, 0.06], [-0.14, -0.05, 0.045]] as const) b.cyl(r, r, 0.012, '#eccf94', { at: [hx, 0.215, hz] }, 6);
    });
}

export default {
  draw,
  solid: [{ r: 3.45 }, { r: 1.3, x: 3.45, z: 2.15 }, { r: 0.55, x: -3.3, z: 2 }],
} satisfies Model;
