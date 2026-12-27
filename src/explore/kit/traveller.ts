/**
 * globechan: the logo's little globe, off on a trip. A big round head with the lands on it, on a
 * small body in a jumper. Mostly seen from behind, so that's where the fun is: a sprout, a scarf's
 * tail, a backpack and a pinwheel that turns with the wind.
 */
import { Euler, Quaternion, Vector3, type Object3D } from 'three';
import type { Mover } from './mover';
import { footfall, fromInside } from './parts/gait';
import { HEAD, PINWHEEL, TAIL, arm, backpack, boot, eye, eyeAt, gladEye, globe, jumper, leg, pinwheel, plane, sprout, stick, tail } from './parts/globechan';
import { C } from './palette';

const { sin, cos, min, max, abs, PI } = Math;
const smooth = (a: number, b: number, x: number) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** A number from 0 to 1 that looks random but is always the same for n. */
const chance = (n: number) => abs(sin(n * 127.1 + 3.7) * 43758.5) % 1;

/** Follows its target on a spring. Solved exactly, so a long frame can't make it blow up. */
class Spring {
  private x = 0;
  private v = 0;
  constructor(private stiff: number, private damp: number) {}
  to(target: number, dt: number): number {
    const { stiff: w, damp: z } = this;
    const wd = w * Math.sqrt(1 - z * z);
    const a = this.x - target;
    const b = (this.v + z * w * a) / wd;
    const [c, s, fade] = [cos(wd * dt), sin(wd * dt), Math.exp(-z * w * dt)];
    this.x = target + fade * (a * c + b * s);
    this.v = fade * (this.v * c - (a * wd + z * w * b) * s);
    return this.x;
  }
}

const newLife = () => ({
  /** The pinwheel's angle. */
  wheel: 0,
  /** Seconds it has stood still. */
  rest: 0,
  sit: new Spring(9, 0.75),
  idle: new Spring(7, 0.95),
  lookX: new Spring(9, 0.8),
  lookY: new Spring(9, 0.8),
  headRoll: new Spring(13, 0.45),
  headNod: new Spring(16, 0.5),
  leafX: new Spring(15, 0.2),
  leafZ: new Spring(13, 0.18),
  packX: new Spring(20, 0.3),
  packZ: new Spring(14, 0.3),
  /** The scarf's tail, piece by piece: each follows a little later than the one it hangs on. */
  tail: Array.from({ length: TAIL.pieces }, (_, i) => ({ x: new Spring(13 - i * 1.4, 0.42), z: new Spring(11 - i * 1.2, 0.4) })),
  brake: new Spring(12, 0.8),
  /** Leans back to brake, and rocks forward again once it has stopped. */
  lean: new Spring(13, 0.35),
  air: new Spring(16, 0.8),
  armL: new Spring(14, 0.55),
  armR: new Spring(14, 0.55),
});
/** What each one in a scene remembers from frame to frame. */
const lives = new WeakMap<Object3D, ReturnType<typeof newLife>>();

/** 1 with the eyes open. Now and then it blinks twice. */
function lids(time: number): number {
  const slot = Math.floor(time / 3.1);
  const at = time - slot * 3.1 - 0.4 - chance(slot) * 2;
  const shut = (t: number) => max(0, 1 - abs(t - 0.08) / 0.08);
  return 1 - 0.94 * max(shut(at), chance(slot + 50) > 0.7 ? shut(at - 0.26) : 0);
}

const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const AT_EASE = { busy: false, spin: 0, hop: 0, spring: 0, stretch: 0, tiptoe: 0, lookX: 0, lookY: 0, tilt: 0, glad: false, wave: 0, wag: 0, arms: 0, plane: 0, orbit: 0 };

