/**
 * A small putt-putt engine. The putts are a loop of little bursts, no two alike, played faster as
 * it revs; the filters after it are the body they ring in, which stays the same size.
 */
import { clamp } from '../../geometry';
import type { Scene } from '../sounds';
import type { Rig } from './rig';
import type { VoiceSound } from './voice';

const PUTTS = 16;
/** Putts a second: in the loop, standing still, and at the top of a gear. */
const RECORDED = 12;
const IDLE = 8.5;
const TOP = 25;
/** The gears, as shares of the top speed, and the revs each picks up at. */
const GEARS = [
  { to: 0.34, from: IDLE },
  { to: 0.68, from: 14.5 },
  { to: 1, from: 17 },
];
/** Once in a gear, it hangs on to it until this much slower. */
const HANG = 0.07;

export class Engine implements VoiceSound {
  private loop: AudioBufferSourceNode;
  /** Coughs, gear changes and dying away. */
  private throttle: GainNode;
  /** How loud and how bright the load makes it. */
  private power: GainNode;
  private tone: BiquadFilterNode;
  private revs = IDLE;
  private gear = 0;
  private wake: number;
  private skidded = -9;

  constructor(
    private rig: Rig,
    cough: boolean
  ) {
    const { ac, now } = rig;
    this.loop = ac.createBufferSource();
    this.loop.buffer = putts(ac, rig.random);
    this.loop.loop = true;
    this.throttle = ac.createGain();
    this.throttle.gain.value = 0;
    this.power = ac.createGain();
    this.power.gain.value = 0.7;
    this.tone = ac.createBiquadFilter();
    this.tone.frequency.value = 1100;
    this.tone.Q.value = 0.3;
    // The box, the pipe's "pok", and some tin. Little below 200 Hz: phones can't play it, and it booms on what can.
    const nodes: AudioNode[] = [this.throttle, this.power, this.tone];
    for (const [f, q, vol] of [
      [130, 1, 0.03],
      [330, 1.8, 0.14],
      [720, 2, 0.12],
      [1350, 1.6, 0.07],
    ]) {
      const body = ac.createBiquadFilter();
      body.type = 'bandpass';
      body.frequency.value = f;
      body.Q.value = q;
      const g = ac.createGain();
      g.gain.value = vol;
      this.loop.connect(body).connect(g).connect(this.tone);
      nodes.push(body, g);
    }
    this.tone.connect(this.power).connect(this.throttle).connect(rig.channel('engine'));

    const { gain } = this.throttle;
    const rate = this.loop.playbackRate;
    gain.setValueAtTime(0, now);
    if (cough) {
      // Rrr… rrr… and it catches, with a little rev.
      const t = now + 0.12;
      rate.setValueAtTime(0.75, now);
      for (const at of [t, t + 0.3]) {
        gain.setTargetAtTime(0.85, at, 0.015);
        rate.setValueAtTime(1.7, at);
        rate.linearRampToValueAtTime(0.9, at + 0.2);
        gain.setTargetAtTime(0, at + 0.16, 0.025);
      }
      gain.setTargetAtTime(1, t + 0.6, 0.03);
      rate.setValueAtTime(0.8, t + 0.6);
      rate.linearRampToValueAtTime(1.65, t + 0.8);
      rate.linearRampToValueAtTime(IDLE / RECORDED, t + 1.3);
      this.wake = t + 1.3;
    } else {
      rate.value = IDLE / RECORDED;
      gain.setTargetAtTime(1, now, 0.15);
      this.wake = now;
    }
    rig.start(this.loop, nodes, now);
  }

