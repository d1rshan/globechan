import type { Builder } from '../../../kit/builder';
import type { Mover } from '../../../kit/mover';
import { C } from '../../../kit/palette';
import { wheel } from '../../../kit/parts/wheel';

const paint = '#ee6358';
const shade = '#c54949';
const gloss = '#ff8170';
const cream = '#fff0d6';
const chrome = '#d8e2ec';
const leather = '#905d52';
const radius = 0.405;
const track = 0.857;
const front = 1.24;
const rear = -1.2;
const steering = [0, 1.06, 0.36] as const;
const sides = [-1, 1];
const axles = [front, rear];
const wheelName = (side: number, z: number) => (z === front ? 'front' : 'rear') + side;

// A flared stepside fender with a rolled lip and an open wheel well.
function fender(b: Builder, side: number, z: number) {
  const profile = [[0.59, 0.46], [1, 0.46], [1.056, 0.465], [1.09, 0.485], [1.09, 0.54], [1.06, 0.58], [0.97, 0.61], [0.65, 0.605], [0.59, 0.46]];
  const hoop = Array.from({ length: 15 }, (_, i) => {
    const a = i * Math.PI / 14;
    return profile.map(([x, r]) => [side * x, radius + r * Math.sin(a) ** 0.74, z + r * Math.cos(a)] as const);
  });
  b.loft(side > 0 ? hoop.reverse() : hoop, paint, {}, shade);
}

function nose(b: Builder) {
  b.box(1.28, 0.84, 1.21, paint, { at: [0, 0.46, 1.27] }, 0.25);
  b.box(1.32, 0.46, 1.29, gloss, { at: [0, 0.97, 1.29] }, 0.21);
  b.box(0.046, 0.025, 0.84, chrome, { at: [0, 1.419, 1.28] }, 0);
  b.box(1.99, 0.66, 0.32, paint, { at: [0, 0.43, 1.82] }, 0.146);
  b.box(1.78, 0.48, 0.18, C.ink, { at: [0, 0.545, 1.927] }, 0.08);
  for (let i = 0; i < 3; i++) b.box(1.38, 0.06, 0.062, chrome, { at: [0, 0.62 + i * 0.126, 2.016] }, 0);
  for (const s of sides) {
    b.group({ at: [s * 0.733, 0.838, 1.999] }, () => {
      b.ball(0.212, cream, { scale: [1, 1, 0.47] }, 10);
      b.ball(0.148, '#ffdb87', { at: [0, 0, 0.049], scale: [1, 1, 0.58] }, 9);
      b.ball(0.062, C.white, { at: [-0.047, 0.045, 0.119], scale: [1, 1, 0.35] }, 6);
    });
    b.ball(0.068, C.tangerine, { at: [s * 0.74, 0.562, 1.981], scale: [1.35, 0.82, 0.68] }, 7);
    b.box(0.043, 0.046, 0.6, chrome, { at: [s * 0.647, 1.189, 1.246] }, 0);
  }
  b.box(2.09, 0.15, 0.23, chrome, { at: [0, 0.335, 1.998] }, 0.07);
}

function cab(b: Builder) {
  b.box(1.79, 0.18, 1.427, shade, { at: [0, 0.37, 0.052] }, 0);
  b.box(1.33, 0.22, 0.57, leather, { at: [0, 0.51, -0.051] }, 0);
  b.box(1.38, 0.65, 0.18, leather, { at: [0, 0.56, -0.44], rot: [-0.08, 0, 0] }, 0);
  b.box(1.78, 0.88, 0.21, paint, { at: [0, 0.38, -0.609] }, 0.095);
  b.box(1.56, 0.25, 0.29, shade, { at: [0, 1, 0.73] }, 0.1);
  b.tube([steering, [0, 0.974, 0.467], [0, 0.91, 0.744]], [0.053, 0.054, 0.068], C.ink);
  // An open sunroof leaves room for the sprout as the driver leans.
  for (const z of [-0.602, 0.679]) b.box(1.756, 0.148, 0.276, cream, { at: [0, 2.345, z] }, 0.069);
  for (const s of sides) {
    b.box(0.176, 0.597, 1.367, paint, { at: [s * 0.817, 0.41, 0.087] }, 0);
    b.box(0.19, 0.077, 1.357, cream, { at: [s * 0.822, 0.96, 0.095] }, 0);
    b.box(0.056, 0.06, 0.285, chrome, { at: [s * 0.912, 0.829, -0.281] }, 0.025);
    b.box(0.38, 0.105, 1.345, chrome, { at: [s * 0.856, 0.32, 0.018] }, 0);
    b.tube([[s * 0.817, 0.961, 0.722], [s * 0.842, 1.62, 0.784], [s * 0.803, 2.223, 0.682], [s * 0.666, 2.361, 0.681], [s * 0.43, 2.411, 0.7], [0, 2.411, 0.712]], [0.083, 0.055, 0.057, 0.064, 0.058, 0.059], paint, {}, 7);
    b.tube([[s * 0.79, 1.07, -0.617], [s * 0.793, 1.82, -0.64], [s * 0.756, 2.27, -0.619], [s * 0.62, 2.361, -0.617], [0, 2.379, -0.617]], [0.126, 0.109, 0.102, 0.094, 0.096], paint, {}, 7);
    b.box(0.262, 0.141, 1.552, cream, { at: [s * 0.76, 2.338, 0.038] }, 0.067);
    b.box(0.24, 0.094, 0.21, C.ink, { at: [s * 0.227, 0.521, 0.42], rot: [-0.24, 0, 0] }, 0);
    b.tube([[s * 0.814, 1.34, 0.763], [s * 1.02, 1.469, 0.73]], [0.025, 0.024], chrome, {}, 5, 1);
    b.ball(0.118, chrome, { at: [s * 1.048, 1.486, 0.727], scale: [1, 1.12, 0.42] }, 8);
    b.ball(0.094, C.sea, { at: [s * 1.048, 1.486, 0.698], scale: [1, 1.12, 0.38] }, 8);
  }
}

