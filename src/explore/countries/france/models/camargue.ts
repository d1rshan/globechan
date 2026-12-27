import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

type V3 = readonly [number, number, number];
interface Coat { top: string; foot: string; mane: string; nose: string; hoof: string }

const WHITE: Coat = { top: '#fffcf6', foot: '#e6e2ec', mane: '#f0ebee', nose: '#c3b9c6', hoof: '#8b8494' };
const DARK: Coat = { top: '#8d6a5b', foot: '#6b4d47', mane: '#54403f', nose: '#5d4643', hoof: '#4d4047' };

/**
 * A chunky horse at the origin, facing +z. `poll` is where its head sits, `look` turns the head
 * (radians for x, y and z), `foal` gives it long legs and a tuft for a mane.
 */
function horse(b: Builder, { top, foot, mane, nose, hoof }: Coat, poll: V3, look: V3, step: number, foal = false) {
  const [px, py, pz] = poll;
  b.blob(0.64, top, { at: [0, 1.3, -0.05], scale: [0.86, 0.86, 1.42] }, { foot, detail: 2, lump: 0.015 });
  b.blob(0.54, top, { at: [0, 1.36, -0.62], scale: [1, 0.96, 0.9] }, { foot, lump: 0.01 });
  for (const s of [-1, 1]) {
    for (const [z, k] of [[0.56, s * step], [-0.76, -s * step]]) {
      const back = z < 0 ? -0.08 : 0.03;
      b.tube([[s * 0.29, 1.12, z], [s * 0.32, 0.62, z + k * 0.5 + back], [s * 0.31, 0.14, z + k]], [0.25, 0.145, 0.14], top, {}, 6, 1, foot);
      b.cyl(0.145, 0.19, 0.2, hoof, { at: [s * 0.31, 0, z + k + 0.02] }, 8);
    }
  }
  b.tube([[0, 1.3, 0.42], [px * 0.45, (1.5 + py) / 2 + 0.02, 0.5 + (pz - 0.5) * 0.52], [px, py, pz - 0.04]], [0.47, 0.35, 0.27], top, {}, 8, 2, foal ? foot : '#efeaf0');
  // The mane falls in thick locks to one side, and stands up as a crest.
  const n = foal ? 5 : 6;
  for (let i = 0; i < n; i++) {
    const t = 0.12 + (i / (n - 1)) * 0.86;
    const at = [px * t * t, 1.55 + (py + 0.2 - 1.55) * t + 0.12 * Math.sin(t * Math.PI), 0.16 + (pz - 0.38) * t] as const;
    b.ball(foal ? 0.15 : 0.2, mane, { at, scale: [0.72, 1, 1.05] }, 6);
    if (!foal) for (const s of [-1, 1]) b.tube([at, [at[0] + s * 0.3, at[1] - 0.14, at[2] + 0.07], [at[0] + s * 0.36, at[1] - 0.48, at[2] + 0.06]], [0.15, 0.13, 0.03], i % 2 ? mane : '#f8f4f4', {}, 4, 1);
  }
  b.group({ at: poll, rot: look }, () => {
    b.blob(0.35, top, { at: [0, 0.03, 0.02], scale: [0.88, 1, 1] }, { foot, lump: 0 });
    b.tube([[0, 0.02, 0.05], [0, -0.14, 0.4], [0, -0.23, 0.6]], [0.29, 0.22, 0.2], top, {}, 8, 2);
    b.blob(0.235, nose, { at: [0, -0.26, 0.64], scale: [0.98, 0.86, 0.8] }, { lump: 0 });
    b.tube([[-0.09, -0.28, 0.79], [0, -0.335, 0.815], [0.09, -0.28, 0.79]], [0.016], hoof, {}, 3, 2);
    for (const s of [-1, 1]) {
      b.ball(0.034, hoof, { at: [s * 0.1, -0.2, 0.8], scale: [1, 1.2, 0.6] }, 5);
      b.ball(0.08, C.ink, { at: [s * 0.27, 0.05, 0.22], scale: [0.7, 1.2, 0.85] }, 7).ball(0.029, C.white, { at: [s * 0.315, 0.095, 0.265] }, 5);
      b.ball(0.06, '#f6b9b4', { at: [s * 0.245, -0.11, 0.36], scale: [0.45, 0.7, 1] }, 5);
      b.group({ at: [s * 0.18, 0.28, -0.05], rot: [0.1, s * 0.4, s * -0.24] }, () => {
        b.cone(0.105, 0.32, top, { scale: [1, 1, 0.62] }, 6).cone(0.062, 0.21, foal ? '#c99a86' : '#f3c9c4', { at: [0, 0.03, 0.045], scale: [1, 1, 0.5] }, 5);
      });
    }
    // The forelock.
    b.blob(0.17, mane, { at: [0, 0.33, 0.06], scale: [1.05, 0.7, 1.1] }, { lump: 0.08 });
    for (const s of foal ? [0] : [-1, 0, 1]) b.tube([[s * 0.04, 0.36, 0.1], [s * 0.1, 0.27, 0.32], [s * 0.12, 0.08, 0.37]], [0.09, 0.08, 0.02], mane, {}, 5, 1);
    if (foal) b.ball(0.07, '#f6ead9', { at: [0, 0.1, 0.33], scale: [0.9, 1.3, 0.5] }, 6);
  });
  b.tube(foal ? [[0, 1.55, -1.02], [0, 1.45, -1.3], [0.05, 1.0, -1.36]] : [[0, 1.6, -1.02], [0.03, 1.5, -1.36], [0.08, 0.95, -1.42], [0.16, 0.4, -1.3]], foal ? [0.1, 0.12, 0.05] : [0.12, 0.2, 0.2, 0.05], mane, {}, 6, 2);
}

