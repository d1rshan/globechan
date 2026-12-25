/** What moving sounds like: the traveller's feet, or a ride's voice. */
import type { Motion } from '../../kit/mover';
import type { Scene } from '../sounds';

export interface VoiceSound {
  update(dt: number, now: Scene): void;
  horn?(): void;
  /** Somebody got off: it dies away, and frees itself. */
  stop(): void;
}

/** Sounds a step this far ahead (seconds), so it lands on time however slow the frames are. */
const AHEAD = 0.09;

/**
 * When feet come down: twice a stride, as `phase` passes each half turn (the body is at its
 * lowest there). Told a little early, with the exact time.
 */
export class Footfalls {
  private was: { phase: number; at: number } | null = null;
  /** The half turn that the last look ahead fell in. */
  private upTo = 0;

  /** `count` is odd for one side and even for the other; `rate` is radians a second. */
  next({ phase, air }: Pick<Motion, 'phase' | 'air'>, dt: number, now: number, land: (at: number, count: number, rate: number) => void): void {
    if (dt <= 0) return;
    // The world's clock is the steadier one, but it runs behind when frames are very slow.
    const passed = this.was && (dt < 0.049 ? dt : Math.max(dt, now - this.was.at));
    const rate = passed ? (phase - this.was!.phase) / passed : 0;
    this.was = { phase, at: now };
    const due = Math.floor((phase + rate * AHEAD) / Math.PI);
    const steps = (due - this.upTo) * Math.sign(rate);
    // Slowing down looks less far ahead: those steps have been taken already.
    if (steps < 0 || !rate) return;
    // In the air, or a jump in the phase: just keep count.
    if (steps <= 3 && !(air > 0)) {
      for (let i = 0; i < steps; i++) {
        // Backing up, the line it crosses is the lower edge.
        const line = rate > 0 ? this.upTo + 1 + i : this.upTo - i;
        land(now + Math.max(0, (line * Math.PI - phase) / rate), line, Math.abs(rate));
      }
    }
    this.upTo = due;
  }
}
