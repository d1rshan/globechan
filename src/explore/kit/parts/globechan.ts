/** How globechan is drawn, piece by piece, each around its own joint. How they move is in ../traveller.ts. */
import type { Builder } from '../builder';
import { C } from '../palette';

const { PI } = Math;

/** The head's size and its middle, seen from the neck. */
export const HEAD = { r: 0.57, y: 0.5 };

// The logo's colours, a little stronger: most of the time they're seen from the shady side. Peach for its
// yellow-green, which turns olive there.
const LOOK = { sea: '#b6e3fd', mint: '#baf2c8', peach: '#ffdccb', lavender: '#e0d7ff', blush: '#ffa99c', gloss: '#e6f6ff' };
const [TANGERINE_LIGHT, TEAL_LIGHT] = ['#ffb765', '#5fd0c0'];

/** Draws on the ball's surface: `yaw` around it from the face, `pitch` up, `roll` turned on the spot. */
const on = (b: Builder, yaw: number, pitch: number, fn: () => void, roll = 0) =>
  void b.group({ rot: [0, yaw, 0] }, () => b.group({ rot: [-pitch, 0, roll] }, fn));

type Outline = readonly (readonly [number, number])[];
const BIG: Outline = [[-0.5, 0.35], [-0.1, 0.5], [0.3, 0.42], [0.5, 0.12], [0.3, -0.08], [0.22, -0.45], [-0.02, -0.6], [-0.18, -0.25], [-0.48, -0.05]];
const BEAN: Outline = [[-0.3, 0.3], [0.1, 0.36], [0.42, 0.2], [0.36, -0.12], [0.1, -0.2], [-0.1, -0.38], [-0.34, -0.15]];
const ISLE: Outline = [[-0.2, 0.22], [0.15, 0.25], [0.28, 0], [0.1, -0.25], [-0.2, -0.18]];

/** The logo's globe: friendly lands with a white edge. The face stays clear. */
export function globe(b: Builder): void {
  const { r } = HEAD;
  b.group({ at: [0, HEAD.y, 0] }, () => {
    b.ball(r, LOOK.sea, {}, 28);
    const land = (shape: Outline, color: string, yaw: number, pitch: number, size = 1, roll = 0) =>
      on(
        b, yaw, pitch,
        () => {
          const at = (k: number) => shape.map(([x, y]) => [x * k * size, y * k * size] as const);
          b.patch(r, at(1.14), C.white, {}, 0.014, 3);
          b.patch(r, at(1), color, {}, 0.034, 3);
        },
        roll
      );
    land(BEAN, LOOK.mint, -0.8, 0.72, 0.95, 0.3);
    land(ISLE, LOOK.lavender, 0.95, 0.78, 1.05, 0.4);
    land(BIG, LOOK.mint, 1.85, 0.0, 0.95);
    land(BIG, LOOK.peach, -1.95, -0.08, 0.9, 0.3);
    land(BIG, LOOK.lavender, -2.95, 0.62, 0.72, 1.6);
    land(BEAN, LOOK.mint, 2.75, -0.12, 0.8, 0.3);
    on(b, 0.2, 0.72, () => b.ball(0.1, LOOK.gloss, { at: [0, 0, r - 0.008], scale: [1.35, 0.7, 0.14] }, 9), 0.25);
    for (const s of [-1, 1]) on(b, s * 0.78, -0.42, () => b.ball(0.085, LOOK.blush, { at: [0, 0, r - 0.004], scale: [1.15, 0.72, 0.16] }, 9));
    on(b, 0, -0.32, () => {
      // Two little bumps: a cat's smile.
      for (const s of [-1, 1]) b.tube([[0, 0.02, r + 0.006], [s * 0.01, -0.004, r + 0.006], [s * 0.034, -0.015, r + 0.005], [s * 0.058, -0.004, r + 0.004], [s * 0.068, 0.02, r + 0.002]], [0.013, 0.013], C.ink, {}, 5, 2);
    });
  });
}

