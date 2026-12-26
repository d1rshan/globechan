import { describe, expect, it } from 'vitest';
import { loadCountry } from '../src/explore/countries';
import { LEVELS, WorldSounds, type Scene } from '../src/explore/engine/sounds';
import { nearness, Surroundings } from '../src/explore/engine/sounds/ambience';
import { DEFAULT_MOOD, Music, semitones, writePhrase } from '../src/explore/engine/sounds/music';
import type { Rig } from '../src/explore/engine/sounds/rig';
import { Footfalls } from '../src/explore/engine/sounds/voice';
import { RIDES, TRAVELLER } from '../src/explore/kit/movers';
import type { Mood } from '../src/explore/types';

/** The same "random" numbers every time. */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** When feet are heard, walking at a steady `rate` (radians a second). */
function walk(fps: number, rate: number, seconds: number, air = 0): number[] {
  const feet = new Footfalls();
  const heard: number[] = [];
  for (let i = 0; i <= seconds * fps; i++) feet.next({ phase: (i / fps) * rate, air }, 1 / fps, i / fps, (at) => heard.push(at));
  return heard;
}

describe('footfalls', () => {
  it.each([24, 30, 60, 144])('land exactly in time with the stride at %i frames a second', (fps) => {
    const heard = walk(fps, 12, 5).filter((t) => t < 4.9);
    expect(heard).toHaveLength(Math.floor((4.9 * 12) / Math.PI));
    heard.forEach((t, i) => expect(t).toBeCloseTo(((i + 1) * Math.PI) / 12, 5));
  });

  it('come as often backing up', () => expect(Math.abs(walk(60, -12, 5).length - walk(60, 12, 5).length)).toBeLessThanOrEqual(1));

  it('are silent in the air and standing still', () => {
    expect(walk(60, 12, 5, 1)).toEqual([]);
    expect(walk(60, 0, 5)).toEqual([]);
  });

  it('never repeat a step when slowing down', () => {
    const feet = new Footfalls();
    const counts: number[] = [];
    let phase = 0;
    for (let i = 0; i < 300; i++) {
      phase += (Math.max(0, 15 - i * 0.1) + (i % 3)) / 60;
      feet.next({ phase, air: 0 }, 1 / 60, i / 60, (_, n) => counts.push(n));
    }
    expect(counts.length).toBeGreaterThan(5);
    expect(new Set(counts).size).toBe(counts.length);
  });
});

describe('the tune', () => {
  const scales = [DEFAULT_MOOD.scale, [0, 2, 4, 7, 11], [0, 3, 5, 8, 10], [0, 1, 5, 7, 8]];

  it.each(scales.map((s) => [s.join(' '), s] as const))('stays in the scale, moves gently and comes home (%s)', (_, scale) => {
    const random = dice(7);
    for (let i = 0; i < 300; i++) {
      const [call, answer] = writePhrase(scale, random);
      expect(answer.map((n) => n.beat)).toEqual(call.map((n) => n.beat));
      expect(semitones(answer[answer.length - 1].step, scale) % 12).toBe(0);
      for (const phrase of [call, answer]) {
        phrase.forEach((n, k) => {
          expect(n.step).toBeGreaterThanOrEqual(0);
          expect(n.step).toBeLessThanOrEqual(scale.length * 2);
          // Half steps would ring on over each other.
          if (k) expect(Math.abs(semitones(n.step, scale) - semitones(phrase[k - 1].step, scale))).not.toBe(1);
        });
      }
    }
  });

  it('goes past the ends of a scale by octaves', () => {
    expect(semitones(5, [0, 2, 4, 7, 9])).toBe(12);
    expect(semitones(-1, [0, 2, 4, 7, 9])).toBe(-3);
  });
});

/** Every note played in `seconds`, on a rig that only writes them down. */
function play(mood: Mood | undefined, seconds: number) {
  const random = dice(11);
  const notes: { at: number; freq: number; type?: string }[] = [];
  const rig = {
    now: 0,
    random,
    between: (a: number, b: number) => a + random() * (b - a),
    tone: (_: string, freq: number, o: { at: number; type?: string }) => notes.push({ freq, at: o.at, type: o.type }),
    puff: () => {},
  };
  const music = new Music(rig as unknown as Rig, mood);
  for (; rig.now < seconds; rig.now += 0.05) music.update();
  return notes;
}

