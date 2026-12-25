/** The traveller on foot: little pats, pit and pat a note apart, and never two the same. */
import type { Scene } from '../sounds';
import type { Rig } from './rig';
import { Footfalls, type VoiceSound } from './voice';

export class Steps implements VoiceSound {
  private feet = new Footfalls();

  constructor(private rig: Rig) {}

  update(dt: number, { motion }: Scene): void {
    this.feet.next(motion, dt, this.rig.now, (at, n) => pat(this.rig, at, n % 2 ? 1 : -1, 0.5 + 0.5 * Math.abs(motion.pace)));
  }

  stop(): void {}
}

function pat(rig: Rig, at: number, side: number, force: number): void {
  const f = (side > 0 ? 1.12 : 1) * rig.between(0.94, 1.06);
  const vol = force * rig.between(0.8, 1.1);
  const pan = side * 0.12;
  // The sole's round "p", a hollow little note over it, and a breath of grass.
  rig.tone('steps', 230 * f, { at, to: 120 * f, dur: 0.075, vol: 0.05 * vol, attack: 0.005, pan });
  rig.tone('steps', 520 * f, { at, to: 350 * f, dur: 0.05, vol: 0.016 * vol, attack: 0.004, pan });
  rig.puff('steps', { at, band: rig.between(750, 1150), dur: rig.between(0.04, 0.065), vol: 0.05 * vol, attack: 0.006, pan });
}

/** A hop: a round spring. */
export function hop(rig: Rig, strength: number): void {
  const f = rig.between(0.95, 1.06) * (0.92 + 0.16 * strength);
  rig.tone('steps', 250 * f, { to: 590 * f, dur: 0.24, vol: 0.055, attack: 0.015, wobble: [21, 34], lp: 1800 });
  rig.tone('steps', 500 * f, { to: 1180 * f, dur: 0.16, vol: 0.01, attack: 0.02 });
}

/** Back on the ground, both feet at once (nearly). */
export function land(rig: Rig, strength: number): void {
  const force = 0.7 + 0.6 * strength;
  rig.tone('steps', 170, { to: 78, dur: 0.13, vol: 0.055 * force, attack: 0.006 });
  pat(rig, rig.now, -1, force);
  pat(rig, rig.now + 0.024, 1, force * 0.8);
}

/** Into something solid: a soft wooden bonk, lower for a ride. */
export function bump(rig: Rig, strength: number, ride: boolean): void {
  const f = (ride ? 165 : 250) * rig.between(0.94, 1.06);
  const vol = 0.35 + 0.65 * strength;
  rig.tone('bumps', f, { to: f * 0.55, dur: 0.2, vol: 0.085 * vol, type: 'triangle', lp: 900, attack: 0.006 });
  rig.tone('bumps', f * 2.7, { to: f * 2.2, dur: 0.07, vol: 0.02 * vol });
  rig.puff('bumps', { band: 420, dur: 0.09, vol: 0.09 * vol });
}

/** On and off a ride: a small jump up, or down. */
export function mounting(rig: Rig, on: boolean): void {
  const [from, to] = on ? [330, 620] : [560, 300];
  rig.tone('steps', from, { to, dur: 0.17, vol: 0.05, type: 'triangle', lp: 1600, attack: 0.02 });
  rig.puff('steps', { at: rig.now + 0.13, band: 520, dur: 0.1, vol: 0.05 });
}