const EYE = { yaw: 0.47, pitch: -0.15 };
const eyeSpot = (s: number) => {
  const { yaw, pitch } = EYE;
  return [Math.sin(s * yaw) * Math.cos(pitch) * HEAD.r, HEAD.y + Math.sin(pitch) * HEAD.r, Math.cos(yaw) * Math.cos(pitch) * HEAD.r] as const;
};
/** One joint per eye, so it can blink. */
export const eyeAt = eyeSpot;
export const eye = (s: number) => (b: Builder) =>
  on(b, s * EYE.yaw, EYE.pitch, () => {
    b.ball(0.117, C.ink, { scale: [0.86, 1.22, 0.36] }, 13);
    b.ball(0.026, '#6f86c4', { at: [0, -0.074, 0.033], scale: [1.8, 0.95, 0.5] }, 6);
    b.ball(0.044, C.white, { at: [0.026, 0.054, 0.034], scale: [1, 1.15, 0.5] }, 8);
    b.ball(0.019, C.white, { at: [-0.036, -0.022, 0.04], scale: [1, 1, 0.5] }, 6);
  });
/** The same eye when it's delighted: ^ */
export const gladEye = (s: number) => (b: Builder) =>
  on(b, s * EYE.yaw, EYE.pitch, () => b.tube([[-0.082, -0.045, 0.008], [-0.055, 0.03, 0.018], [0, 0.062, 0.022], [0.055, 0.03, 0.018], [0.082, -0.045, 0.008]], [0.02, 0.026, 0.027, 0.026, 0.02], C.ink, {}, 6, 2));

/** Two leaves on a stem, on top. */
export const sprout = (b: Builder) => {
  b.tube([[0, -0.03, 0], [0.012, 0.06, 0], [0, 0.13, 0]], [0.04, 0.03, 0.03], C.leafDeep, {}, 8);
  for (const s of [-1, 1]) b.ball(0.175, s < 0 ? C.leaf : C.leafLight, { at: [s * 0.15, 0.175, 0], rot: [0, 0, s * 0.42], scale: [1, 0.3, 0.72] }, 10);
};

/** A round jumper with a belly pocket, and the scarf around its neck. */
export const jumper = (b: Builder) => {
  b.lathe([[0, -0.13], [0.2, -0.125], [0.3, -0.07], [0.345, 0.02], [0.35, 0.11], [0.32, 0.22], [0.26, 0.32], [0, 0.4]], C.teal, {}, 20);
  b.patch(0.345, [[-0.3, 0.16], [0, 0.18], [0.3, 0.16], [0.46, -0.16], [0.26, -0.24], [-0.26, -0.24], [-0.46, -0.16]], TEAL_LIGHT, { at: [0, 0.06, 0] }, 0.026, 2);
  // The backpack's straps.
  for (const s of [-1, 1]) b.tube([[s * 0.2, 0.3, 0.02], [s * 0.2, 0.24, 0.24], [s * 0.21, 0.08, 0.29], [s * 0.23, -0.03, 0.2]], [0.045, 0.045, 0.045, 0.04], C.tangerine, {}, 6, 2);
  b.group({ at: [0, 0.3, 0] }, () => {
    b.torus(0.27, 0.085, C.butter, { rot: [PI / 2, 0, 0], scale: [1, 1, 0.95] });
    b.ball(0.095, C.butter, { at: [-0.23, -0.03, -0.23], scale: [1, 0.95, 0.8] }, 7);
  });
};

/** The scarf's tail: short soft pieces, one hanging on the other, so that it can flow. */
export const TAIL = { pieces: 5, long: 0.1 };
export const tail = (i: number) => (b: Builder) => {
  const { pieces, long } = TAIL;
  const last = i === pieces - 1;
  // All as wide, overlapping: unbent it is one smooth band. The stripe is a touch thicker, to lie on top.
  const [color, more] = i === pieces - 2 ? [C.tangerine, 0.008] : [C.butter, 0];
  b.box(0.17 + more, long + 0.05, 0.062 + more, color, { at: [0, -long - 0.025, 0] }, 0.03);
  // A fringe of soft bobbles.
  if (last) for (const x of [-0.06, 0, 0.06]) b.ball(0.036, C.white, { at: [x, -long - 0.035, 0], scale: [0.95, 1.3, 0.8] }, 6);
};

/** A trouser leg, one unit long: it reaches from the hip into the boot. */
export const leg = (b: Builder) => void b.cyl(0.125, 0.1, 1, C.tealDeep, { at: [0, -1, 0] }, 10);

