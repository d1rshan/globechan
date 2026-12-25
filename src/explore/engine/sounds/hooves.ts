/** A big, soft-footed animal: padded feet two by two, a little bell, and opinions. */
import type { Scene } from '../sounds';
import type { Rig } from './rig';
import { Footfalls, type VoiceSound } from './voice';

export class Hooves implements VoiceSound {
  private feet = new Footfalls();
  private nextGroan: number;

  constructor(
    private rig: Rig,
    greet: boolean
  ) {
    if (greet) groan(rig, { at: rig.now + 0.15, dur: 0.75, from: 118, peak: 138, to: 104, vol: 1.25 });
    this.nextGroan = rig.now + rig.between(14, 28);
  }

  update(dt: number, { motion, paused }: Scene): void {
    const { rig } = this;
    this.feet.next(motion, dt, rig.now, (at, n, rate) => {
      const side = n % 2 ? 1 : -1;
      const force = 0.6 + 0.4 * Math.abs(motion.pace);
      pad(rig, at, side, force);
      // The back foot of the same side, just behind the front one.
      pad(rig, at + Math.min(0.11, 0.8 / rate), side, force * 0.6);
      jingle(rig, at + 0.03, side, force);
    });
    if (rig.now > this.nextGroan) {
      this.nextGroan = rig.now + rig.between(20, 45);
      if (!paused) groan(rig, { dur: rig.between(0.5, 0.9), from: rig.between(108, 125), peak: rig.between(125, 150), to: rig.between(92, 108), vol: 0.8 });
    }
  }

  horn(): void {
    this.nextGroan = this.rig.now + this.rig.between(20, 45);
    groan(this.rig, { channel: 'horn', dur: 1.15, from: 122, peak: 176, to: 108, vol: 1.9 });
  }

  stop(): void {
    groan(this.rig, { at: this.rig.now + 0.1, dur: 0.4, from: 112, peak: 118, to: 92, vol: 0.7 });
  }
}

/** A cushion set down on sand. */
function pad(rig: Rig, at: number, side: number, force: number): void {
  const f = (side > 0 ? 1.08 : 1) * rig.between(0.94, 1.06);
  const pan = side * 0.14;
  rig.tone('hooves', 165 * f, { at, to: 82 * f, dur: 0.12, vol: 0.042 * force, attack: 0.01, pan });
  rig.tone('hooves', 340 * f, { at, to: 220 * f, dur: 0.07, vol: 0.022 * force, attack: 0.008, pan });
  rig.puff('hooves', { at, band: rig.between(420, 620), dur: rig.between(0.08, 0.11), vol: 0.05 * force, attack: 0.012, pan });
}

/** A brass bell on its neck, swinging with the walk: a higher and a lower side. */
function jingle(rig: Rig, at: number, side: number, force: number): void {
  const f = (side > 0 ? 1318.5 : 1174.7) * rig.between(0.997, 1.003);
  const vol = 0.0105 * force * rig.between(0.55, 1);
  // A small bell's partials aren't in tune with each other.
  rig.tone('hooves', f, { at, dur: 0.42, vol, attack: 0.004, echo: 0.15 });
  rig.tone('hooves', f * 1.52, { at, dur: 0.24, vol: vol * 0.4, attack: 0.004 });
  rig.tone('hooves', f * 2.41, { at, dur: 0.12, vol: vol * 0.22, attack: 0.004 });
}

interface Groan {
  channel?: 'hooves' | 'horn';
  at?: number;
  dur: number;
  /** Its tune, Hz. */
  from: number;
  peak: number;
  to: number;
  vol: number;
}

/** "Mrrrooh": a buzz in the throat, shaped by a mouth that opens and closes. */
function groan(rig: Rig, { channel = 'hooves', at = rig.now, dur, from, peak, to, vol }: Groan): void {
  const { ac } = rig;
  const end = at + dur;
  const voice = ac.createGain();
  voice.gain.value = 0;
  voice.gain.setValueAtTime(0, at);
  voice.gain.linearRampToValueAtTime(vol, at + dur * 0.22);
  voice.gain.setValueAtTime(vol, at + dur * 0.55);
  voice.gain.linearRampToValueAtTime(0, end);
  const top = ac.createBiquadFilter();
  top.frequency.value = 1500;
  const nodes: AudioNode[] = [voice, top];
  // Closed "m", open "o", closed again.
  const mouth: AudioNode[] = [
    [250, 460, 280, 3, 0.05],
    [620, 860, 640, 5, 0.024],
  ].map(([shut, open, close, q, level]) => {
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(shut, at);
    f.frequency.linearRampToValueAtTime(open, at + dur * 0.4);
    f.frequency.linearRampToValueAtTime(close, end);
    const g = ac.createGain();
    g.gain.value = level;
    f.connect(g).connect(top);
    nodes.push(f, g);
    return f;
  });
  top.connect(voice).connect(rig.channel(channel));
  // The rumble in it.
  const rumble = ac.createOscillator();
  const depth = ac.createGain();
  rumble.frequency.setValueAtTime(rig.between(19, 25), at);
  rumble.frequency.linearRampToValueAtTime(13, end);
  depth.gain.value = 0.35;
  const throat = ac.createGain();
  throat.gain.value = 0.65;
  rumble.connect(depth).connect(throat.gain);
  mouth.forEach((f) => throat.connect(f));
  nodes.push(throat);
  for (const detune of [-9, 8]) {
    const osc = ac.createOscillator();
    osc.type = 'sawtooth';
    osc.detune.value = detune;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.linearRampToValueAtTime(peak, at + dur * 0.35);
    osc.frequency.linearRampToValueAtTime(to, end);
    osc.connect(throat);
    // The first is freed alone; the second, last to end, takes the shared nodes with it.
    rig.start(osc, detune > 0 ? nodes : [], at, end + 0.02);
  }
  rig.start(rumble, [depth], at, end + 0.02);
}
