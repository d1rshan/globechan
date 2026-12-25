import { Vector3, type Object3D } from 'three';
import type { Builder } from '../builder';
import type { Mover } from '../mover';
import { C } from '../palette';
import { footfall, fromInside } from '../parts/gait';

const COAT = '#efcb98';
const COAT_LOW = '#dcaf78';
const CREAM = '#fbe6c6';
const FUR = '#b98457';
const CLOTH = '#ef7f72';
const PINK = '#f58fa9';
const { sin, cos, max, min, abs, acos, atan2, hypot, PI } = Math;

const HIP = 1.34;
/** From hip to knee, and from there to the sole. */
const KNEE = 0.62;
const SHIN = 0.735;
/** Where the legs are: [side, front or back]. */
const LEGS = [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const;
const legAt = (s: number, f: number) => [s * 0.36, HIP, f > 0 ? 0.42 : -0.92] as const;

const [spot, tmp] = [new Vector3(), new Vector3()];

/** Bends a leg so that its sole is at (x, y, z) from the hip. The knee goes forward. */
function reach(leg: Object3D, shin: Object3D, { x, y, z }: Vector3): void {
  const far = hypot(x, y, z);
  const most = KNEE + SHIN - 0.002;
  const d = min(most, max(0.45, far));
  const bend = PI - acos((KNEE * KNEE + SHIN * SHIN - d * d) / (2 * KNEE * SHIN));
  leg.rotation.order = 'ZYX';
  leg.rotation.set(-atan2(z, hypot(x, y)) - atan2(SHIN * sin(bend), KNEE + SHIN * cos(bend)), 0, atan2(x, -y));
  shin.rotation.x = bend;
  // A little rubber in it, for the longest strides.
  leg.scale.y = min(1.1, max(1, far / most));
}

/** The barrel of its body: the saddle cloth is cut to the same shape. */
const TRUNK = { at: [0, 1.62, -0.26], scale: [0.82, 0.8, 1.28] } as const;
const EYE = [0.235, 0.09, 0.2] as const;

const pompom = (b: Builder, r: number, color: string, at: readonly [number, number, number]) => void b.blob(r, color, { at }, { lump: 0.07, detail: 1 });

function trunk(b: Builder) {
  b.ball(0.76, COAT, TRUNK, 14);
  b.ball(0.6, CREAM, { at: [0, 1.4, -0.24], scale: [0.86, 0.75, 1.4] }, 9);
  // The hump, soft as a bun, with its tuft: a back rest for whoever rides.
  b.ball(0.5, COAT, { at: [0, 2.04, -0.68], rot: [-0.1, 0, 0], scale: [0.88, 1.36, 0.96] }, 13);
  for (const [x, y, z, r] of [[0, 2.76, -0.78, 0.14], [0.09, 2.68, -0.68, 0.11]] as const) b.blob(r, FUR, { at: [x, y, z] }, { lump: 0.08 });

  // A string of pompoms round it, and a strap over the tail: it's mostly seen from behind.
  const wool = [C.teal, C.butter, CLOTH, C.white, C.lilac];
  b.group({ at: [0, 2.3, -0.7], rot: [-0.16, 0, 0], scale: [0.88, 1, 0.98] }, () => b.ring(11, 0.44, (i) => b.ball(0.078, wool[i % 5], {}, 5)));
  for (const s of [-1, 1]) {
    b.tube([[s * 0.5, 1.98, -0.72], [s * 0.4, 1.96, -1.02], [s * 0.2, 1.8, -1.21], [0, 1.73, -1.25]], [0.045, 0.045, 0.045, 0.045], CLOTH, {}, 5);
    for (const [x, y, z, i] of [[0.46, 1.92, -0.95, 0], [0.32, 1.8, -1.17, 1], [0.13, 1.68, -1.27, 4]] as const) b.ball(0.07, wool[i], { at: [s * x, y, z] }, 5);
  }

  // The cloth lies on its back and hangs down both sides: gold under, coral over, then a pink runner.
  const side = (turn: number) => Math.pow(abs(sin(turn)), 1.6);
  const cloth = (r: number, low: number, long: number, color: string) => b.cap(r, (turn) => 1.02 - long - (1.02 - long + low) * side(turn), color, { at: TRUNK.at, scale: TRUNK.scale }, { sides: 20, rows: 4 });
  cloth(0.79, 0.42, 0.02, C.butter);
  cloth(0.812, 0.3, -0.06, CLOTH);
  cloth(0.834, 0.12, -0.14, PINK);
  for (const s of [-1, 1]) {
    // Mirror work: little round mirrors in a row, following the curve.
    for (let i = -2; i <= 2; i++) {
      const turn = s * (PI / 2) + i * 0.27;
      const lat = 0.12;
      const r = 0.84;
      b.ball(0.055, i % 2 ? C.butter : C.white, { at: [sin(turn) * cos(lat) * r * 0.82, 1.62 + sin(lat) * r * 0.8, -0.26 + cos(turn) * cos(lat) * r * 1.28], rot: [0, turn, 0], scale: [1, 1, 0.45] }, 5);
    }
  }
  // The saddle: a fat cushion with a knob in front.
  b.lathe([[0, 0], [0.34, 0.01], [0.42, 0.08], [0.4, 0.17], [0.3, 0.2], [0, 0.18]], C.teal, { at: [0, 2.2, 0.02], scale: [1, 1, 0.9] }, 14);
  b.lathe([[0.38, -0.03], [0.44, 0], [0.38, 0.03]], C.butter, { at: [0, 2.29, 0.02], scale: [1, 1, 0.9] }, 14);
  b.tube([[0, 2.16, 0.4], [0, 2.36, 0.46], [0, 2.5, 0.44]], [0.07, 0.05, 0.05], C.wood, {}, 7);
  b.ball(0.085, C.gold, { at: [0, 2.54, 0.44] }, 9);
}

function neck(b: Builder) {
  // Down off the chest, and up again like a swan's.
  b.tube([[0, -0.02, -0.25], [0, -0.04, 0.12], [0, 0.18, 0.42], [0, 0.62, 0.54], [0, 1.04, 0.52]], [0.42, 0.36, 0.28, 0.225, 0.21], COAT, {}, 11, 3, COAT_LOW);
  // A shaggy throat.
  for (const [y, z, r] of [[0.06, 0.55, 0.12], [0.26, 0.66, 0.13], [0.48, 0.71, 0.12]] as const) b.blob(r, FUR, { at: [0, y, z - 0.03], scale: [0.8, 1.15, 0.7] }, { lump: 0.08 });
  // Strings of beads.
  b.group({ at: [0, 0.44, 0.5], rot: [0.35, 0, 0] }, () => {
    const beads = [C.butter, CLOTH, C.white, C.teal];
    b.ring(11, 0.285, (i) => b.ball(0.062, beads[i % 4], {}, 5));
  });
}

function head(b: Builder) {
  b.ball(0.33, COAT, { at: [0, 0.06, 0.04], scale: [0.95, 0.92, 1.08] }, 13);
  // A long soft nose, cream at the lips.
  b.tube([[0, 0.05, 0.1], [0, 0, 0.4], [0, -0.04, 0.6]], [0.27, 0.215, 0.195], COAT, {}, 12, 2);
  b.ball(0.215, CREAM, { at: [0, -0.05, 0.6], scale: [1.05, 0.84, 0.92] }, 12);
  for (const s of [-1, 1]) {
    b.ball(0.03, C.ink, { at: [s * 0.075, 0.03, 0.775], rot: [0, 0, s * 0.6], scale: [0.7, 1.2, 0.6] }, 5);
    // Big sleepy eyes. The lids are parts of their own.
    b.group({ at: [s * EYE[0], EYE[1], EYE[2]], rot: [0, s * 0.95, 0] }, () => {
      b.ball(0.115, C.ink, { scale: [1, 1.08, 0.7] }, 10);
      b.ball(0.036, C.white, { at: [s * -0.03, 0.045, 0.075], scale: [1, 1, 0.5] }, 7);
      b.ball(0.018, C.white, { at: [s * 0.03, -0.035, 0.078], scale: [1, 1, 0.5] }, 5);
    });
    b.ball(0.07, '#f7ab93', { at: [s * 0.225, -0.07, 0.38], rot: [0, s * 1.1, 0], scale: [1.1, 0.75, 0.35] }, 6);
  }
  // A mop of hair, a bridle, and a pompom on the nose.
  for (const [x, y, z, r] of [[0, 0.37, 0.02, 0.13], [0.09, 0.35, 0.1, 0.09], [-0.08, 0.35, 0.06, 0.11]] as const) b.blob(r, FUR, { at: [x, y, z] }, { lump: 0.08 });
  b.lathe([[0.215, -0.035], [0.245, 0], [0.215, 0.035]], CLOTH, { at: [0, 0, 0.42], rot: [PI / 2 - 0.12, 0, 0] }, 16);
  pompom(b, 0.095, CLOTH, [0, 0.25, 0.42]);
  for (const s of [-1, 1]) b.ball(0.06, C.butter, { at: [s * 0.235, 0, 0.42] }, 6);
}

const lid = (b: Builder) => {
  b.cap(0.127, () => -0.02, COAT, { scale: [1, 1.08, 0.76] }, { sides: 12, rows: 3 });
  // Lashes to be proud of.
  for (const x of [-0.8, -0.27, 0.27, 0.8]) b.tube([[sin(x) * 0.11, 0, cos(x) * 0.092], [sin(x) * 0.15, 0.012, cos(x) * 0.13], [sin(x) * 0.19, 0.055, cos(x) * 0.15]], [0.014, 0.012, 0.005], C.ink, {}, 3, 1);
};

const ear = (b: Builder) => void b.ball(0.1, COAT, { at: [0, 0.12, 0], scale: [0.72, 1.4, 0.5] }, 7).ball(0.06, '#f3b9a0', { at: [0, 0.12, 0.035], scale: [0.7, 1.5, 0.4] }, 6);

const fringe = (b: Builder) => {
  // Hung from the cloth's lower edge, along the curve of its side.
  const silk = [C.teal, C.butter, C.lilac, PINK];
  for (let i = -3; i <= 3; i++) {
    const at = [-abs(i) * abs(i) * 0.012, 0.012 * i * i, i * 0.165] as const;
    b.ball(0.05, C.white, { at }, 4);
    b.cone(0.062, 0.2, silk[(i + 4) % 4], { at: [at[0], at[1] - 0.2, at[2]] }, 5);
  }
};

/** Where the reins are tied: to the bridle, seen from the head. */
const BRIDLE = [0.235, 0, 0.42] as const;

/** One rein, one unit long, sagging a little. */
const rein = (b: Builder) => void b.tube([[0, 0, 0], [0, -0.1, 0.5], [0, 0, 1]], [0.022, 0.022, 0.022], CLOTH, {}, 4, 3);

export default {
  name: 'camel',
  voice: 'hooves',
  handling: { speed: 9.5, run: 15, accel: 14, brake: 24, glide: 16, turn: 3.2, steer: 16, pivot: 0.45, grip: 14, reverse: 2.6, radius: 1.3 },
  stride: 3.9,
  bob: 0,
  seat: [0, 2.29, 0.08],
  astride: true,
  view: 13,
  draw: trunk,
  parts: [
    ...LEGS.flatMap(([s, f]) => [
      {
        name: `leg${s}${f}`,
        at: legAt(s, f),
        draw: (b: Builder) => void b.tube([[-s * 0.1, 0.34, 0], [-s * 0.05, 0.14, 0], [0, -0.2, 0], [0, -KNEE, 0]], f > 0 ? [0.1, 0.23, 0.17, 0.125] : [0.14, 0.3, 0.21, 0.125], COAT, {}, 8, 2).ball(0.135, COAT_LOW, { at: [0, -KNEE, 0.02] }, 6),
      },
      {
        name: `shin${s}${f}`,
        on: `leg${s}${f}`,
        at: [0, -KNEE, 0] as const,
        draw: (b: Builder) => {
          b.tube([[0, 0, 0], [0, -0.3, 0], [0, -0.6, 0]], [0.12, 0.092, 0.105], COAT, {}, 7, 1);
          b.ball(0.185, FUR, { at: [0, -0.64, 0.05], scale: [0.95, 0.55, 1.2] }, 8);
          b.lathe([[0.1, -0.05], [0.145, -0.02], [0.145, 0.02], [0.1, 0.05]], s * f > 0 ? C.teal : CLOTH, { at: [0, -0.44, 0] }, 9);
          b.ball(0.05, C.butter, { at: [s * 0.13, -0.45, 0] }, 5);
        },
      },
    ]),
    { name: 'neck', at: [0, 1.66, 0.62], draw: neck },
    { name: 'head', on: 'neck', at: [0, 1.12, 0.52], draw: head },
    { name: 'jaw', on: 'head', at: [0, -0.1, 0.28], draw: (b) => void b.ball(0.16, CREAM, { at: [0, -0.06, 0.3], scale: [1, 0.55, 1.05] }, 9) },
    ...[-1, 1].flatMap((s) => [
      { name: `lid${s}`, on: 'head', at: [s * EYE[0], EYE[1], EYE[2]] as const, draw: lid },
      { name: `ear${s}`, on: 'head', at: [s * 0.22, 0.27, -0.08] as const, draw: ear },
      { name: `fringe${s}`, at: [s * 0.66, 1.3, -0.26] as const, draw: s > 0 ? fringe : (b: Builder) => void b.group({ rot: [0, PI, 0] }, () => fringe(b)) },
    ]),
    ...[-1, 1].flatMap((s) => [
      { name: `grip${s}`, at: [s * 0.27, 2.66, 0.47] as const, draw: (b: Builder) => void b.ball(0.05, C.butter, {}, 5) },
      { name: `rein${s}`, on: `grip${s}`, at: [0, 0, 0] as const, draw: rein },
    ]),
    {
      name: 'bell',
      on: 'neck',
      at: [0, 0.3, 0.78],
      draw: (b) => {
        b.lathe([[0.02, 0], [0.07, -0.03], [0.1, -0.13], [0.15, -0.21], [0.12, -0.22], [0, -0.2]].reverse() as [number, number][], C.gold, {}, 12);
        b.ball(0.04, C.woodDeep, { at: [0, -0.23, 0] }, 6);
      },
    },
    {
      name: 'tail',
      at: [0, 1.86, -1.17],
      draw: (b) => {
        b.tube([[0, 0.02, 0.06], [0, -0.14, -0.12], [0, -0.46, -0.16]], [0.07, 0.05, 0.035], COAT, {}, 7);
        b.blob(0.11, FUR, { at: [0, -0.54, -0.16], scale: [0.85, 1.5, 0.85] }, { lump: 0.08 });
        b.cyl(0.06, 0.06, 0.05, C.teal, { at: [0, -0.42, -0.155] }, 8);
      },
    },
  ],
  pose: (m, part) => {
    const { time: t, phase, stride, run, pace, turn, push, jolt, dangle, sway } = m;
    const body = part('body');
    const rest = 1 - stride;
    const walk = stride * (1 - run);
    const gallop = stride * run;

    const breath = sin(t * 1.7);
    // Lowest when a pair of feet is right under it.
    const dip = cos(phase * 2 - PI * 0.62);
    body.position.y += jolt * 0.7 - (0.05 + 0.055 * dip) * walk + (max(0, sin(phase + 0.6)) * 0.34 - 0.08) * gallop;
    body.rotation.x = -push * 0.04 - dangle * 0.12 + sin(phase * 2) * 0.025 * walk + sin(phase + 0.2) * 0.13 * gallop;
    body.rotation.y = sin(phase) * 0.05 * walk;
    // Rolls like a ship, over the feet it stands on.
    body.rotation.z = cos(phase - PI * 0.31) * 0.075 * walk - turn * 0.1 * pace;

    // Walking, both legs of a side go together. Galloping, the front pair and the back pair.
    for (const [s, f] of LEGS) {
      const ambling = (s > 0 ? 0 : PI) + (f > 0 ? 0 : -0.25);
      const galloping = (f > 0 ? 0 : PI + 0.4) + (s > 0 ? 0 : 0.75);
      const { z, lift, swing } = footfall(phase + ambling + (galloping - ambling) * run, m.step, 0.31 - 0.08 * run);
      const [x, y, rest] = legAt(s, f);
      // Feet stay put on the ground while the body sways over them, and come closer together under it.
      spot.set(x * (1 - 0.12 * walk), lift * (0.32 + 0.2 * run) * (1.25 - 0.5 * swing) * stride, rest + z * stride);
      fromInside(body, spot).sub(tmp.set(x, y, rest));
      reach(part(`leg${s}${f}`), part(`shin${s}${f}`), spot);
    }

    // The neck swings against the body; the head stays level and looks where it's going, or about.
    const gaze = rest * (sin(t * 0.43) + sin(t * 0.29 + 1)) * 0.5;
    const about = Math.sign(gaze) * max(0, abs(gaze) - 0.25);
    const call = sin(min(1, m.call * 1.4) * PI);
    const neck = part('neck');
    neck.rotation.set(sin(phase * 2 + 0.7) * 0.09 * walk - sin(phase) * 0.17 * gallop + 0.32 * run - call * 0.22 + breath * 0.012 * rest + push * 0.08, turn * 0.34 - body.rotation.y * 1.6 + about * 0.5, -body.rotation.z * 0.8);
    const head = part('head');
    head.scale.setScalar(1.14);
    head.rotation.set(-neck.rotation.x * 0.75 + sin(phase * 2 + 1.6) * 0.05 * walk - call * 0.3 + sin(t * 0.61) * 0.05 * rest, turn * 0.2 + about * 0.5, -sway * 0.25 + sin(t * 0.5) * 0.05 * rest);

    // The reins go from the rider's hands to the bridle. With nobody there they lie on the saddle's knob.
    const held = m.riding ? 1 : 0;
    neck.updateMatrix();
    head.updateMatrix();
    for (const s of [-1, 1]) {
      const grip = part(`grip${s}`);
      if (!held) grip.position.set(s * 0.09, 2.5, 0.47);
      else grip.position.y += sin(phase * 2 + 0.7) * 0.03 * stride;
      spot.set(s * BRIDLE[0], BRIDLE[1], BRIDLE[2]).applyMatrix4(head.matrix).applyMatrix4(neck.matrix).sub(grip.position);
      const line = part(`rein${s}`);
      const far = spot.length();
      line.rotation.order = 'YXZ';
      line.rotation.set(-Math.asin(spot.y / far), atan2(spot.x, spot.z), 0);
      line.scale.set(1, held ? 1 : 2.4, far);
    }

    // Chews for a while, then thinks about it.
    const chewing = rest * (sin(t * 0.37) > -0.2 ? 1 : 0) * (1 - call);
    const jaw = part('jaw');
    jaw.position.x += sin(t * 5.2) * 0.035 * chewing;
    jaw.rotation.x = (0.05 + 0.05 * sin(t * 10.4)) * chewing + call * 0.42 + 0.06 * gallop;

    const beat = t % 4.3;
    const blink = max(0, 1 - abs(beat - 0.14) / 0.14);
    for (const s of [-1, 1]) {
      const lid = part(`lid${s}`);
      lid.rotation.order = 'YXZ';
      // Half shut by nature, wide awake at a gallop.
      lid.rotation.set(-0.12 - 0.35 * run - call * 0.3 + (0.95 + 0.35 * run) * blink, s * 0.95, 0);
      const ear = part(`ear${s}`);
      const twitch = max(0, 1 - abs(((t + (s > 0 ? 0 : 1.9)) % 3.7) - 0.2) / 0.2);
      ear.rotation.set(-0.15 - 0.7 * run + twitch * 0.5 * sin(t * 30), s * 0.5, -s * (0.75 + dangle * 0.2 * s + twitch * 0.2));
      part(`fringe${s}`).rotation.set(0, 0, s * 0.1 + sway * 0.7 + cos(phase) * 0.16 * stride + sin(t * 1.3 + s) * 0.03);
    }
    part('bell').rotation.set(-neck.rotation.x + dangle + sin(phase * 2) * 0.3 * stride, 0, sway + cos(phase) * 0.25 * stride);

    const flick = max(0, 1 - abs((t % 5.1) - 0.45) / 0.45) * rest;
    part('tail').rotation.set(0.1 + 0.55 * run + sin(phase * 2) * 0.12 * stride - body.rotation.x, 0, sin(t * 1.1) * 0.12 + sin(t * 13) * 0.75 * flick + cos(phase) * 0.18 * stride);
  },
} satisfies Mover;
