/** What is heard in one part of a country: cicadas, a village bell, gulls. Loudest in the middle, gone at the edge. */
import { clamp } from '../../geometry';
import type { Ambience } from '../../types';
import type { Scene } from '../sounds';
import type { Rig } from './rig';

/** 1 in the middle of the nearest region of its kind, 0 at its edge and beyond. */
export function nearness(regions: readonly Ambience[], kind: Ambience['kind'], x: number, z: number): number {
  return regions.reduce((most, r) => (r.kind === kind ? Math.max(most, clamp(1 - Math.hypot(x - r.at[0], z - r.at[1]) / r.radius, 0, 1)) : most), 0);
}

export class Surroundings {
  private cicadas: GainNode | null = null;
  private nextBell: number;
  private nextGull: number;

  constructor(
    private rig: Rig,
    private regions: readonly Ambience[]
  ) {
    this.nextBell = rig.now + 3;
    this.nextGull = rig.now + 2;
    if (regions.some((r) => r.kind === 'cicadas')) this.cicadas = this.shimmer();
  }

  /** A high hiss that pulses fast and swells slowly, silent until its gain is raised. */
  private shimmer(): GainNode {
    const { rig } = this;
    const { ac, now } = rig;
    const band = ac.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 5200;
    band.Q.value = 5;
    const src = rig.noise();
    let last: AudioNode = src.connect(band);
    for (const [rate, depth] of [[13, 0.5], [0.3, 0.3]]) {
      const pulse = ac.createGain();
      pulse.gain.value = 1 - depth;
      const lfo = ac.createOscillator();
      const amount = ac.createGain();
      lfo.frequency.value = rate;
      amount.gain.value = depth;
      lfo.connect(amount).connect(pulse.gain);
      rig.start(lfo, [amount], now);
      last = last.connect(pulse);
    }
    const out = ac.createGain();
    out.gain.value = 0;
    last.connect(out).connect(rig.channel('ambience'));
    rig.start(src, [band, out], now);
    return out;
  }

  update({ x, z, paused }: Scene): void {
    const { rig, regions } = this;
    const { now } = rig;
    if (this.cicadas) rig.glide(this.cicadas.gain, 0.25 * nearness(regions, 'cicadas', x, z), 0.6);
    if (paused) return;

    const bell = nearness(regions, 'bells', x, z);
    if (bell > 0 && now >= this.nextBell) {
      const strokes = 1 + Math.floor(rig.random() * 3);
      this.nextBell = now + rig.between(20, 45);
      const pan = rig.between(-0.6, 0.6);
      // A G, in tune with the music: the hum below, the strike, and fainter rings above that die sooner.
      for (let i = 0; i < strokes; i++)
        for (const [part, vol, dur] of [[0.5, 0.5, 4], [1, 1, 3], [1.5, 0.3, 1.8], [2, 0.25, 1.4], [3, 0.12, 0.7]]) {
          rig.tone('ambience', 392 * part, { at: now + 0.05 + i * 2.2, dur, vol: 0.012 * vol * bell, attack: 0.012, lp: 1600, pan, echo: 0.8 });
        }
    }

    const gull = nearness(regions, 'gulls', x, z);
    if (gull > 0 && now >= this.nextGull) {
      this.nextGull = now + rig.between(5, 14);
      const cries = 1 + Math.floor(rig.random() * 3);
      const f = rig.between(950, 1200);
      const pan = rig.between(-0.8, 0.8);
      // Kee-ow, each a little lower and softer.
      for (let i = 0; i < cries; i++) {
        const at = now + 0.05 + i * 0.48;
        const g = f * (1 - i * 0.04);
        const o = { type: 'triangle' as const, vol: 0.013 * gull * (1 - i * 0.2), lp: 2600, pan, echo: 0.6 };
        rig.tone('ambience', g, { ...o, at, to: g * 1.3, dur: 0.11, attack: 0.04 });
        rig.tone('ambience', g * 1.3, { ...o, at: at + 0.1, to: g * 0.75, dur: 0.32, attack: 0.02, hold: 0.3 });
      }
    }
  }
}