function bed(b: Builder) {
  b.box(1.44, 0.23, 1.41, shade, { at: [0, 0.44, -1.335] }, 0);
  for (let i = -3; i <= 3; i++) b.box(0.179, 0.06, 1.22, i % 2 ? C.wood : '#dba676', { at: [i * 0.187, 0.664, -1.322] }, 0);
  b.box(1.47, 0.571, 0.134, paint, { at: [0, 0.578, -1.989] }, 0.058);
  b.box(1.219, 0.316, 0.036, shade, { at: [0, 0.707, -2.051] }, 0);
  b.box(1.118, 0.244, 0.044, gloss, { at: [0, 0.743, -2.069] }, 0);
  b.box(1.59, 0.142, 0.217, chrome, { at: [0, 0.482, -2.006] }, 0.068);
  b.box(0.46, 0.236, 0.046, cream, { at: [0, 0.451, -2.116] }, 0);
  b.digits('66', 0.142, C.ink, { at: [0, 0.488, -2.146], rot: [0, Math.PI, 0] });
  for (const s of sides) {
    b.box(0.125, 0.543, 1.45, paint, { at: [s * 0.675, 0.56, -1.31] }, 0);
    b.box(0.19, 0.086, 1.508, gloss, { at: [s * 0.718, 1.073, -1.341], rot: [0, 0, s * 0.38] }, 0.036);
    b.box(0.114, 0.57, 0.127, shade, { at: [s * 0.664, 0.57, -2.018] }, 0);
    b.box(0.269, 0.089, 0.156, chrome, { at: [s * 0.786, 0.65, -1.971] }, 0);
    b.ball(0.122, chrome, { at: [s * 0.87, 0.738, -2.014], scale: [1, 1, 0.64] }, 8);
    b.ball(0.092, '#cc3544', { at: [s * 0.87, 0.738, -2.06], scale: [1, 1, 0.64] }, 7);
  }
  b.cyl(0.059, 0.06, 0.5, C.ink, { at: [-0.5, 0.294, -1.603], rot: [-Math.PI / 2, 0, 0] }, 8);
}

export default {
  name: 'pickup truck',
  voice: 'engine',
  handling: { speed: 15, run: 21, accel: 13, brake: 28, glide: 12, turn: 2.55, steer: 16, pivot: 0.24, grip: 8, reverse: 5.2, bounce: 0.19, radius: 1.93 },
  stride: 2.7,
  bob: 0,
  seat: [0, 0.626, 0.112],
  exhaust: [-0.5, 0.294, -2.112],
  view: 13.6,
  draw(b) {
    b.box(1.25, 0.237, 3.832, C.ink, { at: [0, 0.259, -0.006] }, 0);
    for (const z of axles) {
      b.box(1.75, 0.144, 0.144, C.ink, { at: [0, radius - 0.072, z] }, 0);
      for (const s of sides) fender(b, s, z);
    }
    nose(b);
    cab(b);
    bed(b);
  },
  parts: [
    ...axles.flatMap((z) => sides.map((s) => ({
      name: wheelName(s, z),
      at: [s * track, radius, z] as const,
      motion: { roll: radius },
      draw(b: Builder) {
        wheel(radius, 0.283, shade)(b);
        b.cyl(0.106, 0.132, 0.065, cream, { at: [s * 0.119, 0, 0], rot: [0, 0, -s * Math.PI / 2] }, 12);
      },
    }))),
    {
      name: 'steering',
      at: steering,
      draw(b) {
        b.torus(0.26, 0.032, leather).cyl(0.066, 0.062, 0.102, chrome, { at: [0, 0, -0.048], rot: [Math.PI / 2, 0, 0] }, 10);
        b.box(0.52, 0.048, 0.035, cream, { at: [0, -0.024, 0] }, 0);
        b.box(0.04, 0.26, 0.035, cream, { at: [0, -0.26, 0] }, 0);
      },
    },
    ...sides.map((s) => ({
      name: 'grip' + s, on: 'steering', at: [s * 0.26, 0, 0] as const,
      draw: (b: Builder) => void b.ball(0.041, shade, { scale: [1, 1.6, 1] }, 6),
    })),
  ],
  pose(m, part) {
    const body = part('body');
    const steer = m.turn * (m.speed < -0.1 ? -1 : 1);
    const road = Math.sin(m.phase) * Math.sin(m.phase * 0.41) * 0.012 * m.pace;
    body.position.y += m.jolt * 0.44 + road;
    body.rotation.set(-m.push * 0.016 - m.dangle * 0.044, 0, m.sway * 0.056 + m.turn * m.pace * 0.023);
    // Keep the contact patches on the road while the cab rocks on its springs.
    const level = body.quaternion.clone().invert();
    for (const z of axles) {
      for (const s of sides) {
        const tyre = part(wheelName(s, z));
        tyre.position.sub(body.position).applyQuaternion(level);
        tyre.rotation.set(tyre.rotation.x, z === front ? 0.4 * steer : 0, 0, 'YXZ');
        tyre.quaternion.premultiply(level);
      }
    }
    part('steering').rotation.set(0.93, 0, 0.29 * steer);
  },
} satisfies Mover;
