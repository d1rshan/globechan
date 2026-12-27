import type { Builder } from '../../../kit/builder';
import type { Mover } from '../../../kit/mover';
import { C } from '../../../kit/palette';

const R = 0.48;
const FRONT = 0.78;
const REAR = -0.83;
const STEM = [0, 1.04, 0.53] as const;
const CRANK = [0, 0.49, -0.16] as const;
const THROW = 0.166;
const TREAD = 0.278;
/** Units travelled each turn of the pedals. */
const GEAR = 5.8;
const RED = '#cc6557';
const CREAM = '#fff2d0';
const METAL = '#acb7b8';

function spokedWheel(b: Builder) {
  b.group({ rot: [0, 0, Math.PI / 2] }, () => {
    b.lathe([[0.39, -0.043], [0.46, -0.053], [R, -0.028], [R, 0.028], [0.46, 0.053], [0.39, 0.043], [0.39, -0.043]], C.ink, {}, 18);
    b.lathe([[0.387, -0.04], [0.414, -0.04], [0.414, 0.04], [0.387, 0.04], [0.387, -0.04]], CREAM, {}, 18);
    b.cyl(0.075, 0.075, 0.16, METAL, {}, 9);
    b.ring(10, 0.225, () => b.box(0.014, 0.014, 0.351, METAL, {}, 0));
  });
  b.box(0.095, 0.085, 0.038, C.tangerine, { at: [0, 0.33, 0] }, 0.01);
}

function fender(b: Builder, start: number, end: number) {
  const arc = Array.from({ length: 7 }, (_, i) => {
    const a = start + (end - start) * i / 6;
    return [0, Math.sin(a) * 0.515, Math.cos(a) * 0.515] as const;
  });
  b.group({ scale: [1.8, 1, 1] }, () => b.tube(arc, arc.map(() => 0.038), RED, {}, 5, 2));
}

