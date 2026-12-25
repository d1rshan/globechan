import type { Builder, Model } from '../builder';
import { C } from '../palette';
import { steam } from '../parts/food';
import { on, stroke, type Round } from '../parts/wrap';

const TEA = '#d99c66';
const GLASS = '#eaf4f8';

/** A ribbed glass of milky tea, with a friendly face. */
function glass(b: Builder): void {
  const n = 13;
  b.lathe([[0, 0], [0.6, 0], [0.64, 0.05], [0.64, 0.14], [0.58, 0.18]], GLASS, {}, 18);
  b.lathe([[0, 0.12], [0.58, 0.12], [0.64, 0.3], [0.76, 0.95], [0.83, 1.32], [0, 1.32]], TEA, {}, 24, '#bf7f4e');
  // Ribs, but for a smooth front.
  for (let i = 0; i < n; i++) {
    const a = 0.84 + (i / (n - 1)) * (Math.PI * 2 - 1.68);
    b.tube([[0.58, 0.16], [0.61, 0.24], [0.665, 0.62], [0.715, 0.98], [0.7, 1.08]].map(([r, y]) => [Math.sin(a) * r, y, Math.cos(a) * r] as const), [0.05, 0.1, 0.12, 0.125, 0.06], '#dfa671', {}, 6, 1);
  }
  b.lathe([[0.83, 1.27], [0.9, 1.62], [0.93, 1.66], [0.9, 1.7], [0.85, 1.66], [0.78, 1.3]], GLASS, {}, 22);
  b.lathe([[0.84, 1.36], [0.7, 1.42], [0.35, 1.44], [0, 1.44]], '#f0c698', {}, 24);
  b.torus(0.62, 0.05, '#fbe3c4', { at: [0, 1.42, 0], rot: [Math.PI / 2, 0, 0] });
  b.tube([[0.34, 1.45, 0.1], [0.05, 1.45, 0.34], [-0.3, 1.45, 0.05], [-0.05, 1.45, -0.22], [0.12, 1.45, 0]], [0.02, 0.05, 0.05, 0.04, 0.01], '#fbe3c4', {}, 6, 3);
  const front: Round = { at: [0, 0.82, 0], size: [0.77, 1.2, 0.77] };
  for (const s of [-1, 1]) {
    b.group({ at: on(front, s * 0.34, 0.02), rot: [-0.18, s * 0.34, 0] }, () => {
      b.ball(0.085, C.ink, { scale: [0.88, 1.2, 0.4] }, 12).ball(0.03, C.white, { at: [0.025, 0.045, 0.03] }, 6);
    });
    b.ball(0.1, C.coral, { at: on(front, s * 0.58, -0.08, -0.02), rot: [0, s * 0.58, 0], scale: [1.2, 0.7, 0.4] }, 9);
  }
  stroke(b, front, [[-0.13, -0.06], [0, -0.11], [0.13, -0.06]], 0.026, C.ink, 0.7);
}

function kettle(b: Builder): void {
  const [body, light] = ['#6fb7c4', '#8fd0d8'];
  b.lathe([[0, 0], [0.4, 0], [0.5, 0.1], [0.52, 0.3], [0.44, 0.52], [0.3, 0.64], [0, 0.66]], body, {}, 18);
  b.torus(0.3, 0.035, light, { at: [0, 0.63, 0], rot: [Math.PI / 2, 0, 0] });
  b.ball(0.28, light, { at: [0, 0.63, 0], scale: [1, 0.42, 1] }, 14).ball(0.075, C.butter, { at: [0, 0.79, 0] }, 9);
  b.tube([[0.4, 0.2, 0], [0.62, 0.3, 0], [0.68, 0.5, 0], [0.82, 0.64, 0]], [0.13, 0.1, 0.075, 0.06], light, {}, 10, 3);
  b.tube([[-0.36, 0.55, 0], [-0.42, 0.9, 0], [0, 1.1, 0], [0.42, 0.9, 0], [0.36, 0.55, 0]], [0.035, 0.035, 0.06, 0.035, 0.035], C.woodDeep, {}, 8, 3);
  // Painted flowers.
  for (const t of [-0.5, 0.35]) b.group({ at: [Math.sin(t) * 0.52, 0.3, Math.cos(t) * 0.52], rot: [0, t, 0] }, () => {
    for (let i = 0; i < 5; i++) b.ball(0.05, C.white, { at: [Math.sin(i * 1.257) * 0.065, Math.cos(i * 1.257) * 0.065, 0], scale: [1, 1, 0.4] }, 6);
    b.ball(0.04, C.butter, { at: [0, 0, 0.02] }, 6);
  });
}

