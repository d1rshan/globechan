import type { Builder, Pose } from '../builder';
import type { Mover } from '../mover';
import { C } from '../palette';
import { wheel } from '../parts/wheel';

const GREEN = '#5fbd96';
const GREEN_LOW = '#46a57f';
const GREEN_LIGHT = '#8ad6b4';
const YELLOW = '#ffd45e';
const YELLOW_LOW = '#f3b63e';
const CREAM = '#fff6df';
const CHROME = '#dfe4ee';
const MARIGOLD = '#ffab3d';

/** Wheels: [x, z], all of one size. */
const R = 0.4;
const FRONT = 1.16;
const REAR = [0.8, -0.86] as const;

/** A row of marigolds hanging in a curve from one point to another. */
function garland(b: Builder, [ax, ay, az]: readonly number[], [bx, by, bz]: readonly number[], sag: number, n: number, size: number) {
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const at = [ax + (bx - ax) * t, ay + (by - ay) * t - Math.sin(t * Math.PI) * sag, az + (bz - az) * t + Math.sin(t * Math.PI) * 0.03] as const;
    b.ball(size, i % 2 ? YELLOW : MARIGOLD, { at, scale: [1, 0.85, 1] }, 6);
  }
}

/** A painted flower on a panel, facing +z. */
function flower(b: Builder, r: number, petal: string, at: readonly [number, number, number]) {
  b.group({ at }, () => {
    for (let i = 0; i < 6; i++) b.group({ rot: [0, 0, (i / 6) * Math.PI * 2] }, () => b.ball(r * 0.42, petal, { at: [0, r * 0.58, 0], scale: [0.8, 1.1, 0.3] }, 6));
    b.ball(r * 0.34, YELLOW, { at: [0, 0, 0.01], scale: [1, 1, 0.5] }, 7);
  });
}

/** A silky tassel, hanging from its joint. */
const tassel = (top: string, silk: string) => (b: Builder) =>
  void b
    .cyl(0.015, 0.015, 0.14, CREAM, { at: [0, -0.12, 0] }, 5)
    .ball(0.075, top, { at: [0, -0.15, 0] }, 8)
    .lathe([[0.045, 0], [0.065, -0.05], [0.095, -0.24], [0.06, -0.26], [0, -0.26]].reverse() as [number, number][], silk, { at: [0, -0.17, 0] }, 9);

/** A mudguard: part of a hoop over a wheel, from one share of a half turn to another (0 is in front). */
function guard(b: Builder, color: string, pose: Pose, from: number, to: number) {
  const n = 5;
  const path = Array.from({ length: n + 1 }, (_, i) => {
    const a = (from + ((to - from) * i) / n) * Math.PI;
    return [0, Math.sin(a) * (R + 0.075), Math.cos(a) * (R + 0.075)] as const;
  });
  b.group({ ...pose, scale: [1.9, 1, 1] }, () => b.tube(path, path.map((_, i) => (i % n ? 0.075 : 0.05)), color, {}, 7, 2));
}

