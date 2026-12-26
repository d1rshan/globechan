/**
 * The moped that brings noodles to people's doors. The carrier behind the seat (a demaeki) hangs the
 * food box on springs, so the soup stays level while the moped leans.
 */
import type { Object3D } from 'three';
import type { Builder } from '../../../kit/builder';
import type { Mover } from '../../../kit/mover';
import { C } from '../../../kit/palette';
import { steam } from '../../../kit/parts/food';
import { wheel } from '../../../kit/parts/wheel';

const BLUE = '#86b1e2';
const BLUE_LOW = '#6b98cf';
const CREAM = '#fff6df';
const CREAM_LOW = '#eedfc2';
const SEAT = '#b9675a';
const CHROME = '#dfe4ee';
const SILVER = '#e6eaf2';
const SILVER_LOW = '#c5ccdb';
const FRAME = '#5fb59b';
const RED = '#ec6a55';
const INDIGO = '#5f74c4';

const R = 0.45;
const FRONT = 1.14;
const REAR = -1.02;
/** Where the handlebar and the fork turn, and where the box hangs. */
const HEAD = [0, 1.3, 0.68] as const;
const HANG = [0, 2.34, -1.25] as const;
const SPRING = 0.24;

/** A mudguard: part of a hoop around a wheel, from one share of a half turn to another (0 is in front). */
function guard(b: Builder, color: string, from: number, to: number, wide: number): void {
  const far = R + 0.08;
  const hoop = (x: number, r: number) => Array.from({ length: 8 }, (_, i) => {
    const a = (from + ((to - from) * i) / 7) * Math.PI;
    return [x, Math.sin(a) * r, Math.cos(a) * r] as const;
  });
  b.loft([hoop(wide, far - 0.13), hoop(wide * 0.92, far), hoop(0, far + 0.06), hoop(-wide * 0.92, far), hoop(-wide, far - 0.13)], color, {}, undefined, true);
}

/** A bowl of noodles, painted on a flat side: facing +z. */
function bowlSign(b: Builder, r: number, z: number): void {
  const half = Array.from({ length: 9 }, (_, i) => [Math.cos(Math.PI + (i / 8) * Math.PI) * r, Math.sin(Math.PI + (i / 8) * Math.PI) * r * 0.78] as const);
  b.relief([...half, [r * 1.12, 0], [r * 1.12, r * 0.14], [-r * 1.12, r * 0.14], [-r * 1.12, 0]], 0.02, RED, { at: [0, 0, z] });
  b.box(r * 0.9, r * 0.2, 0.02, RED, { at: [0, -r * 0.92, z + 0.01] }, 0);
  b.box(r * 1.5, r * 0.13, 0.03, '#ffe3a1', { at: [0, r * 0.13, z + 0.01] }, 0);
  for (const x of [-0.45, 0, 0.45]) b.tube([[x * r, r * 0.42, z], [x * r + r * 0.13, r * 0.62, z], [x * r - r * 0.05, r * 0.82, z], [x * r + r * 0.05, r * 1, z]], [0.012, 0.024, 0.024, 0.008], RED, {}, 4, 1);
}