  update(dt: number, { motion, paused, skid }: Scene): void {
    const { rig } = this;
    const { push, turn } = motion;
    const pace = Math.abs(motion.pace);
    const { now } = rig;
    const load = clamp(0.3 + Math.max(0, push) * 0.7 + pace * 0.15, 0, 1);
    // More putts are louder by themselves: take some of that back.
    rig.glide(this.power.gain, (0.6 + 0.4 * load) * Math.sqrt(IDLE / this.revs), 0.08);
    rig.glide(this.tone.frequency, 900 + 1300 * load, 0.08);

    let gear = this.gear;
    while (gear < GEARS.length - 1 && pace > GEARS[gear].to) gear++;
    while (gear > 0 && pace < GEARS[gear - 1].to - HANG) gear--;
    if (gear !== this.gear) {
      // Off the gas for a moment.
      if (gear > this.gear && now > this.wake) {
        const { gain } = this.throttle;
        gain.setTargetAtTime(0.45, now, 0.025);
        gain.setTargetAtTime(1, now + 0.13, 0.05);
      }
      this.gear = gear;
    }
    const { to, from } = GEARS[gear];
    const low = gear ? GEARS[gear - 1].to : 0;
    const want = from + (TOP - (GEARS.length - 1 - gear) * 1.5 - from) * clamp((pace - low) / (to - low), 0, 1);
    this.revs += (want - this.revs) * (1 - Math.exp(-dt / 0.09));
    // Never quite steady.
    const waver = 1 + 0.025 * Math.sin(now * 2.3) + 0.02 * Math.sin(now * 5.9 + 1);
    if (now > this.wake) rig.glide(this.loop.playbackRate, (this.revs * waver) / RECORDED, 0.04);

    // Out of a turn, or standing on the brake.
    const slide = Math.max(push < -0.75 ? pace : 0, skid ?? (Math.abs(turn) > 0.85 ? pace - 0.25 : 0));
    if (slide > 0.45 && !paused && now - this.skidded > 1.1) {
      this.skidded = now;
      const dur = rig.between(0.2, 0.32);
      rig.puff('engine', { band: 950, to: 620, q: 3, dur, vol: 0.12 * slide, attack: 0.04, pan: -turn * 0.2 });
      rig.tone('engine', 760, { to: 560, dur, vol: 0.008 * slide, attack: 0.05, wobble: [31, 40], lp: 1400 });
    }
  }

  /** Beep-beep! */
  horn(): void {
    const { rig } = this;
    for (const [at, dur] of [
      [0, 0.12],
      [0.17, 0.19],
    ]) {
      for (const [f, vol] of [
        [466.16, 0.03],
        [587.33, 0.024],
      ]) {
        // Up into the note, as when a rubber bulb is squeezed.
        rig.tone('horn', f * 0.93, { at: rig.now + at, to: f, dur, vol, type: 'square', lp: 1350, hold: 0.65, attack: 0.014, echo: 0.12 });
      }
    }
  }

  stop(): void {
    const { rig, loop, throttle } = this;
    const { now } = rig;
    // A last few slow putts.
    for (const p of [throttle.gain, loop.playbackRate]) p.cancelScheduledValues(now);
    loop.playbackRate.setTargetAtTime(0.3, now, 0.16);
    throttle.gain.setTargetAtTime(0, now + 0.18, 0.11);
    loop.stop(now + 1);
  }
}

const made = new WeakMap<BaseAudioContext, AudioBuffer>();

function putts(ac: BaseAudioContext, random: () => number): AudioBuffer {
  const had = made.get(ac);
  if (had) return had;
  const { sampleRate: sr } = ac;
  const gap = sr / RECORDED;
  const n = Math.floor(gap * PUTTS);
  const buffer = ac.createBuffer(1, n, sr);
  const d = buffer.getChannelData(0);
  let y = 0;
  for (let p = 0; p < PUTTS; p++) {
    const start = Math.floor(gap * (p + random() * 0.09));
    // Every other putt is weaker: putt-pa, putt-pa.
    const vol = (p % 2 ? 0.68 : 1) * (0.82 + random() * 0.18);
    const pitch = 0.94 + random() * 0.12;
    for (let i = 0; i < gap; i++) {
      const t = i / sr;
      y += (random() * 2 - 1 - y) * 0.25;
      const swell = Math.min(1, t / 0.003) * Math.min(1, (gap - i) / (sr * 0.01));
      // A hollow "pup", its pitch falling as it goes, with a bit of rasp.
      const pup = Math.sin(2 * Math.PI * pitch * (185 * t + 130 * 0.012 * (1 - Math.exp(-t / 0.012))));
      d[(start + i) % n] += vol * swell * (pup * Math.exp(-t / 0.017) + 0.7 * y * Math.exp(-t / 0.02));
    }
  }
  made.set(ac, buffer);
  return buffer;
}