/** A ring on the water round a foot. */
const ripple = (b: Builder, r: number, at: V3) => void b.lathe([[r, 0], [r * 0.8, 0.005]], '#eaf8fb', { at }, 9);

/** A flamingo; feeding, its neck goes down in a loop and its bill lies upside down in the water. */
function flamingo(b: Builder, at: V3, turn: number, size: number, pose: 'feed' | 'tall' | 'nap', tone: string) {
  const deep = '#f0809a';
  b.group({ at, rot: [0, turn, 0], scale: size }, () => {
    b.blob(0.42, tone, { at: [0, 1.42, 0], scale: [0.78, 0.76, 1.18], rot: [0.12, 0, 0] }, { foot: '#f28fa4', lump: 0.01 });
    for (const s of [-1, 1]) {
      b.blob(0.33, '#ffc3cc', { at: [s * 0.2, 1.48, -0.13], scale: [0.5, 0.72, 1.25], rot: [0.22, 0, 0] }, { foot: deep, lump: 0.04 });
      b.leaf(0.32, 0.2, C.ink, { at: [s * 0.18, 1.42, -0.42] }, { turn: Math.PI, lift: -0.2, steps: 2, droop: 0.4 });
      if (pose === 'nap' && s > 0) {
        b.tube([[0.12, 1.15, 0], [0.13, 0.86, 0.22], [0.07, 0.82, -0.12]], [0.06, 0.05, 0.045], deep, {}, 5, 2);
        continue;
      }
      const lean = pose === 'feed' ? s * 0.14 : 0;
      b.tube([[s * 0.12, 1.18, 0], [s * 0.13, 0.68, -0.05 + lean * 0.5], [s * 0.13, 0, lean]], [0.06, 0.05, 0.045], deep, {}, 5, 1).ball(0.075, deep, { at: [s * 0.13, 0.67, -0.05 + lean * 0.5] }, 5);
      ripple(b, 0.18, [s * 0.13, 0.03, lean]);
    }
    const neck: V3[] = pose === 'feed' ? [[0, 1.5, 0.34], [0, 1.72, 0.68], [0, 1.4, 0.98], [0, 0.8, 0.9], [0, 0.42, 0.92]] : [[0, 1.5, 0.34], [0, 1.6, 0.66], [0, 1.98, 0.62], [0, 2.32, 0.42], [0, 2.62, 0.52]];
    b.tube(neck, [0.17, 0.11, 0.1, 0.095, 0.1], tone, {}, 6, 2);
    const end = neck[4];
    b.group({ at: end, rot: [pose === 'feed' ? 1.75 : 0.1, 0, 0] }, () => {
      b.ball(0.175, tone, { at: [0, 0.02, 0.05], scale: [0.88, 0.95, 1.12] }, 8);
      // The bill: pale, bent halfway, with a black tip.
      b.tube([[0, 0, 0.17], [0, -0.02, 0.32], [0, -0.13, 0.42]], [0.1, 0.09, 0.075], '#ffe3dc', {}, 6, 1).tube([[0, -0.12, 0.415], [0, -0.24, 0.42]], [0.078, 0.03], C.ink, {}, 6, 1);
      for (const s of [-1, 1]) b.ball(0.034, C.ink, { at: [s * 0.142, 0.06, 0.12] }, 6);
    });
  });
}

function reeds(b: Builder, [x, y, z]: V3, n: number, h: number, seed: number) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + seed;
    const r = 0.1 + 0.1 * Math.sqrt(i);
    b.leaf(h * (0.75 + 0.3 * Math.sin(i * 1.9 + seed) ** 2), 0.17, i % 3 ? '#a5d694' : '#c5e3a0', { at: [x + Math.sin(a) * r, y, z + Math.cos(a) * r] }, { turn: a, lift: 1.36, droop: 0.55, steps: 2, foot: '#6fb58a' });
    if (i % 5 === 0) {
      const [cx, cz] = [x + Math.sin(a + 1) * r * 0.9, z + Math.cos(a + 1) * r * 0.9];
      b.cyl(0.02, 0.028, h, '#8dc48c', { at: [cx, y, cz] }, 4).lathe([[0, 0], [0.075, 0.05], [0.08, 0.28], [0, 0.36]], '#a87a5c', { at: [cx, y + h * 0.86, cz] }, 6);
    }
  }
}

