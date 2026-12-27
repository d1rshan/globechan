/** A mover in the scene: its body, and its parts moving with the ground it covers. */
import { Group, Mesh, MeshLambertMaterial, Vector3, type Material, type Object3D } from 'three';
import { angleTo, clamp } from '../geometry';
import { Builder } from '../kit/builder';
import type { Motion, Mover, MovingPart } from '../kit/mover';
import { topSpeed, type Body } from './movement';

/** A place to jump from: in the ride's space when getting on, the world's when getting off. */
export interface Perch {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** Seconds and height of the jump on and off a ride. */
const LEAP = 0.42;
const ARC = 0.85;

export class MoverView {
  readonly group = new Group();
  /** Off the ground in a hop. Only this rises: the round shade stays down. */
  private lift = new Group();
  /** Everything that bobs and leans; a rider sits on it. */
  readonly inner = new Group();
  private limbs: { joint: Group; part: MovingPart }[] = [];
  private byName = new Map<string, Object3D>();
  private was: { yaw: number; speed: number };
  readonly motion: Motion = {
    time: 0, dt: 0, speed: 0, pace: 0, distance: 0, run: 0, phase: 0, stride: 0, step: 1, turn: 0, push: 0,
    air: 0, rise: 0, land: 0, call: 0, jolt: 0, dangle: 0, sway: 0, idle: 0, riding: false, astride: false, grips: null, pedals: null,
  };
  /** How fast each spring is moving. */
  private spring = { jolt: 0, dangle: 0, sway: 0 };
  private seat: readonly [number, number, number] | null = null;
  private leap: (Perch & { t: number }) | null = null;
  /** Someone is on it. */
  ridden = false;

  constructor(
    readonly mover: Mover,
    readonly body: Body,
    material: Material = new MeshLambertMaterial({ vertexColors: true }),
    /** The player asked for less motion: nothing rocks on its springs. */
    private still = false
  ) {
    const mesh = (draw: (b: Builder) => void) => {
      const b = new Builder();
      draw(b);
      return new Mesh(b.build(), material);
    };
    this.inner.add(mesh((b) => mover.draw(b)));
    this.byName.set('body', this.inner);
    for (const part of mover.parts) {
      const joint = new Group();
      joint.add(mesh((b) => part.draw(b)));
      (part.on ? this.part(part.on) : this.inner).add(joint);
      if (part.name) this.byName.set(part.name, joint);
      this.limbs.push({ joint, part });
    }
    this.group.add(this.lift.add(this.inner));
    this.was = { yaw: body.yaw, speed: body.speed };
    // Parked side by side, no two blink at once.
    this.motion.time = Math.abs(body.x * 7.3 + body.z * 3.1) % 20;
    this.update(0);
  }

  /** A named part's joint. */
  part = (name: string): Object3D => {
    const p = this.byName.get(name);
    if (!p) throw new Error(`${this.mover.name}: no part called "${name}"`);
    return p;
  };

  update(dt: number, rolled = this.body.speed * dt): void {
    const { body, mover, motion: m, was } = this;
    const { handling } = mover;
    const seated = !!this.seat;
    const fast = Math.abs(body.speed);
    const ease = Math.min(1, dt * 12);
    m.time += dt;
    m.dt = dt;
    m.speed = body.speed;
    m.pace = clamp(fast / topSpeed(handling), 0, 1);
    // A rider sits: whatever the ride does isn't their own running.
    m.run += ((seated ? 0 : clamp((fast - handling.speed) / (topSpeed(handling) - handling.speed || 1), 0, 1)) - m.run) * Math.min(1, dt * 8);
    m.distance += rolled;
    // Longer strides when running, or the legs would blur; short ones when slow, so stopping is a few small steps.
    m.step = mover.stride * (1 + 0.35 * m.run) * (0.45 + 0.55 * Math.min(1, fast / handling.speed));
    m.phase += ((body.speed * dt) / m.step) * Math.PI * 2;
    m.stride += (Math.min(1, fast / 3) - m.stride) * ease;
    m.idle = fast < 0.05 ? m.idle + dt : 0;
    if (dt > 0) {
      const gained = (body.speed - was.speed) / dt;
      const turned = angleTo(was.yaw, body.yaw) / dt;
      m.turn += (clamp(turned / handling.turn, -1, 1) - m.turn) * ease;
      m.push += (clamp(gained / handling.accel, -1, 1) - m.push) * ease;
      was.yaw = body.yaw;
      was.speed = body.speed;
      this.swing(gained, turned * body.speed, dt);
    }
    m.land = Math.max(0, m.land - dt * 3);
    m.call = Math.max(0, m.call - dt * 2);
    m.riding = this.ridden || seated;
    this.stand(dt);

    this.inner.position.set(0, seated ? 0 : Math.abs(Math.sin(m.phase)) * mover.bob * m.stride * (m.air > 0 ? 0 : 1), 0);
    this.inner.rotation.set(0, 0, 0);
    this.inner.scale.set(1, 1, 1);
    for (const { joint, part } of this.limbs) {
      joint.position.set(...part.at);
      joint.rotation.set(0, 0, 0);
      joint.scale.set(1, 1, 1);
      const { motion } = part;
      if (!motion) continue;
      if ('roll' in motion) joint.rotation.x = m.distance / motion.roll;
      else joint.rotation.x = seated ? -0.9 : Math.sin(m.phase + (motion.back ? Math.PI : 0)) * motion.swing * m.stride;
    }
    mover.pose?.(m, this.part);
  }

