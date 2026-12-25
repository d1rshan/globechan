/** Where you are: wind, the sea when it's near, and birds here and there. */
import { clamp } from '../../geometry';
import type { Scene } from '../sounds';
import type { Rig } from './rig';

/** The sea is heard from this far (units). */
const SEA_REACH = 26;

type Call = (rig: Rig, at: number, o: { vol: number; pan: number; echo: number }) => void;

/** Made-up birds: a few round whistles, each its own tune and size. */
const BIRDS: Call[] = [
  // Tu-wee, tu-wee.
  (rig, at, o) => {
    const f = rig.between(1750, 2050);
    const n = 1 + Math.floor(rig.random() * 3);
    for (let i = 0; i < n; i++) {
      rig.tone('birds', f, { ...o, at: at + i * 0.42, to: f * 0.92, dur: 0.1, attack: 0.02, hold: 0.4 });
      rig.tone('birds', f * 1.12, { ...o, at: at + i * 0.42 + 0.11, to: f * 1.5, dur: 0.19, attack: 0.03, hold: 0.4 });
    }
  },
  // A run of soft chips, falling.
  (rig, at, o) => {
    const f = rig.between(2500, 2950);
    const n = 4 + Math.floor(rig.random() * 4);
    for (let i = 0; i < n; i++) {
      const g = f * (1 - i * 0.035);
      rig.tone('birds', g * 1.12, { ...o, vol: o.vol * (0.55 + 0.45 * Math.sin(((i + 1) / (n + 1)) * Math.PI)), at: at + i * rig.between(0.1, 0.115), to: g * 0.85, dur: 0.075, attack: 0.012 });
    }
  },
  // A slow two-note call from far off: coo-oo.
  (rig, at, o) => {
    const f = rig.between(600, 720);
    rig.tone('birds', f * 0.96, { ...o, vol: o.vol * 1.2, at, to: f, dur: 0.3, attack: 0.07, hold: 0.5 });
    rig.tone('birds', f * 1.19, { ...o, vol: o.vol * 1.3, at: at + 0.36, to: f * 1.12, dur: 0.55, attack: 0.09, hold: 0.4 });
  },
];

export class Place {
  private wind: { gain: GainNode; band: BiquadFilterNode };
  private sea: { swell: GainNode; near: GainNode; low: BiquadFilterNode; side: StereoPannerNode };
  private gust = 0.6;
  private nextGust = 0;
  private nextWave = 0;
  private nextBird: number;

  constructor(private rig: Rig) {
    const { ac, now } = rig;
    const wind = { gain: ac.createGain(), band: ac.createBiquadFilter() };
    wind.band.type = 'bandpass';
    wind.band.frequency.value = 380;
    wind.band.Q.value = 0.55;
    wind.gain.gain.value = 0;
    const air = rig.noise();
    air.connect(wind.band).connect(wind.gain).connect(rig.channel('wind'));
    rig.start(air, [wind.band, wind.gain], now);
    this.wind = wind;

    const sea = { swell: ac.createGain(), near: ac.createGain(), low: ac.createBiquadFilter(), side: ac.createStereoPanner() };
    sea.low.frequency.value = 350;
    sea.low.Q.value = 0.2;
    sea.swell.gain.value = 0.25;
    sea.near.gain.value = 0;
    const water = rig.noise(0.83);
    // The wash, not the roar under it.
    const thin = ac.createBiquadFilter();
    thin.type = 'highpass';
    thin.frequency.value = 260;
    thin.Q.value = 0.3;
    water.connect(thin).connect(sea.low).connect(sea.swell).connect(sea.near).connect(sea.side).connect(rig.channel('sea'));
    rig.start(water, [thin, sea.low, sea.swell, sea.near, sea.side], now);
    this.sea = sea;
    this.nextBird = now + rig.between(1.5, 4);
  }

  update({ coast, motion, paused, x, z, shore, yaw }: Scene): void {
    const { rig, wind, sea } = this;
    const { now } = rig;
    if (now > this.nextGust) {
      this.nextGust = now + rig.between(3, 8);
      this.gust = rig.between(0.35, 1);
      rig.glide(wind.band.frequency, 260 + 260 * this.gust, 2.5);
    }
    // A bit of it is your own: riding fast, it rushes by.
    rig.glide(wind.gain.gain, 0.018 * this.gust + 0.0014 * Math.max(0, Math.abs(motion.speed) - 6), 1);

    const near = clamp(1 - coast / SEA_REACH, 0, 1);
    rig.glide(sea.near.gain, 0.055 * near * near, 0.4);
    if (shore && yaw !== undefined) {
      const [dx, dz] = [shore[0] - x, shore[1] - z];
      const right = (dz * Math.sin(yaw) - dx * Math.cos(yaw)) / Math.max(4, Math.hypot(dx, dz));
      rig.glide(sea.side.pan, Math.round(right * 14) / 20, 0.3);
    }
    if (now > this.nextWave) {
      // It rolls in, breaks softly and draws back.
      const [rise, fall] = [rig.between(1.3, 2), rig.between(2.4, 3.6)];
      const size = rig.between(0.7, 1);
      sea.swell.gain.setTargetAtTime(size, now, rise / 2.2);
      sea.low.frequency.setTargetAtTime(900 + 900 * size, now, rise / 2);
      sea.swell.gain.setTargetAtTime(0.22, now + rise, fall / 3);
      sea.low.frequency.setTargetAtTime(420, now + rise, fall / 4);
      this.nextWave = now + rise + fall + rig.between(-0.3, 1.2);
    }

    if (now > this.nextBird) {
      this.nextBird = now + rig.between(4, 13);
      if (paused) return;
      const far = rig.random();
      const o = { vol: 0.02 * (1 - 0.65 * far), pan: rig.between(-0.8, 0.8), echo: 0.2 + 0.6 * far };
      const bird = BIRDS[Math.floor(rig.random() * BIRDS.length)];
      bird(rig, now + 0.02, o);
      // Now and then another answers from the other side.
      if (rig.random() < 0.35) bird(rig, now + rig.between(1.2, 2), { vol: o.vol * 0.5, pan: -o.pan, echo: 0.8 });
    }
  }
}
