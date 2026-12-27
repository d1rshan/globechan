import type { Builder } from '../../../kit/builder';
import type { Mover } from '../../../kit/mover';
import { C } from '../../../kit/palette';
import { wheel } from '../../../kit/parts/wheel';

type V3 = readonly [number, number, number];

const PAINT = '#f08f80';
const PAINT_LOW = '#d86f68';
const PAINT_LIGHT = '#fbb5a6';
const CREAM = '#fff6df';
const CANVAS = '#fff0cf';
const CANVAS_LOW = '#ecd2a2';
const SEAT = '#6fc0b4';
const SEAT_LOW = '#54a79c';
const CHROME = '#dfe4ee';
const GLASS = '#dff1fa';

const R = 0.4;
/** Its wheels, [x, z]. */
const FRONT = [0.8, 1.02] as const;
const REAR = [0.8, -0.98] as const;

/** Where the doors end and the windows begin. */
const BELT = 1.24;

/** A line across the car at [height, z], `half` wide, its ends bent down by `drop` and back by `tuck`. */
function across(y: number, z: number, half: number, drop: number, tuck = 0, n = 8): V3[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * 2 - 1;
    return [t * half, y - drop * Math.abs(t) ** 3.2, z + tuck * Math.abs(t) ** 3.2] as const;
  });
}

/** The tub's outline at one place along the car, from its left belt under the floor to its right one. */
function tub(z: number, half: number, top: number, low: number): V3[] {
  const side: [number, number][] = [[1, top], [1.03, top - 0.22], [1.03, low + 0.26], [0.95, low + 0.07], [0.72, low]];
  return [...side.map(([k, y]) => [half * k, y, z] as const), ...[...side].reverse().map(([k, y]) => [-half * k, y, z] as const)];
}