export const arm = (s: number) => (b: Builder) => {
  b.ball(0.125, C.teal, { at: [0, -0.07, 0], scale: [0.95, 1.25, 0.95] }, 10);
  b.ball(0.112, TEAL_LIGHT, { at: [0, -0.165, 0], scale: [1, 0.4, 1] }, 9);
  b.ball(0.115, C.white, { at: [0, -0.245, 0.005], scale: [1, 0.95, 1.05] }, 10);
  b.ball(0.045, C.white, { at: [-s * 0.07, -0.21, 0.08] }, 6);
};

export const boot = (b: Builder) => {
  b.ball(0.185, C.tangerine, { at: [0, -0.055, 0.055], scale: [0.95, 0.74, 1.24] }, 12);
  b.cyl(0.125, 0.13, 0.1, C.tangerine, { at: [0, -0.03, -0.02] }, 12);
  b.ball(0.155, C.white, { at: [0, 0.075, -0.02], scale: [1, 0.36, 1] }, 10);
  b.ball(0.18, C.white, { at: [0, -0.15, 0.055], scale: [0.98, 0.24, 1.26] }, 10);
};

/** The joint is where it touches the back. */
export const backpack = (b: Builder) => {
  b.box(0.45, 0.46, 0.27, C.tangerine, { at: [0, -0.26, -0.13] }, 0.13);
  b.box(0.49, 0.22, 0.31, TANGERINE_LIGHT, { at: [0, 0.03, -0.135] }, 0.1);
  b.box(0.29, 0.19, 0.1, C.butter, { at: [0, -0.2, -0.27] }, 0.045);
  b.ball(0.045, C.white, { at: [0, 0.055, -0.295] }, 7);
  b.box(0.1, 0.22, 0.2, TANGERINE_LIGHT, { at: [0.25, -0.22, -0.13] }, 0.045);
};

/** A pinwheel's stick, from the pack's side pocket; the joint is its foot. */
export const PINWHEEL = [0, 0.47, -0.06] as const;
export const stick = (b: Builder) => void b.tube([[0, 0, 0], PINWHEEL], [0.026, 0.026], C.white, {}, 8, 1);
/** The wheel itself, facing back: it turns around z. */
export const pinwheel = (b: Builder) => {
  // Each blade is half a petal, straight on one side, with its corner folded in to the middle.
  const blade = [[0, 0], [0, 0.28], [0.07, 0.275], [0.135, 0.235], [0.165, 0.17], [0.13, 0.09]] as const;
  const fold = [[0, 0], [0.03, 0.2], [0.09, 0.225], [0.14, 0.17], [0.115, 0.08]] as const;
  const cut = (plan: Outline, deep: number, color: string, z: number) => b.prism(plan.map(([x, y]) => [x, -y] as const), deep, color, { at: [0, 0, z], rot: [PI / 2, 0.25, 0] });
  [[C.coral, '#ffb3a6'], [C.butter, '#ffe9a8'], ['#8fdcaa', LOOK.mint], ['#b9a8f0', LOOK.lavender]].forEach(([deep, light], i) =>
    b.group({ rot: [0, 0, (i * PI) / 2] }, () => {
      cut(blade, 0.026, light, 0);
      cut(fold, 0.026, deep, -0.024);
    })
  );
  b.ball(0.055, C.tangerine, { at: [0, 0, -0.05] }, 8);
};

/** A toy plane, flying along +z. */
export const plane = (b: Builder) => {
  b.ball(0.1, C.white, { scale: [0.8, 0.8, 1.7] }, 8);
  b.ball(0.062, LOOK.sea, { at: [0, 0.045, 0.06], scale: [0.9, 0.9, 1.1] }, 7);
  b.box(0.46, 0.04, 0.13, C.coral, { at: [0, -0.02, 0] }, 0.02);
  b.box(0.2, 0.034, 0.08, C.coral, { at: [0, 0.02, -0.14] }, 0);
  b.box(0.036, 0.12, 0.09, C.coral, { at: [0, 0.03, -0.14] }, 0);
  b.ball(0.034, C.butter, { at: [0, 0, 0.17] }, 6);
};