function biscuit(b: Builder, at: readonly [number, number, number], rot: readonly [number, number, number]): void {
  b.group({ at, rot }, () => {
    b.box(0.5, 0.08, 0.36, '#e8b878', {}, 0.035);
    for (const x of [-0.15, 0, 0.15]) for (const z of [-0.09, 0.09]) b.ball(0.022, '#c08a50', { at: [x, 0.08, z], scale: [1, 0.4, 1] }, 5);
  });
}

/** Two leaves and a bud: the part of the bush that's picked. */
function sprig(b: Builder, size: number, at: readonly [number, number, number], turn: number): void {
  b.group({ at, rot: [0, turn, 0], scale: size }, () => {
    for (const [a, c] of [[-0.75, C.leafDeep], [0.7, C.leaf]] as const) b.leaf(0.62, 0.32, c, { rot: [0, a, 0] }, { lift: 0.5, droop: 0.8, fold: 0.25, steps: 4 });
    b.tube([[0, 0, -0.05], [0, 0.2, 0.06], [0.02, 0.44, 0.1]], [0.03, 0.07, 0.01], C.leafLight, {}, 7);
  });
}

export default {
  draw: (b) => {
    // A tea chest for a table.
    for (let i = 0; i < 4; i++) b.box(2.42, 0.19, 2.42, i % 2 ? C.wood : '#cda683', { at: [0, 0.04 + i * 0.2, 0] }, 0.05);
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.24, 0.9, 0.24, C.woodDeep, { at: [x * 1.16, 0, z * 1.16] }, 0.06);
    b.box(2.7, 0.12, 2.7, '#dcb994', { at: [0, 0.82, 0] }, 0.06);
    b.cyl(0.33, 0.33, 0.06, '#fdf3df', { at: [0, 0.44, 1.2], rot: [Math.PI / 2, 0, 0] }, 22).torus(0.33, 0.03, C.teal, { at: [0, 0.44, 1.25] });
    // Its label: two leaves and a bud.
    for (const [x, a, r, c] of [[-0.12, 0.75, 1, C.leafDeep], [0.12, -0.75, 1, C.leaf], [0, 0, 0.8, C.leafLight]] as const) b.ball(0.15 * r, c, { at: [x, x ? 0.43 : 0.5, 1.26], rot: [0, 0, a], scale: [0.5, 1, 0.16] }, 9);
    b.group({ at: [0, 0.94, 0] }, () => {
      // A round cloth, a scalloped saucer and the glass.
      b.cyl(1.28, 1.28, 0.035, C.coral, {}, 32).cyl(1.16, 1.16, 0.05, '#fff3df', {}, 32);
      b.group({ at: [-0.3, 0.04, -0.12] }, () => {
        b.lathe([[0, 0.02], [0.6, 0.02], [0.92, 0.12], [0.95, 0.16], [0.9, 0.17], [0.6, 0.08], [0, 0.08]], C.white, {}, 24);
        b.torus(0.94, 0.035, C.teal, { at: [0, 0.15, 0], rot: [Math.PI / 2, 0, 0] });
        b.group({ at: [0, 0.07, 0] }, () => glass(b));
        steam(b, 0.8, { at: [0.02, 1.72, 0] });
      });
      b.group({ at: [0.78, 0.03, -0.62], rot: [0, -0.5, 0], scale: 0.95 }, () => kettle(b));
      biscuit(b, [0.55, 0.05, 0.68], [0, 0.3, 0]);
      biscuit(b, [0.57, 0.13, 0.66], [0, -0.15, 0]);
      biscuit(b, [0.36, 0.12, 0.88], [0.12, 0.7, 0.5]);
      // Cinnamon, a star anise and cardamom.
      for (const [x, z, a] of [[-0.62, 0.92, 0.2], [-0.56, 1.02, 0.36]] as const) b.cyl(0.05, 0.05, 0.5, '#b57a50', { at: [x - 0.2, 0.1, z], rot: [0, a, -Math.PI / 2] }, 8);
      b.group({ at: [-0.05, 0.08, 1.06] }, () => {
        for (let i = 0; i < 7; i++) b.ball(0.07, '#a9694a', { at: [Math.sin(i * 0.898) * 0.09, 0, Math.cos(i * 0.898) * 0.09], rot: [0, i * 0.898, 0], scale: [0.45, 0.45, 1.1] }, 6);
        b.ball(0.035, C.butter, { at: [0, 0.03, 0] }, 6);
      });
      for (const [x, z, a] of [[1.02, 0.28, 0.4], [1.1, 0.13, 1.3], [0.94, 0.14, 2.2]] as const) b.ball(0.075, C.leafLight, { at: [x, 0.09, z], rot: [0, a, 0], scale: [0.7, 0.65, 1.3] }, 7);
    });
    sprig(b, 0.7, [-0.74, 0.96, 0.98], 0.9);
    sprig(b, 0.6, [1.02, 0.96, 0.66], 1.2);
  },
  solid: { w: 2.7, d: 2.7 },
} satisfies Model;
