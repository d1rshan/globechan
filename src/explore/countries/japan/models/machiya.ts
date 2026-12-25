import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const [TIMBER, TIMBER_LIT, DARK] = ['#8a6a58', '#a88068', '#6a5148'];
const [PLASTER, PAPER, GLOW] = ['#fbf3e2', '#fff8e6', '#ffe3a8'];
const [TILE, RIB, RIDGE] = ['#8f9bb8', '#a5b0c9', '#737f9f'];

/** Slats over a lit paper screen, w × h, standing on `at` and facing +z. */
function lattice(b: Builder, x: number, y: number, z: number, w: number, h: number, n: number): void {
  b.group({ at: [x, y, z] }, () => {
    const flat = (x0: number, x1: number, y0: number, y1: number, at: number, color: string, foot?: string) => b.relief([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 0, color, { at: [0, 0, at] }, foot);
    b.box(w + 0.16, h + 0.16, 0.08, DARK, { at: [0, -0.08, 0] }, 0);
    flat(-w / 2, w / 2, 0, h, 0.05, PAPER, GLOW);
    for (let i = 0; i < n; i++) flat(((i + 0.5) / n - 0.5) * w - 0.045, ((i + 0.5) / n - 0.5) * w + 0.045, 0, h, 0.075, TIMBER);
    flat(-w / 2, w / 2, h * 0.62, h * 0.62 + 0.07, 0.095, TIMBER_LIT);
  });
}

/** A flat strip of wood on a wall that faces +z. */
const strip = (b: Builder, x: number, y: number, z: number, w: number, h: number, color: string) => b.relief([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], 0, color, { at: [x, y, z] });

/** A round little shrub in a pot. */
function shrub(b: Builder, x: number, z: number, r: number, pot: string, leaves: string): void {
  b.cyl(r, r * 0.7, r * 1.3, pot, { at: [x, 0.02, z] }, 6).blob(r * 1.35, leaves, { at: [x, r * 2.2, z] }, { detail: 0, foot: '#62b088', seed: x });
}

/** A small roof that leans on a wall facing +z, on two brackets. */
function awning(b: Builder, x: number, y: number, w: number, d: number, color: string, rib: string): void {
  b.group({ at: [x, y, 1.7], rot: [0.45, 0, 0] }, () => {
    b.box(w, 0.1, d, color, { at: [0, 0, d / 2] }, 0).box(w + 0.06, 0.12, 0.08, C.marble, { at: [0, -0.02, d] }, 0);
    const n = Math.round(w / 0.42);
    for (let i = 0; i < n; i++) b.sheet([[((i + 0.5) / n - 0.5) * w - 0.07, 0.112, 0], [((i + 0.5) / n - 0.5) * w + 0.07, 0.112, 0], [((i + 0.5) / n - 0.5) * w + 0.07, 0.112, d], [((i + 0.5) / n - 0.5) * w - 0.07, 0.112, d]], rib, [0, 1, 0]);
  });
}

/** A gabled roof of round tiles, a little hollow, with its ridge along x. */
function roof(b: Builder): void {
  const [half, over] = [2.12, 2.15];
  // [out from the ridge, height]
  const slope = [[0, 1.42], [1.05, 0.68], [over, 0.14]] as const;
  for (const turn of [0, Math.PI])
    b.group({ rot: [0, turn, 0] }, () => {
      b.loft(slope.map(([z, y]) => [[-half, y, z], [half, y, z]] as const), TILE, {}, undefined, true);
      b.loft([...slope].reverse().map(([z, y]) => [[-half, y - 0.14, z], [half, y - 0.14, z]] as const), C.marbleShade, {}, undefined, true);
      b.sheet([[-half, 0, over], [half, 0, over], [half, 0.14, over], [-half, 0.14, over]], C.marble, [0, 0, 1]);
      for (let i = 0; i < 8; i++) b.tube(slope.map(([z, y], k) => [(i - 3.5) * 0.53, y + 0.02, z + (k === 2 ? 0.05 : 0)] as const), [0.09, 0.09, 0.1], RIB, {}, 4, 1);
      // The plaster under it, on this side's end, behind a thick edge.
      b.group({ rot: [0, Math.PI / 2, 0] }, () => {
        b.relief([[-1.65, 0.1], [1.65, 0.1], [1.65, 0.3], [1.05, 0.58], [0, 1.32], [-1.05, 0.58], [-1.65, 0.3]], 0.1, PLASTER, { at: [0, 0, 1.6] });
        for (const s of [-1, 1]) b.tube(slope.map(([z, y]) => [s * z, y - 0.02, half] as const), [0.15, 0.13, 0.15], RIDGE, {}, 4, 1);
        b.ball(0.15, RIDGE, { at: [0, 1.1, half + 0.02], scale: [1, 1.25, 0.5] }, 6);
      });
    });
  b.tube([[-half - 0.22, 1.66, 0], [0, 1.54, 0], [half + 0.22, 1.66, 0]], [0.22, 0.17, 0.22], RIDGE, {}, 6, 1);
}

export default {
  // A town house: a shop's lattice front under tiled eaves, plaster above, and a yard door behind.
  draw: (b) => {
    b.box(3.9, 0.18, 4, C.stone, {}, 0);
    b.box(3.5, 2.1, 3.5, TIMBER, { at: [0, 0.12, 0] }, 0).box(3.36, 1.5, 3.3, PLASTER, { at: [0, 2.2, -0.05] }, 0);
    for (const x of [-1.72, 1.72]) for (const z of [-1.7, 1.6]) b.box(0.17, 3.55, 0.17, DARK, { at: [x, 0.12, z] }, 0);
    b.group({ at: [0, 2.12, 1.55] }, () => {
      // The lower eaves, only along the street.
      b.group({ rot: [0.42, 0, 0] }, () => {
        b.box(3.95, 0.12, 1.05, TILE, { at: [0, 0.1, 0.42] }, 0).box(4, 0.13, 0.1, C.marble, { at: [0, 0.05, 0.96] }, 0);
        for (let i = 0; i < 7; i++) b.box(0.15, 0.09, 1.08, RIB, { at: [(i - 3) * 0.57, 0.19, 0.42] }, 0);
      });
    });
    b.group({ at: [0, 3.6, -0.05] }, () => roof(b));

    // The front: a sliding door behind a cloth, lattice beside it, slits in the plaster above.
    b.box(1.1, 1.75, 0.08, '#54443f', { at: [0.95, 0.15, 1.74] }, 0);
    for (let i = 0; i < 3; i++) b.box(0.34, 0.72 - (i % 2) * 0.03, 0.05, '#5b7fc0', { at: [0.95 + (i - 1) * 0.37, 1.22, 1.83] }, 0);
    b.cyl(0.17, 0.17, 0.02, PAPER, { at: [0.95, 1.58, 1.86], rot: [Math.PI / 2, 0, 0] }, 8);
    lattice(b, -0.68, 0.45, 1.75, 1.7, 1.35, 8);
    for (const x of [-0.82, 0.82]) lattice(b, x, 2.75, 1.61, 1.05, 0.6, 5);
    b.lathe([[0.1, 0], [0.22, 0.12], [0.22, 0.42], [0.1, 0.54]], '#ff8f70', { at: [1.75, 1.35, 2] }, 7, C.butter);
    b.box(0.03, 0.4, 0.03, DARK, { at: [1.75, 1.87, 2] }, 0);
    shrub(b, -1.6, 2.02, 0.2, '#e09a78', '#a3dba0');

    // Boards below and a timber frame above, on the three sides that aren't the shop's.
    for (const turn of [0.5, 1, 1.5])
      b.group({ rot: [0, turn * Math.PI, 0] }, () => {
        for (let i = 0; i < 7; i++) strip(b, (i - 3) * 0.5, 0.12, 1.757, 0.07, 2.05, i % 2 ? TIMBER_LIT : DARK);
        const wall = turn === 1 ? 1.705 : 1.69;
        strip(b, 0, 2.1, 1.765, 3.4, 0.14, DARK);
        strip(b, 0, 2.92, wall, 3.3, 0.1, TIMBER);
        for (const x of [-0.62, 0.62]) strip(b, x, 2.2, wall, 0.1, 1.5, TIMBER);
      });

    // Its left: a lean-to over the crates, and a slatted window high up.
    b.group({ rot: [0, -Math.PI / 2, 0] }, () => {
      awning(b, -0.35, 2, 2.3, 0.68, '#b98f74', '#d3ab8c');
      lattice(b, 0.95, 0.85, 1.76, 0.8, 0.85, 3);
      lattice(b, 0, 2.5, 1.7, 1, 0.62, 5);
      ([[-0.95, 0, 0.6, 0.5, '#d9b48c'], [-0.3, 0, 0.56, 0.44, '#c99f78'], [-0.72, 0.5, 0.56, 0.42, '#e6c79c']] as const).forEach(([x, y, w, h, color]) => {
        b.box(w, h, 0.46, color, { at: [x, y, 1.98] }, 0);
        strip(b, x, y + h * 0.45, 2.215, w, 0.06, TIMBER);
      });
      for (const x of [-0.72]) b.blob(0.17, C.tangerine, { at: [x, 0.98, 2] }, { detail: 0, lump: 0 });
    });

    // Its right: washing on a pole, and a vine that has climbed the drainpipe.
    b.group({ rot: [0, Math.PI / 2, 0] }, () => {
      lattice(b, -0.45, 0.8, 1.76, 1.35, 0.85, 5);
      b.box(2.7, 0.06, 0.06, '#c9b26a', { at: [-0.2, 3.1, 2.02] }, 0);
      for (const x of [-1.4, 1]) b.box(0.07, 0.07, 0.4, DARK, { at: [x, 3.03, 1.86] }, 0);
      ([[-1.05, 0.5, 0.82, '#ffffff'], [-0.4, 0.62, 0.62, '#7fa9e6'], [0.2, 0.42, 0.9, '#ffb9a8'], [0.68, 0.36, 0.58, '#ffe09a']] as const).forEach(([x, w, h, color], i) => b.box(w, h, 0.05, color, { at: [x, 3.12 - h, 2.02], rot: [i % 2 ? -0.06 : 0.06, 0, 0] }, 0));
      b.box(0.11, 3.5, 0.11, '#c98a6a', { at: [1.5, 0.1, 1.86] }, 0);
      ([[1.38, 0.35, 0.36], [1.2, 0.95, 0.32], [1.45, 1.5, 0.33], [1.28, 2.05, 0.28]] as const).forEach(([x, y, r], i) => b.blob(r, i % 2 ? '#b8e4a8' : '#97d59b', { at: [x, y, 1.86], scale: [1, 1, 0.6] }, { detail: 0, foot: '#62b088', seed: i }));
    });

    // The back: a kitchen door under its own tiles, a balcony with bedding out to air, a rain barrel.
    b.group({ rot: [0, Math.PI, 0] }, () => {
      b.box(0.9, 1.65, 0.1, DARK, { at: [-0.85, 0.12, 1.75] }, 0);
      strip(b, -0.85, 0.2, 1.81, 0.72, 1.5, '#c39a76');
      strip(b, -0.85, 0.95, 1.82, 0.72, 0.07, DARK);
      awning(b, -0.85, 1.98, 1.4, 0.6, TILE, RIB);
      lattice(b, 0.6, 0.85, 1.76, 1, 0.8, 4);
      b.cyl(0.29, 0.25, 0.68, '#c39a76', { at: [1.42, 0, 2.02] }, 7).cyl(0.3, 0.3, 0.07, '#8fd0ea', { at: [1.42, 0.66, 2.02] }, 7);
      shrub(b, -0.05, 2.05, 0.18, '#7fa9dc', '#ff9fb0');
      lattice(b, 0.55, 2.62, 1.71, 1.5, 0.82, 5);
      b.box(1.9, 0.1, 0.5, TIMBER, { at: [0.55, 2.32, 1.95] }, 0).box(1.9, 0.08, 0.08, TIMBER_LIT, { at: [0.55, 2.8, 2.17] }, 0);
      for (const x of [-0.36, 1.46]) b.box(0.08, 0.42, 0.08, TIMBER_LIT, { at: [x, 2.4, 2.17] }, 0);
      b.box(0.72, 0.52, 0.16, '#ff9d8a', { at: [0.1, 2.42, 2.19] }, 0).box(0.72, 0.16, 0.17, '#ffffff', { at: [0.1, 2.8, 2.19] }, 0);
    });
  },
  solid: { w: 4.4, d: 4.4 },
} satisfies Model;