function cab(b: Builder) {
  // The tub: a floor, a round-shouldered back and a snub nose.
  b.box(1.5, 0.2, 2.3, GREEN_LOW, { at: [0, 0.4, -0.12] }, 0.09);
  b.box(1.84, 0.6, 1.1, GREEN, { at: [0, 0.42, -0.9] }, 0.25);
  b.box(1.34, 0.76, 0.5, GREEN, { at: [0, 0.56, 0.86], rot: [-0.16, 0, 0] }, 0.23);
  b.box(1.08, 0.5, 0.2, GREEN_LIGHT, { at: [0, 0.72, 1.06], rot: [-0.16, 0, 0] }, 0.09);
  // A cream belt round it all, where the paint meets the canvas.
  for (const s of [-1, 1]) b.box(0.2, 0.1, 1.16, CREAM, { at: [s * 0.85, 0.96, -0.9] }, 0.045);
  b.box(1.6, 0.1, 0.2, CREAM, { at: [0, 0.96, -1.38] }, 0);
  b.box(1.4, 0.1, 0.42, CREAM, { at: [0, 1.28, 0.78], rot: [-0.16, 0, 0] }, 0.05);
  // Mudguards.
  for (const s of [-1, 1]) {
    guard(b, GREEN_LOW, { at: [s * REAR[0], R, REAR[1]] }, 0.05, 1.05);
    b.box(0.34, 0.09, 0.5, C.rockDeep, { at: [s * 0.72, 0.38, 0.12] }, 0);
  }

  // The face: one big headlight, winkers for cheeks, and a bumper that smiles.
  b.group({ at: [0, 1.06, 1.14], rot: [-0.12, 0, 0] }, () => {
    b.ball(0.235, CHROME, { scale: [1, 1, 0.62] }, 12);
    b.ball(0.19, '#fff3bf', { at: [0, 0, 0.075], scale: [1, 1, 0.55] }, 10);
    b.ball(0.045, C.white, { at: [-0.07, 0.075, 0.155], scale: [1, 1, 0.4] }, 7);
  });
  for (const s of [-1, 1]) b.ball(0.085, C.tangerine, { at: [s * 0.46, 1.04, 1.06], scale: [1, 1, 0.6] }, 8);
  b.tube([[-0.6, 0.72, 1.02], [-0.42, 0.6, 1.14], [0, 0.55, 1.18], [0.42, 0.6, 1.14], [0.6, 0.72, 1.02]], [0.04, 0.045, 0.045, 0.045, 0.04], C.white, {}, 6, 2);

  // The windscreen's frame, one bent tube, with mirrors for ears.
  b.tube([[-0.64, 1.28, 0.86], [-0.7, 1.9, 0.76], [-0.6, 2.4, 0.66], [0, 2.48, 0.65], [0.6, 2.4, 0.66], [0.7, 1.9, 0.76], [0.64, 1.28, 0.86]], [0.06, 0.055, 0.06, 0.06, 0.06, 0.055, 0.06], YELLOW_LOW, {}, 7, 2);
  for (const s of [-1, 1]) {
    b.tube([[s * 0.66, 1.72, 0.78], [s * 0.86, 1.78, 0.86], [s * 0.98, 1.74, 0.88]], [0.025, 0.025, 0.025], C.ink, {}, 5);
    b.ball(0.15, C.ink, { at: [s * 1.02, 1.74, 0.88], scale: [0.85, 1, 0.45] }, 8);
    b.ball(0.12, '#dff1fa', { at: [s * 1.02, 1.74, 0.85], scale: [0.85, 1, 0.42] }, 8);
  }

  // The hood: a puffy top on slim posts, open all round so everyone can see who's driving.
  b.box(1.98, 0.38, 2.5, YELLOW, { at: [0, 2.4, -0.38] }, 0.18);
  b.box(1.62, 0.3, 2.04, '#ffe08a', { at: [0, 2.6, -0.38] }, 0.14);
  for (const s of [-1, 1]) {
    b.tube([[s * 0.8, 1, -1.38], [s * 0.88, 1.5, -1.42], [s * 0.86, 2, -1.4], [s * 0.72, 2.45, -1.3]], [0.085, 0.08, 0.085, 0.13], YELLOW_LOW, {}, 7);
    b.tube([[s * 0.86, 1, -0.44], [s * 0.88, 1.7, -0.5], [s * 0.84, 2.45, -0.62]], [0.06, 0.055, 0.07], YELLOW_LOW, {}, 7);
    // The canvas, rolled up and tied.
    b.tube([[s * 0.55, 2.36, -1.52], [s * 0.2, 2.31, -1.55], [-s * 0.02, 2.31, -1.55]], [0.09, 0.105, 0.105], '#ffe08a', {}, 7, 1);
    b.box(0.07, 0.25, 0.25, C.coral, { at: [s * 0.42, 2.22, -1.54] }, 0);
  }
  // Ribs of the hood, and its trim.
  for (const z of [0.4, -0.38, -1.16]) b.box(1.66, 0.05, 0.11, YELLOW_LOW, { at: [0, 2.87, z] }, 0);
  b.box(2.04, 0.09, 2.56, CREAM, { at: [0, 2.39, -0.38] }, 0.04);
  // Bunting along both sides.
  const flags = [C.coral, C.white, C.teal];
  for (const s of [-1, 1])
    for (let i = 0; i < 8; i++) b.cone(0.115, 0.18, flags[i % 3], { at: [s * 1, 2.4, 0.68 - i * 0.3], rot: [Math.PI, 0, 0], scale: [0.28, 1, 1.15] }, 6);
  garland(b, [-0.56, 2.4, 0.76], [0.56, 2.4, 0.76], 0.13, 10, 0.074);

  // Inside: the driver's perch, and a bench for friends.
  b.box(0.98, 0.18, 0.66, C.coral, { at: [0, 0.6, -0.12] }, 0.08);
  b.box(1.4, 0.16, 0.7, C.coral, { at: [0, 0.96, -0.94] }, 0.07);

  // The back, painted with love.
  b.group({ at: [0, 0, -1.45], rot: [0, Math.PI, 0] }, () => {
    b.box(1.36, 0.36, 0.05, GREEN_LIGHT, { at: [0, 0.6, -0.02] }, 0);
    for (const s of [-1, 1]) {
      flower(b, 0.16, s < 0 ? C.coral : '#f7a9c0', [s * 0.45, 0.785, 0.04]);
      b.ball(0.085, '#ef6f5e', { at: [s * 0.79, 0.68, -0.06], scale: [1, 1.25, 0.5] }, 7);
      b.ball(0.055, C.tangerine, { at: [s * 0.79, 0.86, -0.06], scale: [1, 1, 0.5] }, 6);
    }
    b.box(0.46, 0.23, 0.05, C.white, { at: [0, 0.67, 0.01] }, 0);
    b.digits('108', 0.13, C.ink, { at: [0, 0.71, 0.055] });
    b.box(1.5, 0.1, 0.13, CHROME, { at: [0, 0.43, 0.03] }, 0.045);
  });
  // A little exhaust.
  b.cyl(0.055, 0.045, 0.3, CHROME, { at: [-0.5, 0.36, -1.35], rot: [-Math.PI / 2, 0, 0] }, 8);
}

