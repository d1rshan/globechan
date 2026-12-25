import { describe, expect, it } from 'vitest';
import { loadCountry } from '../src/explore/countries';
import { LEVELS, WorldSounds, type Scene } from '../src/explore/engine/sounds';
import { DEFAULT_MOOD, semitones, writePhrase } from '../src/explore/engine/sounds/music';
import { Footfalls } from '../src/explore/engine/sounds/voice';
import { RIDES, TRAVELLER } from '../src/explore/kit/movers';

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
    const sounds = new WorldSounds(undefined, () => (asked++, null));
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
