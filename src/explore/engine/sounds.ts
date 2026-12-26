/**
 * What a world sounds like. The world says what is happening, every frame and at each event;
 * everything about how it sounds is in here and in sounds/.
 */
import { soundOutput, sleepSound, wakeSound } from '../../lib/sound';
import type { Motion, Mover, Voice } from '../kit/mover';
import type { Ambience, Mood } from '../types';
import { Surroundings } from './sounds/ambience';
import { Engine } from './sounds/engine';
import { Hooves } from './sounds/hooves';
import { Music } from './sounds/music';
import { Place } from './sounds/place';
import { Rig, type Channel, type Host } from './sounds/rig';
import { bump, hop, land, mounting, Steps } from './sounds/steps';
import type { VoiceSound } from './sounds/voice';

/** The mix, to tune by ear: 1 is as made, 0.5 half, 0 off, 2 double. */
export const LEVELS: Record<Channel, number> = {
  /** Feet, hops, landings, getting on and off. */
  steps: 1,
  /** The putt-putt, and its skids. */
  engine: 1,
  /** An animal's feet, bell and grumbles. */
  hooves: 1,
  /** Beep-beep, or the animal's answer to it. */
  horn: 1,
  /** Running into things. */
  bumps: 1,
  wind: 1,
  sea: 1,
  birds: 1,
  /** A country's cicadas, bells and gulls. */
  ambience: 1,
  music: 1,
};

/** What is left of each while a card or the list is open. */
const BEHIND_A_CARD: Partial<Record<Channel, number>> = { music: 0.35, engine: 0.4, wind: 0.6, sea: 0.6, ambience: 0.6 };

/** What can be heard, this frame. */
export interface Scene {
  /** What is being steered: the traveller or a ride. */
  mover: Mover;
  motion: Readonly<Motion>;
  x: number;
  z: number;
  /** Units to the coast. */
  coast: number;
  /** The game is waiting behind a card or the list. */
  paused: boolean;
  /** Which way the camera looks (radians, as a mover's yaw), so that the sea is heard on its side. */
  yaw?: number;
  /** The nearest point of the coast. */
  shore?: readonly [x: number, z: number];
  /** Sliding, 0 to 1. Without it, guessed from braking and turning. */
  skid?: number;
}

export type SoundEvent = 'mount' | 'dismount' | 'bump' | 'hop' | 'land' | 'horn';

/** `fresh`: somebody just got on, rather than the sound being turned back on mid-ride. */
const VOICES: Record<Voice, (rig: Rig, fresh: boolean) => VoiceSound> = {
  engine: (rig, fresh) => new Engine(rig, fresh),
  hooves: (rig, fresh) => new Hooves(rig, fresh),
};

/** All that sounds; made again after a mute or a hidden tab, so that silence costs nothing. */
interface Playing {
  rig: Rig;
  place: Place;
  music: Music;
  surroundings: Surroundings | null;
  voice: { mover: Mover; sound: VoiceSound } | null;
}

export class WorldSounds {
  private on: Playing | null = null;
  /** The game has begun: before that, nothing sounds. */
  private begun = false;
  private mounted: Mover | null = null;
  private bumped = 0;
  private off = new AbortController();

  constructor(
    private mood?: Mood,
    private ambience?: readonly Ambience[],
    private host: () => Host | null = soundOutput,
    private random: () => number = Math.random
  ) {
    if (typeof document === 'undefined') return;
    const { signal } = this.off;
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) {
          this.hush();
          sleepSound();
        } else wakeSound();
      },
      { signal }
    );
    window.addEventListener('globechan-sound', () => this.output(), { signal });
  }

  /** What plays now: null while muted, hidden or not begun. */
  private output(): Playing | null {
    const host = this.begun ? this.host() : null;
    if (!host) this.hush();
    else if (!this.on) {
      const rig = new Rig(host, LEVELS, this.random);
      this.on = { rig, place: new Place(rig), music: new Music(rig, this.mood), surroundings: this.ambience ? new Surroundings(rig, this.ambience) : null, voice: null };
    }
    return this.on;
  }

  update(dt: number, now: Scene): void {
    if (!now.paused) this.begun = true;
    const { mounted } = this;
    this.mounted = null;
    const on = this.output();
    if (!on) return;
    const { rig } = on;
    if (on.voice?.mover !== now.mover) {
      on.voice?.sound.stop();
      const { voice, seat } = now.mover;
      const sound = voice ? VOICES[voice](rig, mounted === now.mover) : seat ? null : new Steps(rig);
      on.voice = sound && { mover: now.mover, sound };
    }
    for (const [c, share] of Object.entries(BEHIND_A_CARD) as [Channel, number][]) rig.duck(c, now.paused ? share : 1);
    on.voice?.sound.update(dt, now);
    on.place.update(now);
    on.surroundings?.update(now);
    on.music.update();
  }

  /** `strength`, 0 to 1: how hard a bump, hop or landing is. */
  event(what: SoundEvent, mover: Mover, strength = 0.5): void {
    if (what === 'mount') this.mounted = mover;
    const on = this.output();
    if (!on) return;
    const { rig } = on;
    if (what === 'mount' || what === 'dismount') mounting(rig, what === 'mount');
    else if (what === 'hop') hop(rig, strength);
    else if (what === 'land') land(rig, strength);
    else if (what === 'horn') on.voice?.sound.horn?.();
    // Leaning on a wall is one bump, not sixty a second.
    else if (rig.now - this.bumped > 0.3 || rig.now < this.bumped) {
      this.bumped = rig.now;
      bump(rig, strength, !!mover.seat);
    }
  }

  /** How many sources are sounding: to check that none are left behind. */
  get sounding(): number {
    return this.on?.rig.sounding ?? 0;
  }

  private hush(): void {
    this.on?.rig.dispose();
    this.on = null;
  }

  dispose(): void {
    this.off.abort();
    this.host = () => null;
    this.hush();
  }
}