export default {
  name: 'bicycle',
  handling: { speed: 12, run: 17, accel: 13, brake: 30, glide: 9, turn: 3, steer: 15, pivot: 0.4, grip: 7, reverse: 3, bounce: 0.12, radius: 0.82 },
  stride: GEAR,
  bob: 0,
  seat: [0, 0.99, -0.3],
  astride: true,
  view: 10,
  draw: (b) => {
    // An upright roadster with a curved step-through frame and a rear luggage rack.
    b.tube([[0, 0.49, -0.16], [0, 0.61, 0.23], [0, 1.03, 0.57]], [0.052, 0.061, 0.054], RED, {}, 8, 3);
    b.tube([[0, 0.49, -0.16], [0, 0.78, -0.2], [0, 1.04, -0.3]], [0.05, 0.051, 0.034], RED, {}, 8, 2);
    for (const s of [-1, 1]) {
      b.tube([[s * 0.12, R, REAR], [s * 0.1, 0.47, -0.45], [s * 0.09, 0.48, -0.16]], [0.026, 0.032, 0.036], RED, {}, 6, 2);
      b.tube([[s * 0.12, R, REAR], [s * 0.11, 0.79, -0.68], [s * 0.068, 0.92, -0.37]], [0.026, 0.027, 0.025], RED, {}, 6, 2);
      b.tube([[s * 0.18, 0.99, -1.14], [s * 0.18, 0.98, -0.58], [s * 0.06, 0.88, -0.42]], [0.023, 0.024, 0.022], METAL, {}, 5, 2);
    }
    for (const z of [-0.6, -0.85, -1.1]) b.box(0.4, 0.035, 0.04, METAL, { at: [0, 0.985, z] }, 0.012);
    b.box(0.21, 0.085, 0.065, C.coral, { at: [0, 0.94, -1.15] }, 0.03);
    b.ball(0.23, '#675654', { at: [0, 1.065, -0.3], scale: [0.7, 0.22, 1] }, 10);
    b.ball(0.13, '#8b6e60', { at: [0, 1.11, -0.37], scale: [0.98, 0.16, 0.88] }, 8);
    b.group({ at: [0, R, REAR] }, () => fender(b, 0.18, 2.95));
    b.box(0.06, 0.16, 0.61, RED, { at: [0.14, 0.46, -0.49] }, 0.035);
  },
  parts: [
    { name: 'rear', at: [0, R, REAR], draw: spokedWheel, motion: { roll: R } },
    {
      name: 'bar',
      at: STEM,
      draw: (b) => {
        for (const s of [-1, 1])
          b.tube([[s * 0.115, -0.56, 0.25], [s * 0.075, -0.28, 0.12], [0, 0.12, 0]], [0.028, 0.041, 0.048], RED, {}, 6, 3);
        b.group({ at: [0, R - 1.04, FRONT - 0.53] }, () => fender(b, 0.22, 2.82));
        b.tube([[-0.35, 0.32, -0.55], [-0.29, 0.3, -0.36], [0, 0.265, -0.09], [0.29, 0.3, -0.36], [0.35, 0.32, -0.55]], [0.027, 0.027, 0.03, 0.027, 0.027], METAL, {}, 7, 2);
        b.tube([[0, 0.08, 0], [0, 0.24, -0.055], [0, 0.267, -0.11]], [0.035, 0.034, 0.03], METAL, {}, 7, 2);
        // A slatted front basket and enamel headlight.
        b.box(0.45, 0.055, 0.32, '#a98052', { at: [0, -0.01, 0.28] }, 0.025);
        for (const y of [0.025, 0.1, 0.175]) {
          for (const s of [-1, 1]) {
            b.box(0.50, 0.042, 0.025, '#c79b64', { at: [0, y, 0.28 + s * (0.17 + y * 0.2)] }, 0.01);
            b.box(0.025, 0.042, 0.38, '#c79b64', { at: [s * 0.24, y, 0.28] }, 0.01);
          }
        }
        for (const x of [-0.22, -0.11, 0, 0.11, 0.22])
          for (const s of [-1, 1]) b.box(0.018, 0.22, 0.018, '#a98052', { at: [x, 0.09, 0.28 + s * 0.2] }, 0);
        b.ball(0.095, CREAM, { at: [0, -0.095, 0.43], scale: [1, 0.85, 0.65] }, 9);
      },
    },
    {
      name: 'bell',
      on: 'bar',
      at: [0.26, 0.337, -0.33],
      draw: (b) => {
        b.ball(0.065, C.butter, { scale: [1, 0.63, 1] }, 8);
        b.tube([[0.034, -0.013, 0.024], [0.083, -0.018, 0.073]], [0.014, 0.025], METAL, {}, 5, 1);
      },
    },
    { name: 'front', on: 'bar', at: [0, R - STEM[1], FRONT - STEM[2]], draw: spokedWheel, motion: { roll: R } },
    ...[-1, 1].map((s) => ({
      name: `grip${s}`,
      on: 'bar',
      at: [s * 0.35, 0.32, -0.51] as const,
      draw: (b: Builder) => void b.ball(0.052, C.ink, { rot: [0, s * 0.5, 0], scale: [1, 1, 2] }, 8),
    })),
    {
      name: 'crank',
      at: CRANK,
      draw: (b) => {
        b.cyl(0.052, 0.052, 0.35, METAL, { at: [-0.175, 0, 0], rot: [0, 0, -Math.PI / 2] }, 9);
        for (const s of [-1, 1])
          b.tube([[s * 0.171, 0, 0], [s * 0.201, s * 0.105, 0], [s * TREAD, s * THROW - 0.025, 0]], [0.034, 0.024, 0.023], METAL, {}, 8, 2);
      },
    },
    ...[-1, 1].map((s) => ({
      name: `pedal${s}`,
      on: 'crank',
      at: [s * TREAD, s * THROW, 0] as const,
      draw: (b: Builder) => {
        b.box(0.166, 0.047, 0.15, C.ink, { at: [0, -0.046, 0] }, 0.016);
        for (const z of [-0.068, 0.068])
          b.box(0.1, 0.02, 0.01, C.tangerine, { at: [0, -0.031, z] }, 0);
      },
    })),
  ],
  pose: ({ time, turn, pace, sway, distance, riding, call }, part) => {
    const cycle = (distance / GEAR) * 2 * Math.PI;
    const balance = riding ? Math.sin(time * 2.3) * 0.012 * (1 - pace) : 0;
    part('body').rotation.z = turn * pace * 0.18 + sway * 0.06 + balance;
    part('bar').rotation.y = turn * (0.35 - 0.16 * pace);
    part('bell').rotation.z = call * Math.sin(call * 21) * 0.08;
    part('crank').rotation.x = cycle;
    for (const s of [-1, 1]) part(`pedal${s}`).rotation.x = -cycle;
  },
} satisfies Mover;