/** A wobbly round outline. */
const shore = (rx: number, rz: number, wob: number, n = 25) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + wob * (Math.sin(a * 3 + 0.6) + 0.6 * Math.sin(a * 5 + 2));
    return [Math.sin(a) * rx * k, Math.cos(a) * rz * k] as const;
  });

export default {
  draw: (b) => {
    // The lagoon: salt-pale sand, shallows and the deeper middle.
    b.prism(shore(5, 3.8, 0.035), 0.06, '#f4e9cc');
    b.prism(shore(4.45, 3.25, 0.05), 0.09, '#c9e8ee');
    b.prism(shore(3.7, 2.55, 0.06), 0.11, '#a9d9ea');
    for (const [x, z, w] of [[-0.2, 1.9, 0.9], [2.8, -0.9, 0.7], [-2.3, -0.4, 0.6], [0.9, 0.2, 0.55]]) b.box(w, 0.012, 0.07, '#eaf8fb', { at: [x, 0.11, z] }, 0);

    // One looks up at whoever comes by.
    b.group({ at: [-1.95, 0.05, 0.2], rot: [0, 0.72, 0], scale: 1.2 }, () => horse(b, WHITE, [-0.2, 2.25, 0.98], [0.12, -0.62, 0.1], 0.1));
    // Splashes round its feet.
    for (const [x, z] of [[-1.25, 0.42], [-1.72, 0.92], [-2.77, -0.27], [-2.33, -0.78]]) ripple(b, 0.3, [x, 0.125, z]);
    // An egret rides along on its back.
    b.group({ at: [-2.3, 2.27, -0.25], rot: [0, 1.2, 0] }, () => {
      b.blob(0.2, C.white, { at: [0, 0.24, 0], scale: [0.8, 0.85, 1.35], rot: [-0.3, 0, 0] }, { foot: '#d5d9ea', lump: 0 });
      b.tube([[0, 0.3, 0.16], [0, 0.48, 0.27], [0, 0.6, 0.18], [0, 0.72, 0.22]], [0.09, 0.055, 0.05, 0.05], C.white, {}, 6, 2).ball(0.1, C.white, { at: [0, 0.74, 0.24] }, 7);
      b.cone(0.045, 0.2, '#ffb347', { at: [0, 0.73, 0.31], rot: [Math.PI / 2, 0, 0] }, 6);
      for (const s of [-1, 1]) b.ball(0.02, C.ink, { at: [s * 0.08, 0.77, 0.29] }, 5).cyl(0.02, 0.025, 0.2, '#ffb347', { at: [s * 0.07, 0, 0] }, 5);
    });

    // The mare reaches round to the dark foal at her side. They go white when they grow up.
    b.group({ at: [1.35, 0.05, -1.35], rot: [0, 1.25, 0], scale: 1.05 }, () => horse(b, WHITE, [-0.42, 1.72, 1.32], [0.55, -0.75, 0], -0.08));
    b.group({ at: [2.05, 0.08, 0.25], rot: [0, 0.55, 0], scale: 0.66 }, () => horse(b, DARK, [0.05, 2.2, 0.9], [-0.05, -0.5, 0.12], 0.14, true));

    // Flamingos: one sifts the shallows, one keeps watch, one stands on one leg.
    flamingo(b, [0.45, 0.09, 1.95], -0.95, 0.88, 'feed', '#ffa9b9');
    flamingo(b, [3.35, 0.08, 1.35], -0.7, 0.98, 'tall', '#ffb3c0');
    flamingo(b, [-3.7, 0.08, -1.1], 0.9, 0.95, 'nap', '#ffb9c4');

    reeds(b, [-3.85, 0.05, 1.45], 9, 1.35, 0);
    reeds(b, [3.95, 0.05, -0.95], 9, 1.6, 2);
    reeds(b, [2.7, 0.05, -2.75], 9, 1.45, 4);
    reeds(b, [-2.6, 0.05, -2.75], 9, 1.5, 5);
    // Glasswort, that turns red on the salt, and a few stones.
    for (const [x, z, s] of [[-4.45, 0.3, 1], [1.4, 3.15, 0.9], [-1.8, 2.95, 0.75]])
      for (let i = 0; i < 2; i++) b.blob(0.23 * s, ['#f2a08f', '#f6b995'][i], { at: [x + Math.sin(i * 2.1) * 0.2, 0.13 * s, z + Math.cos(i * 2.1) * 0.16], scale: [1, 0.9, 1] }, { foot: '#c7737a', seed: i, lump: 0.1 });
    for (const [x, z, r] of [[2.1, 2.95, 0.2]]) b.blob(r, C.stone, { at: [x, 0.08, z], scale: [1.2, 0.7, 1] }, { foot: C.rockDeep });
  },
  solid: [{ x: -1.85, z: 0.35, r: 1.5 }, { x: 1.4, z: -1.3, w: 3.2, d: 1.6 }, { x: 2.05, z: 0.3, r: 0.75 }, { x: 0.3, z: 2, r: 0.45 }, { x: 3.3, z: 1.4, r: 0.45 }, { x: -3.65, z: -1.05, r: 0.45 }],
} satisfies Model;