function moped(b: Builder): void {
  // One low tube from the handlebar to the seat, for stepping through.
  b.tube([[0, 1.2, 0.66], [0, 0.92, 0.55], [0, 0.62, 0.26], [0, 0.62, -0.1], [0, 0.78, -0.4]], [0.1, 0.12, 0.14, 0.15, 0.2], BLUE, {}, 9, 2, BLUE_LOW);
  // The tank and the tail.
  b.box(0.4, 0.42, 0.86, BLUE, { at: [0, 0.5, -0.42] }, 0.15);
  b.box(0.44, 0.16, 0.95, BLUE, { at: [0, 0.8, -0.72], rot: [0.05, 0, 0] }, 0.07);
  for (const s of [-1, 1]) {
    b.ball(0.2, CREAM, { at: [s * 0.17, 0.7, -0.4], scale: [0.42, 0.72, 1.15] }, 10);
    b.ball(0.05, C.tangerine, { at: [s * 0.255, 0.7, -0.4], scale: [0.4, 1, 1] }, 7);
  }
  b.group({ at: [0, R, REAR] }, () => guard(b, BLUE, 0.2, 1.02, 0.17));

  // The leg shield: a big cream apron, its wings swept back.
  const across = [-1, -0.75, -0.4, 0, 0.4, 0.75, 1];
  const apron = ([[1.24, 0.6, 0.17], [1.08, 0.66, 0.31], [0.82, 0.6, 0.4], [0.55, 0.42, 0.42], [0.4, 0.26, 0.35]] as const).map(([y, z, w]) => across.map((u) => [u * w, y, z - 0.24 * Math.abs(u) ** 2.2] as const));
  b.loft([...apron].reverse(), CREAM, {}, CREAM_LOW, true);
  b.tube([...apron.map((r) => r[6]), ...[...apron].reverse().map((r) => r[0])], [0.028, 0.032, 0.032, 0.028], CREAM_LOW, {}, 5, 1);

  // The engine, its fins, and the footrests.
  b.cyl(0.15, 0.17, 0.4, C.rock, { at: [0, 0.42, -0.1], rot: [Math.PI / 2 - 0.1, 0, 0] }, 10);
  for (let i = 0; i < 3; i++) b.cyl(0.2, 0.2, 0.045, CHROME, { at: [0, 0.43, 0.04 + i * 0.09], rot: [Math.PI / 2 - 0.1, 0, 0] }, 10);
  b.cyl(0.17, 0.17, 0.44, C.rockDeep, { at: [-0.22, 0.4, -0.16], rot: [0, 0, -Math.PI / 2] }, 11);
  b.tube([[-0.44, 0.3, 0], [0.44, 0.3, 0]], [0.045, 0.045], C.ink, {}, 6, 1);
  // The chain's case on the left, the exhaust on the right.
  b.box(0.08, 0.17, 0.92, CHROME, { at: [0.2, 0.37, -0.62] }, 0.035);
  b.tube([[-0.16, 0.34, 0.12], [-0.26, 0.24, -0.1], [-0.27, 0.26, -0.55], [-0.28, 0.31, -0.8]], [0.04, 0.045, 0.05, 0.06], CHROME, {}, 7, 2);
  b.lathe([[0, 0], [0.07, 0], [0.09, 0.08], [0.085, 0.58], [0.05, 0.64], [0.04, 0.6], [0, 0.6]], CHROME, { at: [-0.28, 0.31, -0.75], rot: [-Math.PI / 2 + 0.1, 0, 0] }, 9);
  // Shock absorbers.
  for (const s of [-1, 1]) {
    b.tube([[s * 0.235, 0.83, -0.86], [s * 0.225, 0.47, -1.02]], [0.06, 0.045], CHROME, {}, 7, 1);
    b.ball(0.07, C.ink, { at: [s * 0.225, R, REAR], scale: [0.8, 1, 1] }, 7);
  }

  // The seat, plump.
  b.box(0.46, 0.2, 0.86, SEAT, { at: [0, 0.8, -0.24] }, 0.09);
  b.box(0.4, 0.05, 0.05, CREAM, { at: [0, 0.96, -0.5] }, 0);

  // The carrier: two bent pipes, a rack, and a bar across the top for the box to hang on.
  b.group({ at: [0, 0, -0.09] }, () => {
    for (const s of [-1, 1]) {
      b.tube([[s * 0.36, 0.98, -0.78], [s * 0.37, 1.6, -0.76], [s * 0.36, 2.2, -0.79], [s * 0.34, 2.38, -0.93], [s * 0.34, 2.4, -1.48]], [0.042, 0.042, 0.042, 0.042, 0.042], FRAME, {}, 6, 2);
      b.tube([[s * 0.36, 1, -0.78], [s * 0.34, 1, -1.5]], [0.04, 0.04], FRAME, {}, 6, 1);
      b.tube([[s * 0.36, 1.5, -0.77], [s * 0.35, 1.02, -1.3]], [0.03, 0.03], FRAME, {}, 5, 1);
    }
    for (const [y, z] of [[1, -0.98], [1, -1.48], [1.75, -0.765], [2.4, -1.16], [2.4, -1.46]]) b.tube([[-0.35, y, z], [0.35, y, z]], [0.036, 0.036], FRAME, {}, 5, 1);
  });

  // The back: a light, winkers and a number.
  b.group({ at: [0, 0.8, -1.55], rot: [0, Math.PI, 0] }, () => {
    b.box(0.26, 0.17, 0.14, '#ef6f5e', { at: [0, 0, -0.02] }, 0.06);
    for (const x of [-0.25, 0.25]) b.ball(0.075, C.tangerine, { at: [x, 0.07, 0], scale: [1.1, 1, 0.9] }, 8);
    b.box(0.3, 0.2, 0.03, C.white, { at: [0, -0.23, 0.04], rot: [0.12, 0, 0] }, 0);
    b.digits('88', 0.11, '#4f9d76', { at: [0, -0.185, 0.055], rot: [0.12, 0, 0] });
  });
}