/** What it gets up to when left alone: a wave at whoever is watching from behind, a toy plane, a good stretch. */
function fidget(rest: number): typeof AT_EASE {
  const since = rest - 4.5;
  if (since < 0 || calm?.matches) return AT_EASE;
  const [every, long] = [9.5, 6];
  const k = since % every;
  if (k > long) return AT_EASE;
  const during = (from: number, to: number, ease = 0.35) => smooth(from, from + ease, k) * (1 - smooth(to - ease, to, k));
  /** Little jumps on the spot, from one time to another. */
  const jumps = (from: number, to: number, n: number) => {
    const p = min(1, max(0, (k - from) / (to - from))) * n * PI;
    return p > 0 && p < n * PI ? { hop: abs(sin(p)), spring: -cos(p * 2) } : { hop: 0, spring: 0 };
  };
  const what = Math.floor(since / every) % 3;
  if (what === 0) {
    // Turns round in two jumps, and back again.
    const [there, happy, back] = [jumps(0, 0.7, 2), jumps(1.6, 2.6, 2), jumps(4.4, 5.1, 2)];
    const waving = during(1, 4.2);
    return {
      ...AT_EASE,
      busy: true,
      spin: PI * (smooth(0, 0.7, k) + smooth(4.4, 5.1, k)) * (k > 5.1 ? 0 : 1),
      hop: (there.hop + happy.hop + back.hop) * 0.16,
      spring: there.spring + happy.spring + back.spring,
      glad: k > 1.4 && k < 3.9,
      wave: waving,
      wag: waving * sin(k * 11) * 0.3,
      tilt: waving * 0.14,
    };
  }
  if (what === 1) {
    const orbit = k * 2.6;
    // It can only turn its head so far: it looks up as the plane passes behind.
    return { ...AT_EASE, busy: true, plane: during(0, 6, 0.7), orbit, lookX: sin(orbit) * 0.85, lookY: -0.12 - 0.12 * cos(orbit * 1.5), glad: k > 4.4 && k < 5.8 };
  }
  const reach = during(0.2, 2.6, 0.6);
  const shake = during(2.6, 3.4, 0.2);
  return { ...AT_EASE, busy: true, stretch: reach, tiptoe: reach, hop: reach * 0.05, arms: reach, wave: reach, lookY: -0.3 * reach, glad: k > 0.5 && k < 2.5, tilt: shake * sin(k * 26) * 0.1 };
}

const HIP = { x: 0.13, y: 0.27 };
const DOWN = new Vector3(0, -1, 0);
/** From the shoulder to the middle of the hand. */
const ARM = 0.245;
const [spot, way, turned, tilt, held] = [new Vector3(), new Vector3(), new Quaternion(), new Euler(), new Quaternion()];
const [ankle, shin] = [new Vector3(), new Vector3()];