function body(b: Builder) {
  b.loft([tub(0.78, 0.6, BELT, 0.44), tub(0.55, 0.71, BELT, 0.4), tub(-0.2, 0.76, BELT, 0.38), tub(-0.9, 0.73, BELT, 0.4), tub(-1.35, 0.62, BELT, 0.48)], PAINT, {}, PAINT_LOW, true);
  b.box(1.3, 0.1, 1.9, C.rockDeep, { at: [0, 0.46, -0.3] }, 0);
  // The scuttle, behind the bonnet.
  b.box(1.26, 0.74, 0.16, PAINT, { at: [0, 0.54, 0.74] }, 0.07);
  // The rounded tail: up from the bumper and over to where the roof rolls back.
  b.loft([across(2.03, -0.62, 0.6, 0.12), across(1.93, -0.98, 0.61, 0.13), across(1.66, -1.27, 0.62, 0.1, 0.06), across(1.28, -1.45, 0.62, 0.02, 0.12), across(0.86, -1.53, 0.62, 0, 0.14), across(0.5, -1.46, 0.6, 0, 0.12)].reverse(), PAINT, { rot: [0, 0, 0] }, PAINT_LOW, true);
  for (const s of [-1, 1]) {
    // Its sides, from the back window to the boot.
    const side: V3[][] = [
      [[s * 0.6, 1.92, -0.62], [s * 0.61, 1.8, -0.98], [s * 0.62, 1.57, -1.21], [s * 0.62, 1.26, -1.33]],
      [[s * 0.7, BELT, -0.66], [s * 0.72, BELT, -0.9], [s * 0.67, BELT, -1.15], [s * 0.62, BELT, -1.33]],
    ];
    b.loft(side, PAINT, {}, undefined, true);
    // The arched rail over the windows, and a post between the doors.
    b.tube([[s * 0.6, BELT, 0.78], [s * 0.6, 1.5, 0.64], [s * 0.6, 1.78, 0.42], [s * 0.61, 1.97, -0.02], [s * 0.61, 1.99, -0.6], [s * 0.61, 1.82, -0.98]], [0.06, 0.055, 0.065, 0.065, 0.065, 0.05], PAINT_LIGHT, {}, 7, 2);
    b.tube([[s * 0.76, BELT - 0.04, -0.12], [s * 0.71, 1.6, -0.12], [s * 0.6, 2.0, -0.12]], [0.05, 0.045, 0.045], PAINT_LIGHT, {}, 6, 1);
    b.tube([[s * 0.63, BELT, 0.76], [s * 0.76, BELT + 0.01, 0.35], [s * 0.78, BELT + 0.01, -0.3], [s * 0.74, BELT + 0.01, -0.9], [s * 0.64, BELT, -1.32]], [0.05, 0.055, 0.055, 0.055, 0.04], CREAM, {}, 6, 2);
    // Doors: seams and handles, and the windows' lower halves folded up as they do.
    for (const z of [0.44, -0.12, -0.6]) b.box(0.02, 0.56, 0.024, PAINT_LOW, { at: [s * (z === -0.12 ? 0.783 : 0.762), 0.62, z] }, 0);
    for (const z of [0.02, -0.5]) b.box(0.05, 0.05, 0.16, CHROME, { at: [s * 0.79, 1.05, z] }, 0);
    // Back wings, low over their wheels.
    b.blob(0.5, PAINT, { at: [s * 0.79, 0.62, REAR[1] - 0.02], scale: [0.36, 0.72, 1.18] }, { foot: PAINT_LOW, lump: 0, detail: 2 });
    b.ball(0.085, '#ef6f5e', { at: [s * 0.52, 0.92, -1.47], scale: [1, 1.3, 0.6] }, 8).ball(0.055, C.tangerine, { at: [s * 0.52, 0.75, -1.47], scale: [1, 1, 0.6] }, 7);
    // Mirrors for ears.
    b.tube([[s * 0.64, 1.34, 0.72], [s * 0.86, 1.42, 0.78]], [0.024, 0.024], CHROME, {}, 5, 1).ball(0.125, CHROME, { at: [s * 0.92, 1.46, 0.78], scale: [0.95, 0.9, 0.45] }, 8).ball(0.1, GLASS, { at: [s * 0.92, 1.46, 0.755], scale: [0.95, 0.9, 0.42] }, 7);
  }

  // Windscreen: only its frame and wipers, and low, so its top bar stays under the driver's chin.
  b.tube([[-0.6, 1.7, 0.5], [0, 1.72, 0.54], [0.6, 1.7, 0.5]], [0.06, 0.06, 0.06], PAINT_LIGHT, {}, 7, 2);
  b.box(1.2, 0.07, 0.1, CREAM, { at: [0, 1.25, 0.77] }, 0);
  for (const x of [-0.3, 0.2]) b.tube([[x, 1.31, 0.79], [x + 0.26, 1.5, 0.69]], [0.018, 0.014], C.ink, {}, 4, 1);

  // The roof, rolled right back and buckled down.
  b.tube([[-0.66, 2.08, -0.66], [-0.3, 2.13, -0.67], [0.3, 2.13, -0.67], [0.66, 2.08, -0.66]], [0.15, 0.17, 0.17, 0.15], CANVAS, {}, 10, 1, CANVAS_LOW);
  for (const s of [-1, 1]) {
    b.cyl(0.1, 0.1, 0.03, CANVAS_LOW, { at: [s * 0.665 + 0.015, 2.08, -0.66], rot: [0, 0, Math.PI / 2] }, 10).cyl(0.045, 0.045, 0.04, CANVAS, { at: [s * 0.665 + 0.02, 2.08, -0.66], rot: [0, 0, Math.PI / 2] }, 7);
    b.box(0.08, 0.36, 0.37, SEAT_LOW, { at: [s * 0.36, 1.94, -0.668] }, 0.09);
  }
  // Back window, boot lid, plate and bumper.
  b.group({ at: [0, 1.485, -1.385], rot: [0.45, Math.PI, 0] }, () => b.box(0.8, 0.3, 0.05, CREAM, { at: [0, -0.02, 0] }, 0).box(0.68, 0.2, 0.05, GLASS, { at: [0, 0.03, 0.015] }, 0));
  b.group({ at: [0, 0, -1.53], rot: [0, Math.PI, 0] }, () => {
    b.box(0.5, 0.2, 0.05, C.white, { at: [0, 0.72, 0.01] }, 0).digits('75', 0.12, C.ink, { at: [0, 0.755, 0.045] });
    b.box(0.22, 0.05, 0.06, CHROME, { at: [0, 1.12, -0.03] }, 0);
  });
  b.tube([[-0.74, 0.5, -1.4], [-0.5, 0.47, -1.6], [0, 0.46, -1.63], [0.5, 0.47, -1.6], [0.74, 0.5, -1.4]], [0.045, 0.05, 0.05, 0.05, 0.045], CHROME, {}, 6, 2);

  // The bonnet: a long ribbed snout that slopes to a round nose.
  const ribs = 10;
  const snout = ([[0.74, 0.57, 1.28], [1.06, 0.5, 1.2], [1.36, 0.42, 1.07], [1.53, 0.36, 0.93], [1.58, 0.3, 0.8]] as const).map(([z, half, top]) =>
    Array.from({ length: ribs + 1 }, (_, i): V3 => {
      const a = Math.PI * (1 - i / ribs);
      const c = Math.cos(a);
      return [Math.sign(c) * Math.abs(c) ** 0.75 * half, 0.5 + Math.sin(a) ** 0.6 * (top - 0.5), z];
    })
  );
  b.loft([...snout].reverse(), PAINT, {}, PAINT_LOW);
  for (const i of [2, 3, 4, 5, 6, 7, 8]) b.tube(snout.slice(0, 4).map((line) => line[i]), [0.03, 0.028, 0.026, 0.02], PAINT_LIGHT, {}, 5, 1);
  // The grille: rounded, chrome, with bars and no badge.
  b.group({ at: [0, 0.48, 1.52] }, () => {
    b.box(0.66, 0.46, 0.14, CHROME, {}, 0.065).box(0.54, 0.35, 0.05, '#7f8aa6', { at: [0, 0.055, 0.06] }, 0);
    for (let i = 0; i < 4; i++) b.box(0.52, 0.035, 0.04, CHROME, { at: [0, 0.095 + i * 0.08, 0.075] }, 0);
  });
  // A bumper that smiles, and eyes set wide on a bar of their own.
  b.tube([[-0.86, 0.56, 1.5], [-0.55, 0.44, 1.68], [0, 0.4, 1.73], [0.55, 0.44, 1.68], [0.86, 0.56, 1.5]], [0.045, 0.052, 0.052, 0.052, 0.045], C.white, {}, 7, 2);
  b.tube([[-0.56, 1.02, 1.3], [0, 0.98, 1.36], [0.56, 1.02, 1.3]], [0.035, 0.035, 0.035], CHROME, {}, 6, 1);
  for (const s of [-1, 1]) {
    b.group({ at: [s * 0.58, 1.12, 1.34], rot: [-0.06, s * 0.08, 0] }, () => {
      b.lathe([[0, -0.2], [0.1, -0.17], [0.2, -0.02], [0.215, 0.07], [0.17, 0.09]], PAINT_LIGHT, { rot: [Math.PI / 2, 0, 0] }, 12).lathe([[0.2, 0.05], [0.228, 0.075], [0.2, 0.115], [0.16, 0.1]], CHROME, { rot: [Math.PI / 2, 0, 0] }, 14);
      b.ball(0.18, '#fff3bf', { at: [0, 0, 0.07], scale: [1, 1, 0.45] }, 10).ball(0.045, C.white, { at: [-0.06, 0.07, 0.14], scale: [1, 1, 0.4] }, 6);
    });
    b.ball(0.06, C.tangerine, { at: [s * 0.8, 0.86, 1.4], scale: [1, 1, 0.8] }, 7);
    // Front wings: full, round and apart from the bonnet.
    const n = 6;
    const arc = Array.from({ length: n + 1 }, (_, i): V3 => {
      const a = (0.1 + (0.98 * i) / n) * Math.PI;
      return [0, Math.sin(a) * (R + 0.1), Math.cos(a) * (R + 0.1)];
    });
    b.group({ at: [s * 0.77, R + 0.02, FRONT[1]], scale: [2.0, 1, 1] }, () => b.tube(arc, arc.map((_, i) => (i === 0 ? 0.06 : i === n ? 0.075 : 0.1)), PAINT, {}, 7, 2, PAINT_LOW));
    b.box(0.3, 0.36, 0.5, PAINT_LOW, { at: [s * 0.55, 0.5, 1.05] }, 0);
    b.box(0.2, 0.06, 0.9, C.rockDeep, { at: [s * 0.78, 0.4, 0.02] }, 0);
  }

  // Inside: a driver's seat of striped canvas, a bench behind, and a dashboard.
  b.box(0.9, 0.26, 0.6, SEAT, { at: [0, 0.74, -0.14] }, 0.09);
  for (const x of [-0.24, 0, 0.24]) b.box(0.07, 0.02, 0.5, CREAM, { at: [x, 0.995, -0.14] }, 0);
  b.box(1.2, 0.3, 0.42, SEAT_LOW, { at: [0, 0.6, -0.86] }, 0);
  b.box(1.16, 0.16, 0.14, CREAM, { at: [0, 1.06, 0.62] }, 0);
  // A little exhaust.
  b.cyl(0.055, 0.045, 0.3, CHROME, { at: [-0.45, 0.36, -1.45], rot: [-Math.PI / 2, 0, 0] }, 8);
}

