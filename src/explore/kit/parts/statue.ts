/**
 * Famous people, as painted vinyl figures on a plinth: a big head on a small body, a kind face and
 * a natural pose. They're real and often revered, so they're told apart by their dress, hair and
 * what they hold, and nothing about them is made fun of. Look at photos first.
 */
import type { Builder, Model } from '../builder';
import { C } from '../palette';
import { line, on, stroke, type Round } from './wrap';

type V3 = readonly [number, number, number];

export interface StatueLook {
  skin: string;
  hair: {
    /**
     * `parted`: short and full, combed over from a side parting. `short`: cropped close. `curly`:
     * a cloud of curls. `swept`: wavy, combed back to the shoulders. `bun`: drawn back from the
     * middle, tied behind. `bald`: only a fringe round the back.
     */
    style: 'parted' | 'short' | 'curly' | 'swept' | 'bun' | 'bald';
    color: string;
  };
  /** `long` reaches the chest and comes with a moustache; `full` is trimmed round the jaw. */
  beard?: 'long' | 'full';
  moustache?: boolean;
  /** Round, in this colour. */
  glasses?: string;
  /** Instead of most of the hair: a wound `turban`, or a `brim`med hat. */
  hat?: { kind: 'turban' | 'brim'; color: string; band?: string };
  /**
   * `suit`: jacket, trousers and shoes; `under` is the shirt, `tie` a tie. `robe`: open down the
   * front, wide sleeves; `under` is what's worn beneath. `gown`: a waist and a wide skirt; `under`
   * is the collar and the hem.
   */
  dress: { kind: 'suit' | 'robe' | 'gown'; color: string; under: string; tie?: string };
  /** Where the hands are, in the figure's space: feet at y = 0, shoulders at 1.4, chest at z = 0.4. +x is on its left. */
  hands: { left: V3; right: V3 };
  /** Drawn in the figure's space: what's in its hands, on its shoulder, at its feet. */
  holds?: (b: Builder) => void;
  /** Moves the figure along its plinth, to leave room beside it. */
  x?: number;
}

/** Where the figure stands: the top of its plinth. */
const PLINTH = 1.3;
const HEAD: Round = { at: [0, 2.2, 0.03], size: [0.76, 0.72, 0.7] };
const R = 0.72;

