import type { Builder, Model } from '../../../kit/builder';

type Point = [number, number, number];
const tau = 2 * Math.PI;
const sides = 56;

/** A single broad summit with long flanks and glaciers hollowing out its radial gullies. */
function on(turn: number, down: number): Point {
  const spur = Math.cos(turn * 6 - 0.7) * 0.062 + Math.sin(turn * 3 + 0.6) * 0.055;
  const spread = down * (1 + spur * down);
  const x = Math.sin(turn) * spread * 12.6 - 1.75 * (1 - down);
  const z = Math.cos(turn) * spread * 9.8 - 0.83 * (1 - down);
  const summit = Math.sqrt(0.025);
  const rise = (Math.sqrt(down * down + 0.025) - summit) / (Math.sqrt(1.025) - summit);
  const dome = 9.43 * (0.39 * (1 - rise) ** 1.76 + 0.61 * (1 - rise * rise) ** 3.4);
  const lookout = Math.exp(-5.1 * (1 - Math.sin(turn))) * Math.exp(-(((down - 0.59) / 0.18) ** 2));
  const face = Math.sin(Math.PI * down) ** 1.25;
  const shoulder = 0.31 * Math.sin(turn * 2 - 0.42) + 0.38 * Math.sin(turn - 0.4) + 1.23 * lookout;
  const ribs = (0.67 * Math.cos(turn * 6 - 0.7) + 0.24 * Math.cos(turn * 11 + 0.5))
    * Math.min(1, (down / 0.42) ** 1.6);
  return [x, dome + face * (ribs + shoulder) - 0.44 * down ** 8, z];
}

/** South-side Nisqually and Paradise ice, plus the long tongues on the north and east faces. */
const tongues = [0.58, 0.72, 0.59, 0.74, 0.61, 0.50, 0.55, 0.44, 0.68, 0.59, 0.74, 0.66,
  0.49, 0.54, 0.68, 0.59, 0.48, 0.71, 0.63, 0.51, 0.70, 0.66, 0.74, 0.64, 0.49, 0.54, 0.46, 0.61];

function iceEdge(turn: number) {
  const angle = ((turn % tau) + tau) % tau;
  const slot = angle / tau * tongues.length;
  const i = Math.floor(slot);
  const blend = slot - i;
  return tongues[i] + (tongues[(i + 1) % tongues.length] - tongues[i]) * blend;
}
const treeEdge = (turn: number) => 0.77 + 0.045 * Math.cos(turn * 6 + 0.15) + 0.035 * Math.sin(turn * 3);
const circles = Array.from({ length: sides + 1 }, (_, i) => Math.PI - tau * i / sides);

function slope(b: Builder, from: (turn: number) => number, to: (turn: number) => number, rows: number, top: string, foot: string) {
  b.loft(Array.from({ length: rows + 1 }, (_, row) => circles.map((turn) => {
    const start = from(turn);
    return on(turn, start + (to(turn) - start) * row / rows);
  })), top, {}, foot);
}

function glacierCreases(b: Builder) {
  for (const [turn, start, end, width, color] of [
    [-0.73, 0.26, 0.55, 0.064, '#d6e0ed'], [-0.24, 0.36, 0.56, 0.071, '#b9c1d4'],
    [0.36, 0.22, 0.62, 0.083, '#c9d5e5'], [0.84, 0.43, 0.61, 0.051, '#a6afc1'],
    [1.62, 0.33, 0.47, 0.059, '#c3cbd9'], [2.53, 0.29, 0.59, 0.072, '#c9d5e4'],
    [3.63, 0.29, 0.54, 0.083, '#aab5c8'], [4.61, 0.37, 0.57, 0.062, '#c4d1e3'],
  ] as const) {
    const line = Array.from({ length: 6 }, (_, i) => {
      const t = i / 5;
      return [1, 0, -1].map((side) => {
        const a = turn + Math.sin(t * 3.2) * 0.085 + side * width * Math.sin(Math.PI * t) * (0.69 + 0.41 * Math.sin(9 * t));
        const depth = Math.min(iceEdge(a) - 0.024, start + (end - start) * t);
        const [x, y, z] = on(a, depth);
        return [x, y + 0.057, z] as Point;
      });
    });
    b.loft(line, color);
  }
}

function forest(b: Builder) {
  for (const [turn, down, h] of [
    [-0.68, 0.86, 1.28], [-0.54, 0.91, 1.04], [-0.85, 0.95, 0.93], [-0.43, 0.94, 0.88],
    [0.57, 0.87, 1.01], [0.74, 0.9, 1.37], [0.9, 0.88, 1.21], [0.66, 0.953, 0.9],
    [2.5, 0.91, 1.02], [2.65, 0.86, 1.29], [-2.02, 0.86, 1.19], [-2.14, 0.94, 0.93],
  ] as const) {
    const [x, y, z] = on(turn, down);
    b.lathe([[0.055, 0], [0.055, 0.31], [0.25, 0.3], [0.27, 0.37],
      [0.18, 0.56], [0.2, 0.55], [0.13, 0.77], [0.14, 0.76], [0.04, 0.98], [0, 1.03]],
    h > 0.9 ? '#81b99e' : '#92c7a8', { at: [x, y - 0.13, z], scale: h }, 7, '#548f77');
  }
}

export default {
  draw: (b) => {
    slope(b, () => 0, iceEdge, 8, '#f9fafc', '#d8e4f4');
    slope(b, iceEdge, treeEdge, 6, '#9a9eb0', '#a4adab');
    slope(b, treeEdge, () => 1, 4, '#a4c6ae', '#c2e5cb');
    glacierCreases(b);
    forest(b);
  },
  solid: [{ r: 8.8 }, { r: 5.3, x: -6.6 }, { r: 5.3, x: 6.6 }],
} satisfies Model;