export const TRAVELLER: Mover = {
  name: 'globechan',
  handling: { speed: 7.5, accel: 40, brake: 50, turn: 12, radius: 0.55 },
  stride: 2.8,
  bob: 0,
  view: 10,
  // The hips. Everything else has a joint of its own.
  draw: (b) => void b.ball(0.24, C.tealDeep, { at: [0, 0.25, 0], scale: [1.05, 0.6, 0.95] }, 9),
  parts: [
    { name: 'torso', at: [0, 0.32, 0], draw: jumper },
    { name: 'head', on: 'torso', at: [0, 0.34, 0], draw: globe },
    ...[-1, 1].flatMap((s) => [
      { name: `eye${s}`, on: 'head', at: eyeAt(s), draw: eye(s) },
      { name: `glad${s}`, on: 'head', at: eyeAt(s), draw: gladEye(s) },
      { name: `arm${s}`, on: 'torso', at: [s * 0.29, 0.22, 0.02] as const, draw: arm(s) },
      { name: `foot${s}`, at: [s * 0.17, 0.195, 0.01] as const, draw: boot },
      { name: `leg${s}`, at: [s * HIP.x, HIP.y, 0] as const, draw: leg },
      {
        name: `shin${s}`,
        at: [s * HIP.x, HIP.y, 0] as const,
        draw: (b: Parameters<typeof leg>[0]) => {
          leg(b);
          b.ball(0.112, C.tealDeep, {}, 8);
        },
      },
    ]),
    { name: 'sprout', on: 'head', at: [0, HEAD.y + HEAD.r, 0], draw: sprout },
    { name: 'pack', on: 'torso', at: [0, 0.1, -0.28], draw: backpack },
    { name: 'stick', on: 'pack', at: [0.31, -0.02, -0.14], draw: stick },
    { name: 'wheel', on: 'stick', at: PINWHEEL, draw: pinwheel },
    ...Array.from({ length: TAIL.pieces }, (_, i) => ({
      name: `tail${i}`,
      on: i ? `tail${i - 1}` : 'torso',
      at: (i ? [0, -TAIL.long, 0] : [-0.27, 0.26, -0.31]) as [number, number, number],
      draw: tail(i),
    })),
    { name: 'plane', at: [0, 1.1, 0], draw: plane },
  ],
  pose: (m, part) => {
    const body = part('body');
    let life = lives.get(body);
    if (!life) lives.set(body, (life = newLife()));
    const { time: t, dt, phase, stride, turn, push } = m;
    const pace = min(1, abs(m.pace));
    const cycling = m.pedals !== null;

    const sit = life.sit.to(m.riding ? 1 : 0, dt);
    const seated = min(1, max(0, sit));
    const air = life.air.to(m.air > 0.02 ? 1 : 0, dt);
    const rise = min(1, max(-1, m.rise / 5)) * (m.air > 0.02 ? 1 : 0);
    const walk = stride * (1 - seated) * (1 - min(1, max(0, air)));
    const busy = abs(m.speed) > 0.05 || m.air > 0.02;
    const idle = life.idle.to(busy ? 0 : 1, dt);
    if (m.riding) life.rest = 0;
    else if (!busy) life.rest += dt;
    // Set off in the middle of something: that fades out first, or it would jump.
    else if (idle < 0.02) life.rest = 0;
    const act = fidget(life.rest);
    const braced = max(0, life.brake.to(m.riding || m.air > 0.02 ? 0 : max(0, -push), dt)) * (1 - seated);

    // One hop per foot: lowest when that foot is right under it, highest between the two.
    const hop = (0.5 - 0.5 * sin(phase * 2)) * walk;
    const spring = -sin(phase * 2) * walk + rise * 1.8 - m.land * 2.4 + act.spring * idle;
    const breath = sin(t * 2.3);
    const jolt = (cycling ? abs(m.jolt) * 2 : abs(sin(t * 8))) * pace * seated;
    const tall = 1 + spring * 0.065 + breath * 0.014 * idle + act.stretch * 0.09 * idle + jolt * 0.03 + m.call * 0.08;
    const wide = 1 / Math.sqrt(tall);
    const roll = cos(phase - PI / 4) * 0.1 * walk;

    body.position.y += hop * (0.13 + 0.05 * m.run) + act.hop * idle - sit * 0.08 + jolt * 0.05 + m.call * 0.08;
    body.rotation.x = walk * (0.14 * pace + 0.1 * m.run) + life.lean.to(push * (0.22 - 0.1 * seated), dt) + (cycling ? 0.23 : -0.05) * seated;
    body.rotation.y = act.spin * idle;
    body.rotation.z = roll - turn * 0.2 * pace + sin(t * 0.9) * 0.018 * idle;

    const torso = part('torso');
    torso.scale.set(wide, tall, wide);
    torso.rotation.y = cos(phase) * 0.16 * walk + sin(t * 0.45) * 0.05 * idle;

    // The head balances on top: it stays more level than the body, and comes after it.
    const head = part('head');
    const slot = Math.floor(t / 3.7);
    const curious = chance(slot) > 0.45 && !act.busy ? idle : 0;
    const lx = life.lookX.to(curious * (chance(slot + 9) - 0.5) * 1.5 + act.lookX * idle + turn * 0.35, dt);
    const ly = life.lookY.to(curious * (chance(slot + 21) - 0.55) * 0.45 + act.lookY * idle, dt);
    head.rotation.x = ly + life.headNod.to(spring * 0.06 - push * 0.14 * walk, dt) - body.rotation.x * 0.45;
    head.rotation.y = lx;
    head.rotation.z = life.headRoll.to(-roll * 0.9 - turn * 0.1, dt) + (sin(t * 1.15) * 0.022 + act.tilt) * idle;

    const glad = (act.glad && idle > 0.5) || m.call > 0.1 || (m.riding && pace > 0.75) || m.air > 0.15;
    const open = lids(t);
    for (const s of [-1, 1]) {
      part(`eye${s}`).scale.setScalar(glad ? 0.001 : 1);
      part(`eye${s}`).scale.y *= open;
      part(`glad${s}`).scale.setScalar(glad ? 1 : 0.001);

      // On the ground they stay put while the body goes over them, whatever it does up there.
      const step = phase + (s > 0 ? 0 : PI);
      const { z, lift, swing } = footfall(step, m.step, 0.27 - 0.05 * m.run);
      const foot = part(`foot${s}`);
      const loose = min(1, max(seated, air));
      const spin = act.spin * idle;
      const ahead = z * walk + 0.17 * braced;
      spot.set(s * (0.17 + 0.03 * braced), 0.195 + act.hop * idle + lift * (0.17 + 0.1 * m.run) * walk + 0.02 * act.tiptoe * idle, 0.01 + ahead);
      if (spin) spot.applyAxisAngle(body.up, spin);
      fromInside(body, spot);
      turned.setFromEuler(tilt.set((lift * (1.25 - 1.9 * swing) * (1 + 0.4 * m.run)) * walk - 0.3 * braced + act.tiptoe * 0.35 * idle, s * 0.16 + spin, 0));
      turned.premultiply(held.copy(body.quaternion).invert());
      // Off the ground, or on a seat, they go with the body.
      const [out, down, fore] = m.astride ? [0.33, -0.1, 0.12] : [0.05, 0.05, 0.3];
      foot.position.x += s * out * seated;
      foot.position.y += seated * (down + sin(t * 5 + s) * 0.015) - air * 0.06;
      foot.position.z += fore * seated;
      foot.rotation.set((m.astride ? -0.2 : -0.75) * seated + air * (0.45 + s * 0.15), s * (0.16 + (m.astride ? 0.35 * seated : 0)), 0);
      foot.position.lerp(spot, 1 - loose);
      foot.quaternion.slerp(turned, 1 - loose);
      const trouser = part(`leg${s}`);
      const lower = part(`shin${s}`);
      const side = s > 0 ? 1 : 0;
      const pedal = m.pedals?.[side];
      const planted = seated * (1 - min(1, max(0, air)));
      if (pedal) {
        // The sole's center is below and a little forward of the boot's joint.
        spot.set(pedal[0], pedal[1] + 0.193, pedal[2] - 0.055);
        foot.position.lerp(fromInside(body, spot), planted);
        foot.quaternion.slerp(turned.copy(body.quaternion).invert(), planted);
      }
      ankle.set(0, 0.06, -0.02).applyQuaternion(foot.quaternion).add(foot.position);
      way.copy(ankle).sub(trouser.position);
      lower.visible = !!pedal && planted > 0.001;
      if (lower.visible) {
        // Bend the knee forward in the plane of the hip and ankle. Both parts of the leg
        // stay about the same length as a foot rises or falls over a full crank turn.
        const length = way.length();
        const bend = Math.sqrt(max(0, 0.39 ** 2 - (length / 2) ** 2)) * planted;
        shin.set(s * 0.25, 0, 1);
        shin.addScaledVector(way, -shin.dot(way) / max(1e-8, way.lengthSq())).normalize();
        lower.position.copy(trouser.position).addScaledVector(way, 0.5).addScaledVector(shin, bend);
        shin.copy(ankle).sub(lower.position);
        lower.scale.y = max(0.05, shin.length());
        lower.quaternion.setFromUnitVectors(DOWN, shin.normalize());
        way.copy(lower.position).sub(trouser.position);
      }
      trouser.scale.y = max(0.05, way.length());
      trouser.quaternion.setFromUnitVectors(DOWN, way.normalize());

      const hand = part(`arm${s}`);
      const raised = s > 0 ? act.wave : act.arms;
      const up = life[s > 0 ? 'armL' : 'armR'].to(max(raised * idle, air * 0.62, m.call * 0.8), dt);
      // Up past the big head: they reach a little.
      hand.position.x += s * 0.13 * up;
      hand.position.y += 0.06 * up;
      hand.scale.setScalar(1 + 0.2 * up);
      hand.rotation.x = (-cos(step - PI / 4) * 0.85 * (1 - 0.6 * m.run) + 0.75 * m.run) * walk - 1.15 * seated * (1 - up);
      hand.rotation.z = s * (0.42 + (0.25 + 0.4 * m.run) * walk + breath * 0.03 * idle + hop * 0.25 - 0.3 * seated + up * 1.95 + (s > 0 ? act.wag * idle : 0));
      const grip = m.grips?.[side];
      if (!grip) continue;
      // Holding on: the arm points at the handlebar, wherever that turns, and reaches a little.
      fromInside(torso, fromInside(body, spot.set(...grip))).divide(torso.scale).sub(hand.position);
      const hold = cycling ? planted : seated * (1 - air) * (1 - up);
      const long = spot.length();
      hand.quaternion.slerp(turned.setFromUnitVectors(DOWN, spot.divideScalar(long)), hold);
      hand.scale.y *= 1 + (min(1.4, long / ARM) - 1) * hold;
    }

    // What hangs loose follows late.
    const wind = pace * (1 - seated * 0.35);
    const leaf = part('sprout');
    leaf.rotation.x = life.leafX.to(-0.5 * wind - spring * 0.14 - push * 0.2, dt) + sin(t * 1.9) * 0.06;
    leaf.rotation.z = life.leafZ.to(-roll * 1.6 + turn * 0.4 - lx * 0.2, dt) + sin(t * 1.3 + 1) * 0.07;
    const pack = part('pack');
    pack.rotation.x = life.packX.to(spring * -0.08 + 0.06 * wind, dt);
    pack.rotation.z = life.packZ.to(-roll * 0.9, dt);
    // Streaming out behind, with a wave running down it. Each piece turns on from the one before.
    let [upTo, across] = [0, 0];
    life.tail.forEach(({ x, z }, i) => {
      const end = (i + 1) / TAIL.pieces;
      const flap = sin(t * (7 + 5 * wind) - i * 1.05) * (0.05 + 0.3 * wind) * (0.35 + end);
      const lift = x.to(0.2 * (1 - end) + 1.5 * wind * (1 - 0.18 * end) - m.rise * 0.12 - spring * 0.12 * end, dt) + flap;
      const side = z.to(-0.6 * (1 - 0.95 * end) - 0.3 * wind + (turn * 0.8 - roll * 1.5) * (0.5 + end) - lx * 0.1, dt) + sin(t * 1.6 - i * 0.7) * 0.07 * end;
      part(`tail${i}`).rotation.set(lift - upTo, 0, side - across);
      [upTo, across] = [lift, side];
    });
    part('stick').rotation.set(-0.12 - 0.1 * wind, 0, -0.42 + pack.rotation.z);
    life.wheel += dt * (1.1 + 0.7 * sin(t * 0.8) + 13 * wind);
    part('wheel').rotation.z = life.wheel;

    // A toy plane that circles its globe.
    const plane = part('plane');
    const flying = act.plane * idle;
    plane.scale.setScalar(max(0.001, flying));
    if (flying <= 0) return;
    const a = act.orbit;
    const far = 0.35 + 0.55 * flying;
    plane.position.set(sin(a) * far, 1.25 + sin(a * 1.5) * 0.16, cos(a) * far);
    plane.rotation.set(0, a + PI / 2, -0.4, 'YXZ');
  },
};