/** What turns with the handlebar: the fork and its mudguard, the light, the basket. Drawn around HEAD. */
function steering(b: Builder): void {
  const [wy, wz] = [R - HEAD[1], FRONT - HEAD[2]];
  for (const s of [-1, 1]) b.tube([[s * 0.1, -0.02, 0.02], [s * 0.165, -0.42, 0.22], [s * 0.165, wy, wz]], [0.075, 0.075, 0.055], BLUE_LOW, {}, 7, 1);
  b.group({ at: [0, wy, wz] }, () => {
    guard(b, BLUE, 0.12, 0.88, 0.16);
    for (const s of [-1, 1]) b.ball(0.07, C.ink, { at: [s * 0.16, 0, 0], scale: [0.8, 1, 1] }, 7);
  });
  // The head, with one big friendly light.
  b.ball(0.25, CREAM, { at: [0, 0.14, 0.03], scale: [1.05, 0.86, 1] }, 11);
  b.lathe([[0.2, 0], [0.215, 0.06], [0.17, 0.09]], CHROME, { at: [0, 0.15, 0.18], rot: [Math.PI / 2, 0, 0] }, 14);
  b.ball(0.18, '#fff0b8', { at: [0, 0.15, 0.23], scale: [1, 1, 0.42] }, 11).ball(0.04, C.white, { at: [-0.06, 0.21, 0.295], scale: [1, 1, 0.4] }, 5);
  b.cyl(0.09, 0.1, 0.03, C.white, { at: [0, 0.34, -0.06], rot: [-0.35, 0, 0] }, 10);
  for (const s of [-1, 1]) {
    b.ball(0.08, C.tangerine, { at: [s * 0.32, 0.11, 0.08], scale: [1.1, 1, 0.9] }, 8);
    b.tube([[s * 0.12, 0.17, 0], [s * 0.3, 0.18, -0.16], [s * 0.43, 0.16, -0.4]], [0.04, 0.036, 0.034], CHROME, {}, 6, 2);
    b.tube([[s * 0.36, 0.17, -0.25], [s * 0.5, 0.42, -0.2], [s * 0.58, 0.52, -0.2]], [0.02, 0.018, 0.018], C.ink, {}, 5, 1);
    b.ball(0.125, C.ink, { at: [s * 0.6, 0.56, -0.2], scale: [1, 0.85, 0.4] }, 8).ball(0.1, '#dff1fa', { at: [s * 0.6, 0.56, -0.225], scale: [1, 0.85, 0.36] }, 8);
  }
  // The basket: a rim, bars, and spring onions for the next pot.
  b.group({ at: [0, -0.27, 0.51] }, () => {
    b.box(0.56, 0.04, 0.38, CHROME, {}, 0);
    const [w, d] = [0.33, 0.22];
    b.box(0.68, 0.05, 0.05, CHROME, { at: [0, 0.27, d] }, 0).box(0.68, 0.05, 0.05, CHROME, { at: [0, 0.27, -d] }, 0);
    for (const s of [-1, 1]) {
      b.box(0.05, 0.05, 0.42, CHROME, { at: [s * w, 0.27, 0] }, 0);
      for (const x of [-0.3, -0.1, 0.1, 0.3]) b.box(0.03, 0.27, 0.03, CHROME, { at: [x * 1.03, 0.01, s * (d - 0.015)] }, 0);
      for (const z of [-0.07, 0.07]) b.box(0.03, 0.27, 0.03, CHROME, { at: [s * (w - 0.01), 0.01, z] }, 0);
    }
    b.box(0.54, 0.17, 0.35, '#f3dcb4', { at: [0, 0.03, 0] }, 0.05);
    [[-0.05, 0.03], [0.04, 0.06], [0, -0.05]].forEach(([y, z], i) => {
      b.tube([[-0.14, 0.24 + y, z], [0.2, 0.31 + y, z], [0.36, 0.36 + y, z * 1.4]], [0.04, 0.04, 0.035], '#fdfbf0', {}, 6, 1);
      for (const k of [-1, 1]) b.leaf(0.36, 0.09, '#8fd08c', { at: [0.34, 0.355 + y, z * 1.4] }, { turn: Math.PI / 2 + k * 0.25 + i * 0.1, lift: 0.35, droop: 0.7, steps: 2, foot: '#5fae76' });
    });
  });
}