describe('the waltz', () => {
  it("is on a grid of three, in France's scale, with rests", async () => {
    const mood = (await loadCountry('france')).world.music!;
    expect(mood.bar).toBe(3);
    const notes = play(mood, 200).filter((n) => n.type === 'triangle');
    const beat = 60 / mood.tempo;
    let start = notes[0].at;
    let last = start;
    let verses = 1;
    for (const n of notes) {
      // A long rest, and a new verse on its own grid.
      if (n.at - last > 2.5) [start, verses] = [n.at, verses + 1];
      last = n.at;
      const at = (n.at - start) / beat;
      expect(Math.abs(at * 2 - Math.round(at * 2)) * beat).toBeLessThan(0.05);
      expect(at).toBeLessThan(12);
      const semi = 12 * Math.log2(n.freq / 440) + 69 - mood.root;
      expect(semi).toBeCloseTo(Math.round(semi), 5);
      expect(mood.scale).toContain(((Math.round(semi) % 12) + 12) % 12);
    }
    expect(verses).toBeGreaterThan(5);
  });

  it('leaves a country without one on its bells', () => {
    const notes = play(undefined, 60);
    expect(notes.length).toBeGreaterThan(10);
    expect(notes.every((n) => n.type === undefined)).toBe(true);
  });
});

describe('ambience', () => {
  const regions = [{ kind: 'bells' as const, at: [10, 10] as [number, number], radius: 20 }];

  it('fades to nothing at the edge of its region', () => {
    expect(nearness(regions, 'bells', 10, 10)).toBe(1);
    expect(nearness(regions, 'bells', 20, 10)).toBeCloseTo(0.5);
    expect(nearness(regions, 'bells', 30, 10)).toBe(0);
    expect(nearness(regions, 'gulls', 10, 10)).toBe(0);
  });

  it('rings only inside it', () => {
    let tones = 0;
    const rig = { now: 100, random: () => 0.5, between: (a: number) => a, tone: () => tones++ };
    const around = new Surroundings(rig as unknown as Rig, regions);
    rig.now = 200;
    around.update({ x: 40, z: 10, paused: false } as Scene);
    expect(tones).toBe(0);
    around.update({ x: 10, z: 10, paused: false } as Scene);
    expect(tones).toBeGreaterThan(0);
  });
});

describe('what a world and a ride may ask for', () => {
  it('every ride in the kit has a voice', () => {
    for (const [name, ride] of Object.entries(RIDES)) expect(ride.voice, name).toBeDefined();
    expect(TRAVELLER.voice).toBeUndefined();
  });

  it("India's scale rises within an octave from its root", async () => {
    const { music } = (await loadCountry('india')).world;
    expect(music?.scale[0]).toBe(0);
    music!.scale.forEach((s, i) => expect(s).toBeGreaterThan(i ? music!.scale[i - 1] : -1));
    expect(Math.max(...music!.scale)).toBeLessThan(12);
  });
});

describe('silence', () => {
  it('asks for nowhere to play until the game has begun, and copes with there being nowhere', () => {
    let asked = 0;
    const sounds = new WorldSounds(undefined, undefined, () => (asked++, null));
    const motion = { phase: 0, air: 0, speed: 0, pace: 0, push: 0, turn: 0 } as Scene['motion'];
    const scene: Scene = { mover: TRAVELLER, motion, x: 0, z: 0, coast: 50, paused: true };
    sounds.update(0.016, scene);
    expect(asked).toBe(0);
    sounds.update(0.016, { ...scene, paused: false });
    sounds.event('hop', TRAVELLER);
    expect(asked).toBeGreaterThan(0);
    expect(sounds.sounding).toBe(0);
    sounds.dispose();
  });

  it('has a sensible volume for everything', () => {
    for (const v of Object.values(LEVELS)) expect(v).toBeGreaterThanOrEqual(0);
  });
});
