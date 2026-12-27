/**
 * A tune that makes itself up, played on a small thumb piano: a short phrase, its answer, and a
 * long rest. Mostly rests, so that it never wears thin. A country may ask for a waltz
 * (`bar: 3`) or an accordion instead.
 */
import type { Mood } from '../../types';
import type { Rig } from './rig';

/** A bright scale with no half steps, slow, around middle C (the key of the site's own chimes). */
export const DEFAULT_MOOD: Mood = { scale: [0, 2, 4, 7, 9], root: 60, tempo: 66 };

export interface TuneNote {
  /** Beats from the start of the phrase. */
  beat: number;
  /** Steps up the scale from the root; can go past its end, or below 0. */
  step: number;
  /** 0 to 1. */
  vol: number;
}

const RHYTHMS = [
  [0, 1, 1.5, 2.5],
  [0, 0.5, 1, 2.5],
  [0, 1.5, 2, 3],
  [0, 1, 2.5],
  [0, 0.5, 1.5, 2, 3],
  [0, 2, 2.5, 3],
];

/** Two bars of three each. */
const WALTZ = [
  [0, 2, 3],
  [0, 1, 2, 3],
  [0, 2, 3, 4, 5],
  [0, 1.5, 2, 3],
  [0, 3, 4, 5],
  [0, 2, 2.5, 3],
];

/** Semitones above the root. */
export function semitones(step: number, scale: readonly number[]): number {
  const octave = Math.floor(step / scale.length);
  return octave * 12 + scale[step - octave * scale.length];
}

/** A phrase that wanders by small steps, and the answer: the same rhythm and start, ending at home. */
export function writePhrase(scale: readonly number[], random: () => number, rhythms = RHYTHMS): [call: TuneNote[], answer: TuneNote[]] {
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(random() * xs.length)];
  // Half steps ring on over each other: leave them out.
  const clash = (a: number, b: number) => Math.abs(semitones(a, scale) - semitones(b, scale)) === 1;
  const rhythm = pick(rhythms);
  const top = scale.length * 2;
  const call: TuneNote[] = [];
  let step = scale.length + pick([-2, 0, 0, 1, 2]);
  for (const beat of rhythm) {
    call.push({ beat, step, vol: beat % 1 ? 0.7 : 0.9 });
    const was = step;
    do step = was + pick([-2, -1, -1, 1, 1, 2]);
    while (step < 2 || step > top || clash(step, was));
  }
  const home = scale.length * Math.max(1, Math.round(call[call.length - 1].step / scale.length));
  const answer = call.map((n) => ({ ...n, vol: n.vol * 0.85 }));
  const [from, before, last] = answer.slice(-3);
  Object.assign(last, { step: home, vol: 0.8 });
  // The way home may not be by a half step either.
  before.step = [before.step, home - 1, home + 1, home - 2, home + 2].find((s) => s <= top && !clash(s, home) && !clash(s, from.step)) ?? home;
  return [call, answer];
}

/** The major and minor chords the scale holds, the home one first: semitones above the root, within an octave. */
function triads(scale: readonly number[]): number[][] {
  const has = (s: number) => scale.includes(s % 12);
  const found = scale.flatMap((r) => {
    const third = [4, 3].find((t) => has(r + t));
    return third && has(r + 7) ? [[r, (r + third) % 12, (r + 7) % 12]] : [];
  });
  return found.length ? found : [[0]];
}

/**
 * The chord to go under a bar of tune: its root, and those of its notes that are no half step
 * from any note of the tune. The fewer left out and the more shared with the tune, the better.
 */
function under(scale: readonly number[], tune: readonly number[]): { root: number; notes: number[] } {
  const apart = (m: number, c: number) => (((m - c) % 12) + 12) % 12;
  const fits = triads(scale).map((chord) => {
    const notes = chord.filter((c) => !tune.some((m) => [1, 11].includes(apart(m, c))));
    const shared = notes.filter((c) => tune.some((m) => apart(m, c) === 0)).length;
    return { root: notes[0] ?? chord[0], notes, score: notes.length * 10 + shared };
  });
  return fits.reduce((best, f) => (f.score > best.score ? f : best));
}

interface Queued {
  at: number;
  freq: number;
  vol: number;
  low?: boolean;
  /** For reeds, which are held rather than left to ring. */
  dur?: number;
  chord?: boolean;
}

export class Music {
  private queue: Queued[] = [];
  private next: number;
  private verses = 0;

  constructor(
    private rig: Rig,
    private mood: Mood = DEFAULT_MOOD
  ) {
    this.next = rig.now + 2.5;
  }

  update(): void {
    const { rig, queue } = this;
    const { now } = rig;
    if (!queue.length && now > this.next - 0.5) this.compose(Math.max(now + 0.1, this.next));
    // A long gap between frames: carry on from here, rather than all at once.
    if (queue.length && queue[0].at < now - 0.1) {
      const late = now - queue[0].at;
      for (const n of queue) n.at += late;
      this.next += late;
    }
    while (queue.length && queue[0].at < now + 0.25) {
      const n = queue.shift()!;
      if (this.mood.voice === 'accordion') reed(rig, n);
      else pluck(rig, n.at, n.freq, n.vol, n.low);
    }
  }