/** Mixes two #rrggbb colours. */
function mix(a: string, b: string, k: number): string {
  const part = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(part(a, i) * (1 - k) + part(b, i) * k).toString(16).padStart(2, '0')).join('')}`;
}

function plinth(b: Builder): void {
  b.box(2.6, 0.26, 2.6, C.stone, {}, 0.1).box(2.3, 0.2, 2.3, C.marbleShade, { at: [0, 0.2, 0] }, 0.09);
  b.box(2, 0.85, 2, C.marble, { at: [0, 0.32, 0] }, 0.1);
  b.box(2.24, 0.22, 2.24, C.stone, { at: [0, PLINTH - 0.22, 0] }, 0.1);
  b.box(1.16, 0.44, 0.1, C.gold, { at: [0, 0.5, 0.97] }, 0.05).box(1, 0.3, 0.1, mix(C.gold, C.white, 0.35), { at: [0, 0.57, 0.985] }, 0.04);
  for (const [i, w] of [0.62, 0.42].entries()) b.box(w, 0.05, 0.03, C.bronzeDeep, { at: [0, 0.75 - i * 0.12, 1.03] }, 0);
  // Flowers laid at its feet.
  for (const s of [-1, 1])
    b.group({ at: [s * 0.98, 0.38, 1.06], rot: [0, s * 0.5, 0] }, () => {
      for (const [x, y, z, r] of [[0, 0, 0, 0.17], [-0.17, -0.03, 0.02, 0.13], [0.16, -0.03, -0.02, 0.13]] as const) b.blob(r, C.leaf, { at: [x, y, z] }, { foot: C.leafDeep, seed: x * 9 });
      for (const [x, y, z, c] of [[0.01, 0.12, 0.09, C.butter], [-0.16, 0.05, 0.1, C.coral], [0.15, 0.06, 0.07, C.white]] as const) b.ball(0.08, c, { at: [x, y, z], scale: [1, 0.8, 1] }, 6);
    });
}

function face(b: Builder, { skin, hair, beard, moustache, glasses }: StatueLook): void {
  b.ball(1, skin, { at: HEAD.at, scale: HEAD.size }, 20);
  const warm = mix(skin, '#e8756a', 0.32);
  const deep = mix(skin, '#7a3f35', 0.35);
  for (const s of [-1, 1]) {
    b.ball(0.15, skin, { at: on(HEAD, s * 1.5, -0.1), scale: [0.6, 1.1, 0.85] }, 8);
    b.ball(0.08, warm, { at: on(HEAD, s * 1.42, -0.1, 0.13), scale: [0.5, 1.1, 0.8] }, 7);
    b.group({ at: on(HEAD, s * 0.4, -0.04, -0.012), rot: [0, s * 0.4, 0] }, () => {
      b.ball(0.088, C.ink, { scale: [0.88, 1.25, 0.42] }, 10);
      b.ball(0.03, C.white, { at: [0.025, 0.045, 0.03], scale: [1, 1, 0.5] }, 7);
    });
    b.ball(0.12, warm, { at: on(HEAD, s * 0.72, -0.3, -0.03), rot: [0.2, s * 0.72, 0], scale: [1.15, 0.7, 0.4] }, 9);
    stroke(b, HEAD, [[s * 0.22, 0.24], [s * 0.38, 0.33], [s * 0.6, 0.25]], 0.05, mix(hair.color, skin, 0.1), 0.4);
  }
  b.ball(0.085, mix(skin, warm, 0.45), { at: on(HEAD, 0, -0.17, 0.03), scale: [1.1, 0.85, 0.9] }, 10);
  if (!beard) stroke(b, HEAD, [[-0.2, -0.4], [0, -0.48], [0.2, -0.4]], 0.026, deep, 0.6);
  if (moustache && beard !== 'long') for (const s of [-1, 1]) stroke(b, HEAD, [[0, -0.31], [s * 0.16, -0.33], [s * 0.36, -0.42]], 0.07, hair.color, 0.35);
  if (glasses)
    for (const s of [-1, 1]) {
      b.torus(0.17, 0.024, glasses, { at: on(HEAD, s * 0.4, -0.03, 0.05), rot: [0, s * 0.4, 0] });
      b.tube([on(HEAD, s * 0.62, 0, 0.08), on(HEAD, s * 1, 0.02, 0.06), on(HEAD, s * 1.5, 0.02, 0.05)], [0.022, 0.022, 0.022], glasses, {}, 5);
      if (s > 0) b.tube([on(HEAD, -0.17, 0, 0.05), on(HEAD, 0, 0.04, 0.08), on(HEAD, 0.17, 0, 0.05)], [0.022, 0.022, 0.022], glasses, {}, 5);
    }
}

function beards(b: Builder, { hair: { color }, beard, skin }: StatueLook): void {
  if (!beard) return;
  const fit = { at: HEAD.at, scale: HEAD.size };
  const light = mix(color, C.white, 0.12);
  const shade = mix(color, '#7f7590', 0.14);
  const long = beard === 'long';
  b.cap(1.05, line([[0, -0.45], [0.3, -0.4], [0.75, -0.42], [1.15, 0.08], [1.4, 0.16], [1.62, -0.7], [3.2, -1.1]]), color, fit, { under: true, puff: (t, d) => 1 + (long ? 0.05 : 0.09) * (1 - d) + 0.012 * Math.cos(t * 12), sides: 30, rows: 5 });
  if (!long) return void stroke(b, HEAD, [[-0.17, -0.47], [0, -0.52], [0.17, -0.47]], 0.03, mix(skin, '#7a3f35', 0.5), 0.6, 0.09);
  // Locks that overlap and wave a little, longest in the middle.
  for (const [x, end, w, z, c] of [[-0.36, 1.42, 0.17, 0.42, shade], [0.36, 1.42, 0.17, 0.42, shade], [-0.2, 1.16, 0.2, 0.52, color], [0.2, 1.12, 0.2, 0.52, color], [0, 0.98, 0.22, 0.58, light]] as const)
    b.tube([[x * 1.15, 1.92, z], [x * 1.05 + 0.03, 1.68, z + 0.08], [x * 0.75 - 0.03, (end + 1.68) / 2 - 0.02, z + 0.06], [x * 0.35, end, z + 0.05]], [w * 0.8, w, w * 0.8, 0.02], c, {}, 8, 2);
  for (const s of [-1, 1]) b.tube([on(HEAD, s * 0.02, -0.3, 0.06), on(HEAD, s * 0.22, -0.36, 0.13), on(HEAD, s * 0.42, -0.6, 0.12), on(HEAD, s * 0.46, -0.85, 0.12)], [0.06, 0.1, 0.075, 0.01], light, {}, 7, 2);
}

function hairs(b: Builder, { hair: { style, color }, hat }: StatueLook): void {
  const fit = { at: HEAD.at, scale: HEAD.size };
  const light = mix(color, C.white, 0.14);
  const shade = mix(color, '#2b2438', 0.18);
  if (hat) {
    b.cap(1.05, line([[0, 0.7], [0.9, 0.5], [1.3, 0], [1.7, -0.35], [3.2, -0.55]]), color, fit);
    const band = hat.band ?? mix(hat.color, C.white, 0.18);
    const [x, y, z] = HEAD.at!;
    if (hat.kind === 'turban') {
      b.cap(1.13, line([[0, 0.5], [0.8, 0.42], [1.4, 0.18], [3.2, -0.2]]), hat.color, { at: [x, y, z], scale: [0.76, 0.86, 0.72] }, { sides: 32 });
      // The cloth crosses over the brow, and each turn climbs round the back.
      for (const s of [-1, 1])
        for (const i of [2, 1, 0]) {
          const up = 0.42 + i * 0.2;
          const wound = [[-0.35, up + 0.3], [0.25, up + 0.16], [0.9, up], [1.6, up - 0.12], [2.4, up - 0.3], [Math.PI + 0.1, up - 0.36]] as const;
          b.tube(wound.map(([t, h]) => on(HEAD, s * t, h, 0.12 + h * 0.12)), [0.05, 0.13, 0.15, 0.15, 0.14, 0.12], (i + (s > 0 ? 1 : 0)) % 2 ? band : hat.color, {}, 8, 3);
        }
    } else {
      b.cyl(1.05, 1.08, 0.07, hat.color, { at: [x, y + 0.34, z - 0.05], rot: [-0.1, 0, 0] }, 28);
      b.group({ at: [x, y + 0.36, z - 0.05], rot: [-0.1, 0, 0] }, () => {
        b.lathe([[0.74, 0], [0.72, 0.3], [0.64, 0.5], [0.5, 0.58], [0, 0.54]], hat.color, {}, 24).cyl(0.75, 0.765, 0.15, band, { at: [0, 0.02, 0] }, 24);
      });
    }
    return;
  }
  if (style === 'parted') {
    // The parting is on its left; the hair goes over in one full wave.
    const rim = (t: number) => line([[0, 0.62], [0.55, 0.62], [1, 0.42], [1.28, 0.02], [1.45, 0.1], [1.7, -0.3], [2.2, -0.62], [3.2, -0.72]])(t);
    b.cap(1.06, rim, color, fit, { puff: (t, d) => 1 + 0.05 * Math.sin(d * Math.PI) + 0.008 * Math.cos(t * 16), sides: 32, rows: 6 });
    const from = 0.55;
    for (const [i, [to, up, w]] of ([[-0.1, 0.62, 0.13], [-0.5, 0.52, 0.16], [-0.95, 0.42, 0.17], [-1.25, 0.18, 0.13]] as const).entries())
      b.tube([on(HEAD, from, 0.78 + i * 0.12, 0.03), on(HEAD, (from + to) / 2, 0.86 + i * 0.06, 0.1), on(HEAD, to, up, 0.06), on(HEAD, to - 0.25, up - 0.22, 0.03)], [0.06, w, w * 0.9, 0.02], i % 2 ? color : light, {}, 7, 2);
    // A few layers behind, so the back isn't a helmet.
    for (const [i, turn] of [1.9, 2.4, 2.9, -2.9, -2.4, -1.9].entries())
      b.tube([on(HEAD, turn - 0.45, 1.1, 0.03), on(HEAD, turn - 0.2, 0.6, 0.05), on(HEAD, turn, 0.05, 0.04), on(HEAD, turn + 0.05, -0.5 - (i % 2) * 0.1, 0)], [0.03, 0.12, 0.13, 0.02], i % 2 ? color : mix(color, C.white, 0.06), {}, 6, 2);
    for (const [to, up, w] of [[0.85, 0.5, 0.1], [1.2, 0.22, 0.11]] as const) b.tube([on(HEAD, from + 0.06, 0.8, 0.03), on(HEAD, (from + to) / 2 + 0.1, 0.68, 0.05), on(HEAD, to + 0.12, up - 0.12, 0.03)], [0.05, w, 0.02], color, {}, 6, 2);
  } else if (style === 'swept') {
    b.cap(1.06, line([[0, 0.72], [0.4, 0.66], [0.9, 0.46], [1.2, 0.2], [1.5, 0], [3.2, -0.5]]), color, fit, { puff: (t, d) => 1 + 0.03 * Math.sin(d * 9) + 0.014 * Math.cos(t * 12), sides: 32, rows: 6 });
    for (const s of [-1, 1]) {
      // From the middle parting, back over the ears and down to the shoulders.
      for (const [i, [front, w, c]] of ([[0.5, 0.13, light], [0.95, 0.16, color]] as const).entries())
        b.tube([on(HEAD, s * 0.05, 0.86 + i * 0.3, 0.05), on(HEAD, s * front, 0.68 + i * 0.12, 0.09), on(HEAD, s * (1.2 + i * 0.15), 0.28, 0.1), on(HEAD, s * (1.5 + i * 0.2), -0.12, 0.12)], [0.03, w, w, w * 0.8], c, {}, 8, 2);
      for (const [turn, end, w, c] of [[1.5, 1.52, 0.15, light], [1.86, 1.4, 0.17, color], [2.24, 1.34, 0.17, shade], [2.62, 1.28, 0.17, color], [2.99, 1.34, 0.16, light]] as const) {
        const [x, , z] = on(HEAD, s * turn, 0);
        b.tube([on(HEAD, s * turn, 0.95, 0.01), on(HEAD, s * turn, 0.4, 0.05), on(HEAD, s * turn, -0.1, 0.06), [x * 1.02, 1.82, z * 0.94], [x * 1.06, end + 0.14, z * 1.02], [x * 0.84, end, z * 1.04]], [0.02, w * 0.8, w, w * 1.08, w * 0.85, 0.02], c, {}, 5, 2);
      }
    }
    // Fills the gaps between the locks.
    b.ball(1, shade, { at: [0, 1.86, -0.24], scale: [0.7, 0.5, 0.5] }, 12);
  } else if (style === 'bun') {
    b.cap(1.06, line([[0, 0.78], [0.5, 0.6], [1, 0.36], [1.3, 0.05], [1.5, 0], [1.75, -0.4], [3.2, -0.72]]), color, fit, { puff: (t) => 1 + 0.02 * Math.abs(Math.sin(t / 2)) - 0.03 * Math.exp(-t * t * 60), sides: 36, rows: 7 });
    for (const s of [-1, 1]) b.tube([on(HEAD, s * 0.04, 0.95, 0.04), on(HEAD, s * 0.55, 0.62, 0.07), on(HEAD, s * 1.1, 0.3, 0.07), on(HEAD, s * 1.6, 0.05, 0.06)], [0.04, 0.13, 0.13, 0.05], light, {}, 8, 3);
    b.ball(0.32, color, { at: [0, 2.3, -0.82], scale: [1.1, 1, 0.8] }, 14).torus(0.2, 0.09, light, { at: [0, 2.3, -0.98] });
  } else if (style === 'curly') {
    b.cap(1.08, line([[0, 0.6], [0.9, 0.42], [1.25, 0], [1.7, -0.3], [3.2, -0.6]]), shade, fit);
    const curl = (turn: number, up: number, r: number, i: number) => b.blob(r, i % 3 ? color : light, { at: on(HEAD, turn, up, 0.08) }, { seed: i, lump: 0.06, foot: shade });
    for (let i = 0; i < 11; i++) curl(-1.25 + i * 0.25, line([[0, 0.72], [0.8, 0.6], [1.3, 0.15]])(-1.25 + i * 0.25), 0.18, i);
    for (let i = 0; i < 9; i++) curl(1.5 + i * 0.41, i % 2 ? -0.1 : 0.2, 0.22, i + 3);
    for (let i = 0; i < 7; i++) curl((i / 7) * Math.PI * 2, 0.98, 0.24, i + 5);
    for (let i = 0; i < 5; i++) curl(Math.PI - 1 + i * 0.5, -0.45, 0.18, i);
    curl(0, 1.5, 0.26, 2);
  } else if (style === 'bald') {
    for (let i = 0; i < 9; i++) {
      const turn = 1.5 + (i / 8) * (Math.PI * 2 - 3);
      b.blob(0.2, i % 2 ? color : light, { at: on(HEAD, turn, i % 2 ? -0.02 : -0.14, 0.01) }, { seed: i, lump: 0.05, foot: shade });
      b.blob(0.17, color, { at: on(HEAD, turn, -0.42, -0.02) }, { seed: i + 4, lump: 0.05, foot: shade });
    }
  } else {
    b.cap(1.045, line([[0, 0.66], [0.7, 0.62], [1, 0.42], [1.2, 0], [1.4, 0.05], [1.7, -0.3], [3.2, -0.66]]), color, fit, { puff: (_, d) => 1 + 0.045 * Math.sin(d * Math.PI), sides: 36, rows: 7 });
  }
}

const TORSO: Round = { at: [0, 1.08, 0], size: [0.54, 0.5, 0.42] };

function body(b: Builder, { dress, skin }: StatueLook): void {
  const { kind, color, under, tie } = dress;
  const shade = mix(color, '#3a3050', 0.16);
  const light = mix(color, C.white, 0.16);
  b.cyl(0.21, 0.24, 0.3, skin, { at: [0, 1.42, 0] }, 14);
  if (kind === 'suit') {
    const trousers = mix(color, '#3a3050', 0.28);
    for (const s of [-1, 1]) {
      b.cyl(0.22, 0.2, 0.62, trousers, { at: [s * 0.23, 0.1, 0] }, 14);
      b.box(0.34, 0.19, 0.54, '#5b4a48', { at: [s * 0.24, 0, 0.09], rot: [0, s * 0.18, 0] }, 0.09);
    }
    b.lathe([[0, 0.56], [0.48, 0.56], [0.53, 0.6], [0.52, 0.8], [0.53, 1.05], [0.5, 1.28], [0.38, 1.46], [0.2, 1.54], [0, 1.54]], color, { scale: [1, 1, 0.8] }, 24);
    // On the chest: the shirt, the lapels over it, and what buttons it up.
    const chest: Round = { size: [0.53, 0.75, 0.424], at: [0, 1.05, 0] };
    b.group({ at: chest.at, scale: chest.size }, () => {
      b.patch(1, [[-0.3, 0.6], [0.3, 0.6], [0.2, 0.3], [0, -0.12], [-0.2, 0.3]], under, {}, 0.05, 2);
      for (const s of [-1, 1]) b.patch(1, [[s * 0.2, 0.62], [s * 0.42, 0.5], [s * 0.5, 0.28], [s * 0.34, 0.22], [s * 0.04, -0.2], [s * 0.05, 0.02]], light, {}, 0.1, 2);
    });
    if (tie) b.tube([on(chest, 0, 0.62, 0.1), on(chest, 0, 0.5, 0.1), on(chest, 0, 0.18, 0.08), on(chest, 0, 0, 0.05)], [0.075, 0.045, 0.075, 0.02], tie, {}, 7);
    for (const s of [-1, 1]) b.tube([[0, 1.5, 0.3], [s * 0.15, 1.52, 0.24], [s * 0.24, 1.55, 0.02], [0, 1.57, -0.22]], [0.05, 0.075, 0.07, 0.07], under, {}, 6, 2);
    for (const y of [-0.28, -0.46]) b.ball(0.035, shade, { at: on(chest, 0.04, y, 0.02) }, 7);
    b.tube([on(chest, 0.02, -0.2, 0.01), on(chest, 0.04, -0.45, 0.01), on(chest, 0.14, -0.7, 0.05)], [0.018, 0.02, 0.02], shade, {}, 5);
    for (const s of [-1, 1]) b.box(0.2, 0.06, 0.05, light, { at: [s * 0.3, 0.76, 0.35], rot: [0, s * 0.65, 0] }, 0.02);
    return;
  }
  if (kind === 'robe') {
    b.lathe([[0, 0], [0.6, 0], [0.64, 0.05], [0.56, 0.5], [0.47, 1], [0.42, 1.36], [0.2, 1.54], [0, 1.54]], under, { scale: [0.94, 1, 0.86] }, 24);
    for (const s of [-1, 1]) b.ball(0.15, '#8a6552', { at: [s * 0.17, 0.06, 0.5], scale: [0.85, 0.55, 1.1] }, 10);
    // The coat hangs open: a shell with a gap down the front.
    const [n, open] = [20, 0.3];
    const flare = [[0.02, 0.76], [0.35, 0.67], [0.75, 0.585], [1.1, 0.53], [1.36, 0.46], [1.5, 0.28]] as const;
    for (let i = 0; i < n; i++) {
      const t = open + ((i + 0.5) / n) * (Math.PI * 2 - open * 2);
      const deep = i % 4 === 1;
      b.tube(flare.map(([y, r]): V3 => [Math.sin(t) * (r - 0.07), y, Math.cos(t) * (r - 0.07) * 0.86]), [0.14, 0.13, 0.115, 0.105, 0.1, 0.08], deep ? shade : color, {}, 5, 1);
    }
    for (const s of [-1, 1]) b.tube(flare.map(([y, r]): V3 => [Math.sin(s * open) * r, y, Math.cos(open) * r * 0.87]), [0.05, 0.05, 0.05, 0.05, 0.05, 0.05], light, {}, 6, 1);
    return;
  }
  b.lathe([[0, 0], [0.86, 0], [0.9, 0.06], [0.8, 0.3], [0.56, 0.68], [0.38, 0.92], [0.42, 1.08], [0.47, 1.25], [0.38, 1.44], [0.2, 1.54], [0, 1.54]], color, { scale: [1, 1, 0.88] }, 28);
  b.torus(0.89, 0.07, under, { at: [0, 0.07, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 0.88, 1] });
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * Math.PI * 2 + 0.26;
    b.tube([[0.37, 0.9], [0.56, 0.66], [0.8, 0.28], [0.88, 0.08]].map(([r, y]): V3 => [Math.sin(t) * r, y, Math.cos(t) * r * 0.88]), [0.02, 0.05, 0.075, 0.07], i % 2 ? shade : light, {}, 6, 2);
  }
  b.torus(0.37, 0.05, under, { at: [0, 0.93, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 0.88, 1] });
  b.torus(0.27, 0.075, under, { at: [0, 1.47, 0.02], rot: [Math.PI / 2, 0, 0], scale: [1, 0.9, 1] });
}

function arm(b: Builder, { dress, skin }: StatueLook, side: 1 | -1, hand: V3): void {
  const { kind, color, under } = dress;
  const shoulder: V3 = [side * 0.42, 1.34, 0];
  const [dx, dy, dz] = [hand[0] - shoulder[0], hand[1] - shoulder[1], hand[2]];
  const reach = Math.hypot(dx, dy, dz) || 1;
  // The elbow bends out and down, more the closer the hand.
  const bend = Math.max(0.08, 0.95 - reach) * 0.55;
  const elbow: V3 = [shoulder[0] + dx * 0.5 + side * bend, shoulder[1] + dy * 0.5 - bend * 0.8, dz * 0.42 - bend * 0.3];
  const back = (k: number): V3 => [hand[0] + (elbow[0] - hand[0]) * k, hand[1] + (elbow[1] - hand[1]) * k, hand[2] + (elbow[2] - hand[2]) * k];
  const wide = kind === 'robe';
  if (wide) {
    // A wide sleeve that hangs from the wrist.
    const [x, y, z] = back(0.3);
    b.tube([shoulder, elbow, [x, y - 0.06, z]], [0.17, 0.2, 0.25], color, {}, 11, 2);
    b.tube([back(0.36), back(0.24)].map(([px, py, pz]): V3 => [px, py - 0.06, pz]), [0.262, 0.262], mix(color, C.white, 0.16), {}, 12, 1);
    b.tube([back(0.4), back(0.21)].map(([px, py, pz]): V3 => [px, py - 0.05, pz]), [0.2, 0.2], under, {}, 10, 1);
    b.tube([back(0.4), back(0.05)], [0.1, 0.09], skin, {}, 8, 1);
  } else {
    b.tube([shoulder, elbow, back(0.22)], [0.17, 0.155, 0.135], color, {}, 10, 3);
    b.tube([back(0.26), back(0.14)], [0.12, 0.12], under, {}, 10, 1);
  }
  b.ball(wide ? 0.21 : 0.185, color, { at: shoulder }, 11);
  // A mitten with a thumb: fingers curl forward, the thumb is towards the middle.
  b.ball(0.125, skin, { at: hand, scale: [1, 1.05, 0.95] }, 9);
  const [x, y, z] = hand;
  b.tube([[x - side * 0.06, y - 0.02, z + 0.04], [x - side * 0.12, y + 0.07, z + 0.07], [x - side * 0.1, y + 0.14, z + 0.09]], [0.05, 0.05, 0.035], skin, {}, 6);
  for (const i of [0, 1, 2]) b.tube([[x + side * 0.08, y + 0.07 - i * 0.07, z + 0.02], [x + side * 0.06, y + 0.07 - i * 0.07, z + 0.11], [x - side * 0.02, y + 0.06 - i * 0.07, z + 0.125]], [0.042, 0.045, 0.036], skin, {}, 5, 1);
}

export const statue = (look: StatueLook): Model => ({
  draw: (b) => {
    plinth(b);
    b.group({ at: [look.x ?? 0, PLINTH, 0] }, () => {
      body(b, look);
      arm(b, look, 1, look.hands.left);
      arm(b, look, -1, look.hands.right);
      face(b, look);
      hairs(b, look);
      beards(b, look);
      look.holds?.(b);
    });
  },
  solid: { w: 2.6, d: 2.6 },
});