const COLUMN = 0.5;

export default {
  name: 'little car',
  voice: 'engine',
  handling: { speed: 16.5, run: 22, accel: 14, brake: 30, glide: 13, turn: 2.6, steer: 16, pivot: 0.3, grip: 6, reverse: 5, bounce: 0.38, radius: 1.5 },
  stride: 1.7,
  bob: 0,
  seat: [0, 1.0, -0.14],
  exhaust: [-0.45, 0.42, -1.75],
  view: 13,
  draw: body,
  parts: [
    // The front wheels turn on their own hubs.
    ...[1, -1].map((s) => ({ name: `hub${s}`, at: [s * FRONT[0], R, FRONT[1]] as const, draw: (b: Builder) => void b.ball(0.08, C.ink, {}, 5) })),
    ...[1, -1].map((s) => ({ name: `front${s}`, on: `hub${s}`, at: [0, 0, 0] as const, draw: wheel(R, 0.22, CREAM), motion: { roll: R } })),
    ...[1, -1].map((s) => ({ name: `rear${s}`, at: [s * REAR[0], R, REAR[1]] as const, draw: wheel(R, 0.22, CREAM), motion: { roll: R } })),
    {
      name: 'bar',
      at: [0, 1.42, 0.31],
      draw: (b) => {
        b.group({ rot: [COLUMN, 0, 0] }, () => {
          b.torus(0.27, 0.036, C.ink).ball(0.075, CREAM, { scale: [1, 1, 0.6] }, 8);
          b.box(0.5, 0.045, 0.03, CHROME, { at: [0, -0.022, 0] }, 0);
          b.cyl(0.03, 0.03, 0.32, CHROME, { rot: [Math.PI / 2, 0, 0] }, 6);
        });
      },
    },
    ...[-1, 1].map((s) => ({ name: `grip${s}`, on: 'bar', at: [s * 0.27, 0, 0] as const, draw: (b: Builder) => void b.ball(0.05, C.ink, {}, 5) })),
    // Bread for the picnic, tucked in behind the rolled roof.
    {
      name: 'picnic',
      at: [0, 2.1, -0.84],
      draw: (b) => {
        for (const [x, y, z, long, turn] of [[-0.02, 0.17, 0.02, 1.16, 0.05], [0.1, -0.05, -0.13, 0.98, -0.06]]) {
          b.group({ at: [x, y, z], rot: [0, turn, 0] }, () => {
            const h = long / 2;
            b.tube([[-h, 0, 0], [-h * 0.8, 0, 0], [0, 0.02, 0], [h * 0.8, 0, 0], [h, 0, 0]], [0.03, 0.085, 0.1, 0.085, 0.03], '#e9b06a', {}, 7, 1, '#cf8f50');
            for (let i = -2; i <= 2; i++) b.box(0.15, 0.03, 0.035, '#fbe3b4', { at: [i * h * 0.3, 0.075, -0.045], rot: [-0.5, 0.6, 0] }, 0);
          });
        }
      },
    },
    // A sprig of lavender under one mirror, for the smell.
    {
      name: 'charm',
      at: [0.92, 1.36, 0.78],
      draw: (b) => {
        b.cyl(0.01, 0.01, 0.12, C.ink, { at: [0, -0.12, 0] }, 4);
        for (const s of [-1, 0, 1]) b.lathe([[0, -0.24], [0.035, -0.18], [0.03, -0.06], [0, 0]], s ? '#a898ee' : '#c0b3f7', { at: [s * 0.04, -0.1, 0], rot: [0, 0, s * 0.3] }, 6);
      },
    },
    {
      name: 'aerial',
      at: [-0.58, 1.26, 0.8],
      draw: (b) => {
        b.tube([[0, 0, 0], [0, 0.55, -0.05], [0, 1.05, -0.16]], [0.02, 0.016, 0.012], C.ink, {}, 5);
        b.ball(0.06, C.butter, { at: [0, 1.07, -0.165] }, 7);
      },
    },
  ],
  pose: (m, part) => {
    const { time: t, pace, turn, push, jolt, dangle, sway, speed, phase } = m;
    const body = part('body');
    const running = m.riding ? 1 : 0;
    const shiver = running * (1 - Math.min(1, pace * 3)) * Math.sin(t * 46) * 0.008;
    const road = Math.sin(phase * 0.8) * Math.sin(phase * 0.33 + 1) * 0.035 * Math.min(1, pace * 2);
    const toot = Math.sin(m.call * 14) * m.call * 0.05;
    // Famously soft springs, made to cross a ploughed field: it leans and nods more than the rickshaw.
    const lean = turn * pace * 0.075 + sway * 0.2 + road * 0.5 + shiver * 0.6;
    const pitch = -push * 0.05 - dangle * 0.26 + road * 0.5;
    const up = jolt + road + shiver + toot;
    body.position.y += up;
    body.rotation.set(pitch, 0, lean);
    body.scale.set(1 - toot * 0.6, 1 + toot, 1);

    // All four wheels stay on the ground while the rest of it rocks.
    const steer = turn * 0.45 * (speed < -0.1 ? -1 : 1);
    for (const s of [-1, 1]) {
      for (const [name, x, z] of [[`hub${s}`, s * FRONT[0], FRONT[1]], [`rear${s}`, s * REAR[0], REAR[1]]] as const) part(name).position.y -= up + x * lean - z * pitch;
      part(`hub${s}`).rotation.y = steer;
    }
    // Round its slanting column, and not so far that the hands cross.
    part('bar').rotation.set(0, Math.sin(COLUMN) * -steer * 1.3, Math.cos(COLUMN) * -steer * 1.3);

    const breeze = Math.sin(t * 1.7) * 0.05;
    part('charm').rotation.set(dangle * 0.9 + breeze, 0, sway + breeze);
    part('picnic').rotation.set(dangle * 0.25, 0, sway * 0.3);
    part('aerial').rotation.set(-dangle * 0.8 - pace * 0.25 + jolt, 0, sway * 0.6 + Math.sin(t * 9) * 0.03 * pace);
  },
} satisfies Mover;