/** The box, drawn around the bar it hangs from. */
function box(b: Builder): void {
  const top = -SPRING;
  const [w, h, d] = [0.74, 0.78, 0.58];
  b.box(w, h, d, SILVER, { at: [0, top - h - 0.06, 0] }, 0.05);
  // Pressed bands, a lid with a lip, a handle to slide its door up.
  b.box(w + 0.06, 0.12, d + 0.06, CHROME, { at: [0, top - 0.12, 0] }, 0.04);
  for (const y of [0.05, h - 0.16]) b.box(w + 0.03, 0.05, d + 0.03, SILVER_LOW, { at: [0, top - h - 0.06 + y, 0] }, 0);
  const mid = top - h * 0.55;
  for (const turn of [Math.PI, Math.PI / 2, -Math.PI / 2]) b.group({ at: [0, mid, 0], rot: [0, turn, 0] }, () => bowlSign(b, turn === Math.PI ? 0.2 : 0.17, turn === Math.PI ? d / 2 + 0.002 : w / 2 + 0.002));
}

const springs = (b: Builder) => {
  for (const [x, z] of [[-0.22, 0.02], [0.22, 0.02], [0, -0.02]]) {
    const turns = Array.from({ length: 18 }, (_, i) => [x + Math.cos((i / 5) * Math.PI * 2) * 0.062, 0.03 - (i / 17) * (SPRING + 0.04), z + Math.sin((i / 5) * Math.PI * 2) * 0.062] as const);
    b.tube(turns, [0.024, 0.024], C.rockDeep, {}, 3, 1);
  }
};

/** How far each one is off its stand, 0 to 1: getting on takes it off softly. */
const awake = new WeakMap<Object3D, number>();