export default {
  name: 'auto-rickshaw',
  voice: 'engine',
  handling: { speed: 16, run: 21, accel: 15, brake: 30, glide: 13, turn: 2.7, steer: 17, pivot: 0.3, grip: 6, reverse: 5, bounce: 0.3, radius: 1.5 },
  stride: 1.7,
  bob: 0,
  seat: [0, 0.67, -0.12],
  exhaust: [-0.5, 0.42, -1.65],
  view: 13,
  draw: cab,
  parts: [
    {
      name: 'fork',
      at: [0, R, FRONT],
      draw: (b) => {
        for (const s of [-1, 1]) b.tube([[s * 0.17, 0, 0], [s * 0.17, 0.34, -0.06], [s * 0.1, 0.52, -0.12]], [0.035, 0.035, 0.035], CHROME, {}, 5, 1);
        guard(b, YELLOW, {}, 0.2, 0.92);
      },
    },
    { name: 'front', on: 'fork', at: [0, 0, 0], draw: wheel(R, 0.22, CREAM), motion: { roll: R } },
    { name: 'left', at: [REAR[0], R, REAR[1]], draw: wheel(R, 0.24, CREAM), motion: { roll: R } },
    { name: 'right', at: [-REAR[0], R, REAR[1]], draw: wheel(R, 0.24, CREAM), motion: { roll: R } },
    {
      name: 'bar',
      at: [0, 1.2, 0.44],
      draw: (b) => {
        b.tube([[0, -0.6, 0.26], [0, -0.05, 0.02]], [0.05, 0.045], CHROME, {}, 6);
        b.tube([[-0.43, 0.06, -0.2], [-0.24, 0.07, 0], [0.24, 0.07, 0], [0.43, 0.06, -0.2]], [0.035, 0.035, 0.035, 0.035], CHROME, {}, 5, 2);
      },
    },
    ...[-1, 1].map((s) => ({ name: `grip${s}`, on: 'bar', at: [s * 0.42, 0.06, -0.19] as const, draw: (b: Builder) => void b.ball(0.07, C.ink, { rot: [0, s * 0.8, 0], scale: [1.5, 1, 1] }, 6) })),
    // Lemon and chillies, for luck.
    {
      name: 'charm',
      at: [0, 0.62, 1.24],
      draw: (b) => {
        b.cyl(0.012, 0.012, 0.3, C.ink, { at: [0, -0.28, 0] }, 4);
        b.ball(0.075, '#ffe14d', { at: [0, -0.1, 0], scale: [1, 1.15, 1] }, 9);
        for (let i = 0; i < 4; i++) b.cone(0.028, 0.17, '#5fb35a', { at: [0, -0.2 - i * 0.03, 0], rot: [0, i * 1.6, 2] }, 5);
      },
    },
    { name: 'tassel1', at: [0.88, 2.38, -1.6], draw: tassel(C.butter, C.coral) },
    { name: 'tassel-1', at: [-0.88, 2.38, -1.6], draw: tassel(C.butter, C.lilac) },
    {
      name: 'flag',
      at: [0.74, 2.66, -1.4],
      draw: (b) => {
        b.tube([[0, 0, 0], [0, 0.55, -0.03], [0, 1.02, -0.1]], [0.022, 0.018, 0.014], C.ink, {}, 5);
        b.ball(0.045, C.butter, { at: [0, 1.04, -0.1] }, 6);
      },
    },
    {
      name: 'cloth',
      on: 'flag',
      at: [0, 0.86, -0.08],
      draw: (b) => {
        b.cone(0.17, 0.56, C.tangerine, { rot: [-Math.PI / 2, 0, 0], scale: [0.14, 1, 1] }, 8);
        for (const s of [-1, 1]) b.ball(0.055, C.white, { at: [s * 0.018, 0, -0.16], scale: [0.4, 1, 1] }, 7);
      },
    },
  ],
  pose: (m, part) => {
    const { time: t, pace, turn, push, jolt, dangle, sway, speed, phase } = m;
    const body = part('body');
    const running = m.riding ? 1 : 0;
    // The engine shakes it while it waits; the road does when it goes.
    const shiver = running * (1 - Math.min(1, pace * 3)) * Math.sin(t * 52) * 0.009;
    const road = Math.sin(phase * 0.9) * Math.sin(phase * 0.37 + 1) * 0.03 * Math.min(1, pace * 2);
    const toot = Math.sin(m.call * 14) * m.call * 0.05;
    // Soft springs: it sits back on its tail to pull away, dips its nose to stop, leans out of a turn, and
    // each time rocks a little too far and back.
    const lean = turn * pace * 0.05 + sway * 0.18 + road * 0.5 + shiver * 0.6;
    const pitch = -push * 0.035 - dangle * 0.24 + road * 0.4;
    const up = jolt + road + shiver + toot;
    body.position.y += up;
    body.rotation.set(pitch, 0, lean);
    body.scale.set(1 - toot * 0.6, 1 + toot, 1);

    // The wheels stay down while the rest of it rocks.
    const steer = turn * 0.5 * (speed < -0.1 ? -1 : 1);
    for (const [name, x, z] of [['fork', 0, FRONT], ['left', REAR[0], REAR[1]], ['right', -REAR[0], REAR[1]]] as const) {
      // In a fast turn the inner back wheel comes off the ground, for the fun of it.
      const loose = x * lean > 0 ? Math.min(1, Math.max(0, Math.abs(lean) - 0.1) * 9) * 0.65 : 0;
      part(name).position.y -= up + x * lean * (1 - loose) - z * pitch;
    }
    part('fork').rotation.y = steer;
    part('bar').rotation.y = steer * 0.9;

    const breeze = Math.sin(t * 1.7) * 0.05;
    part('charm').rotation.set(dangle * 0.8 + breeze, 0, sway * 0.9);
    for (const s of [-1, 1]) part(`tassel${s}`).rotation.set(dangle + pace * 0.35 + breeze, 0, sway + Math.sin(t * 2.1 + s) * 0.05);
    part('flag').rotation.set(-dangle * 0.6 - pace * 0.22 + jolt, 0, sway * 0.5 + Math.sin(t * 9) * 0.03 * pace);
    // Hangs a little limp until there's wind to fly in.
    part('cloth').rotation.set(-0.5 * (1 - Math.min(1, pace * 2.5)) + Math.sin(t * 3) * 0.06, Math.sin(t * 5) * (0.14 + 0.2 * pace), 0);
  },
} satisfies Mover;