  /** Where it is: on the ground, in its seat, or in the air between the two. */
  private stand(dt: number): void {
    const { body, motion: m, seat, leap } = this;
    let [x, y, z] = seat ?? [body.x, 0, body.z];
    let yaw = seat ? 0 : body.yaw;
    let up = seat ? 0 : body.y;
    m.rise = seat ? 0 : body.rise;
    if (leap) {
      leap.t = Math.min(1, leap.t + dt / LEAP);
      const { t } = leap;
      const left = 1 - t;
      x += (leap.x - x) * left;
      z += (leap.z - z) * left;
      yaw += angleTo(yaw, leap.yaw) * left * left;
      const from = leap.y;
      const to = y;
      y = 0;
      up = from * left + to * t + 4 * ARC * t * left;
      m.rise = (to - from + 4 * ARC * (1 - 2 * t)) / LEAP;
      m.air = 4 * ARC * t * left;
      if (t >= 1) {
        this.leap = null;
        m.land = 1;
      }
    } else {
      if (m.air > 0 && up === 0) m.land = 1;
      m.air = up;
    }
    this.group.position.set(x, y, z);
    this.group.rotation.y = yaw;
    this.lift.position.y = up;
  }

  private swing(gained: number, sideways: number, dt: number): void {
    const { motion: m, spring: v } = this;
    // A jump in time (the previewer, a hidden tab): let them hang still.
    if (dt > 0.1 || this.still) return void Object.assign(m, { jolt: 0, dangle: 0, sway: 0 });
    const [fore, side] = [clamp(gained, -40, 40) * 0.016, clamp(sideways, -40, 40) * 0.016];
    const n = Math.ceil(dt * 120);
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      v.jolt += (-260 * m.jolt - 13 * v.jolt) * h;
      m.jolt += v.jolt * h;
      v.dangle += (70 * (fore - m.dangle) - 3.6 * v.dangle) * h;
      m.dangle += v.dangle * h;
      v.sway += (70 * (side - m.sway) - 3.6 * v.sway) * h;
      m.sway += v.sway * h;
    }
  }

  /** A push down on its springs (or up, below 0): someone lands in the seat, a bump. Units a second. */
  knock(by: number): void {
    this.spring.jolt -= by;
  }

  /** It honks or calls. */
  call(): void {
    this.motion.call = 1;
  }

  /** Jumps to where it now belongs from here, instead of just being there. */
  leapFrom(from: Perch): void {
    this.leap = { ...from, t: 0 };
    this.update(0);
  }

  get leaping(): boolean {
    return !!this.leap;
  }

  /** Where the rider's hands go (the parts `grip1` and `grip-1`), seen from the seat. */
  grips(): Motion['grips'] {
    return this.contacts('grip');
  }

  /** Where the rider's feet go, seen from the seat. */
  pedals(): Motion['pedals'] {
    return this.contacts('pedal');
  }

  private contacts(joint: 'grip' | 'pedal'): Motion['grips'] {
    const [x, y, z] = this.mover.seat ?? [0, 0, 0];
    if (!this.byName.has(`${joint}1`)) return null;
    const at = (name: string) => {
      const p = new Vector3();
      for (let o = this.part(name); o !== this.inner; o = o.parent!) {
        o.updateMatrix();
        p.applyMatrix4(o.matrix);
      }
      return [p.x - x, p.y - y, p.z - z] as const;
    };
    return [at(`${joint}-1`), at(`${joint}1`)];
  }

  /** Puts the traveller in a ride's seat (or takes them out again). Add its group to the ride's `inner`. */
  sit(seat: readonly [number, number, number] | null): void {
    this.seat = seat;
    this.leap = null;
    this.update(0);
  }
}