export default {
  name: 'noodle moped',
  voice: 'engine',
  handling: { speed: 17, run: 23, accel: 17, brake: 32, glide: 13, turn: 3, steer: 18, pivot: 0.3, grip: 7, reverse: 4, bounce: 0.3, radius: 1.1 },
  stride: 1.8,
  bob: 0,
  seat: [0, 0.95, -0.12],
  astride: true,
  exhaust: [-0.3, 0.4, -1.45],
  view: 12,
  draw: moped,
  parts: [
    { name: 'steer', at: HEAD, draw: steering },
    { name: 'front', on: 'steer', at: [0, R - HEAD[1], FRONT - HEAD[2]], draw: wheel(R, 0.2, CREAM), motion: { roll: R } },
    { name: 'rear', at: [0, R, REAR], draw: wheel(R, 0.22, CREAM), motion: { roll: R } },
    ...[-1, 1].map((s) => ({
      name: `grip${s}`,
      on: 'steer',
      at: [s * 0.45, 0.155, -0.44] as const,
      draw: (b: Builder) => void b.ball(0.06, C.ink, { rot: [0, s * 1.1, 0], scale: [1.7, 1, 1] }, 7),
    })),
    { name: 'springs', at: HANG, draw: springs },
    { name: 'box', at: HANG, draw: box },
    { name: 'steam', on: 'box', at: [0.2, -SPRING + 0.04, -0.2], draw: (b) => steam(b, 0.46) },
    // It leans on this when parked.
    { name: 'stand', at: [0.17, 0.34, -0.3], draw: (b) => void b.tube([[0, 0, 0], [0.08, -0.26, -0.02], [0.17, -0.275, -0.02]], [0.032, 0.03, 0.03], C.rockDeep, {}, 5, 1) },
    {
      name: 'flag',
      at: [-0.34, 2.36, -1.53],
      draw: (b) => void b.tube([[0, -0.05, 0], [0, 0.45, 0], [0, 0.86, -0.02]], [0.024, 0.02, 0.016], C.woodDeep, {}, 5, 1).ball(0.04, C.butter, { at: [0, 0.88, -0.02] }, 6),
    },
    {
      name: 'cloth',
      on: 'flag',
      at: [0, 0.5, -0.01],
      draw: (b) => {
        const wave = [0, 0.14, 0.28, 0.42].map((z) => [-0.29, 0.29].map((y) => [Math.sin(z * 11) * 0.025, y, -z] as const));
        b.loft(wave, INDIGO, {}, undefined, true);
        // A white bowl on both its sides.
        const bowl = [[-0.14, 0.02], [-0.11, -0.07], [-0.05, -0.12], [0.05, -0.12], [0.11, -0.07], [0.14, 0.02]] as const;
        for (const s of [-1, 1]) b.relief(bowl, 0.02, C.white, { at: [s * 0.018, 0, -0.21], rot: [0, (s * Math.PI) / 2, 0] });
        for (const s of [-1, 1]) for (const z of [-0.27, -0.21, -0.15]) b.box(0.02, 0.1, 0.022, C.white, { at: [s * 0.03, 0.06, z], rot: [0.25, 0, 0] }, 0);
      },
    },
  ],
  pose: (m, part) => {
    const { time: t, pace, turn, push, jolt, dangle, sway, speed, phase } = m;
    const body = part('body');
    const to = m.riding || pace > 0.02 ? 1 : 0;
    const was = awake.get(body) ?? to;
    const riding = was + (to - was) * Math.min(1, m.dt * 7);
    awake.set(body, riding);
    const shiver = riding * (1 - Math.min(1, pace * 3)) * Math.sin(t * 56) * 0.007;
    const road = Math.sin(phase * 0.9) * Math.sin(phase * 0.37 + 1) * 0.025 * Math.min(1, pace * 2);
    const toot = Math.sin(m.call * 14) * m.call * 0.04;
    // It leans into its turns, about the line its wheels roll on; parked, it rests on its stand.
    const lean = -turn * Math.min(1, pace * 1.3) * 0.34 + sway * 0.08 + road * 0.4 + shiver * 0.8 - (1 - riding) * 0.09;
    const pitch = -push * 0.03 - dangle * 0.16 + road * 0.3;
    const up = jolt * 0.8 + road + shiver + toot;
    // The tyres are round: leaning, it stands on their edge.
    body.position.y += up + Math.abs(Math.sin(lean)) * 0.07;
    body.rotation.set(pitch, 0, lean);
    body.scale.set(1 - toot * 0.5, 1 + toot, 1);
    part('front').position.y -= up - FRONT * pitch;
    part('rear').position.y -= up - REAR * pitch;

    const steer = riding * turn * (0.5 - 0.26 * pace) * (speed < -0.1 ? -1 : 1) + (1 - riding) * 0.26;
    part('steer').rotation.y = steer;
    part('stand').rotation.set(riding * 1.45, 0, 0);

    // The box stays level, late: it swings on after a turn, and bounces on its springs.
    const limit = (v: number, most: number) => Math.max(-most, Math.min(most, v));
    const bounce = limit(-jolt * 0.7 - road * 1.4 + Math.sin(phase * 0.9 + 1) * 0.012 * pace, 0.09);
    const [tilt, roll] = [limit(-pitch * 0.8 + dangle * 0.5, 0.13), limit(-lean * 0.95 - sway * 0.17, 0.3)];
    for (const name of ['box', 'springs']) part(name).rotation.set(tilt, 0, roll);
    part('springs').scale.y = 1 - bounce / SPRING;
    part('box').position.y += bounce;
    // Steam drifts up from under the lid, and trails behind at speed.
    const puff = part('steam');
    puff.scale.setScalar(1 + Math.sin(t * 1.8) * 0.07);
    puff.rotation.set(-pace * 0.75 - tilt, 0, Math.sin(t * 1.1) * 0.08 - roll);

    part('flag').rotation.set(-dangle * 0.4 - pace * 0.14, 0, sway * 0.4 + Math.sin(t * 9) * 0.025 * pace);
    part('cloth').rotation.set(0, Math.sin(t * (1.6 + pace * 5)) * (0.2 + 0.16 * pace) + (1 - Math.min(1, pace * 2)) * 0.5, 0);
  },
} satisfies Mover;