  private compose(start: number): void {
    const { rig, mood } = this;
    const beat = 60 / mood.tempo;
    const freq = (step: number) => 440 * Math.pow(2, (mood.root - 69 + semitones(step, mood.scale)) / 12);
    if (mood.bar === 3) return this.waltz(start, beat, freq);
    const [call, answer] = writePhrase(mood.scale, rig.random);
    let at = start;
    for (const [i, phrase] of [call, answer].entries()) {
      for (const n of phrase) this.queue.push({ at: at + n.beat * beat + rig.between(0, 0.018), freq: freq(n.step), vol: n.vol * rig.between(0.85, 1) });
      // A low note under it, home under the answer.
      this.queue.push({ at, freq: freq(i ? 0 : Math.floor(rig.random() * 3)) / (mood.root > 57 ? 2 : 1), vol: 0.4, low: true });
      if (i && rig.random() < 0.5) {
        const last = phrase[phrase.length - 1];
        this.queue.push({ at: at + (last.beat + 0.5) * beat, freq: freq(last.step) * 2, vol: 0.3 });
      }
      at += beat * (i ? 4 : 5);
    }
    this.queue.sort((a, b) => a.at - b.at);
    this.verses++;
    this.next = at + (this.verses % 3 ? rig.between(3, 8) : rig.between(16, 32));
  }

  /** Two bars and their answer: a low note on one, two light chords on two and three. */
  private waltz(start: number, beat: number, freq: (step: number) => number): void {
    const { rig, mood, queue } = this;
    const pitch = (semi: number) => 440 * Math.pow(2, (mood.root - 69 + semi) / 12);
    for (const [i, phrase] of writePhrase(mood.scale, rig.random, WALTZ).entries()) {
      const at = start + i * 6 * beat;
      // Each note is held until the next.
      const ends = phrase.map((_, k) => phrase[k + 1]?.beat ?? 6);
      phrase.forEach((n, k) =>
        queue.push({ at: at + n.beat * beat + rig.between(0, 0.018), freq: freq(n.step), vol: n.vol * rig.between(0.85, 1), dur: (ends[k] - n.beat) * beat + 0.15 })
      );
      for (const one of [0, 3]) {
        const tune = phrase.filter((n, k) => n.beat < one + 3 && ends[k] > one).map((n) => semitones(n.step, mood.scale));
        const { root, notes } = under(mood.scale, tune);
        queue.push({ at: at + one * beat, freq: pitch(root - 12), vol: 0.4, low: true, dur: beat * 1.6 });
        for (const two of [1, 2]) for (const n of notes) queue.push({ at: at + (one + two) * beat, freq: pitch(n), vol: 0.25, chord: true, dur: beat * 0.6 });
      }
    }
    queue.sort((a, b) => a.at - b.at);
    this.verses++;
    this.next = start + 12 * beat + (this.verses % 3 ? rig.between(3, 8) : rig.between(16, 32));
  }
}

/** A squeeze-box heard from a street away. The tune has three reeds, a shade apart, so that they tremble. */
function reed(rig: Rig, { at, freq, vol, low, chord, dur = 1.2 }: Queued): void {
  const o = { at, dur, type: 'triangle' as const, vol: 0.018 * vol, attack: Math.min(low || chord ? 0.04 : 0.09, dur / 3), hold: 0.6, echo: 0.5 };
  rig.tone('music', freq, { ...o, lp: low ? 700 : chord ? 1400 : 2000 });
  if (low || chord) return;
  for (const detune of [1.007, 0.994]) rig.tone('music', freq * detune, { ...o, type: 'sawtooth', vol: o.vol * 0.25, lp: 1800 });
}

/** One tine: a round note, a slightly sharp twin that makes it shimmer, and the thumb's tick. */
function pluck(rig: Rig, at: number, f: number, vol: number, low = false): void {
  const v = 0.03 * vol;
  const dur = low ? 2.2 : 1.7 * Math.pow(520 / f, 0.3);
  const pan = low ? 0 : Math.max(-0.35, Math.min(0.35, Math.log2(f / 520) * 0.3));
  rig.tone('music', f, { at, dur, vol: v, attack: low ? 0.02 : 0.007, pan, echo: 0.45 });
  rig.tone('music', f * 1.003, { at, dur: dur * 0.7, vol: v * 0.3, attack: 0.012, pan });
  rig.tone('music', f * (low ? 2 : 3.93), { at, dur: low ? 0.5 : 0.09, vol: v * (low ? 0.25 : 0.14), attack: 0.004, pan });
  if (!low) rig.puff('music', { at, band: 900, dur: 0.03, vol: v * 0.35, attack: 0.003, pan });
}
