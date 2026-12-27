/**
 * Anything that moves, the traveller or a ride: a body, some moving parts and its handling.
 * engine/mover.ts animates them all the same way: the simple `motion` of each part first, then
 * the mover's own `pose`, which can do anything on top.
 */
import type { Object3D } from 'three';
import type { Handling } from '../engine/movement';
import type { Builder } from './builder';

export interface MovingPart {
  draw(b: Builder): void;
  /** The joint: the part is drawn around it. */
  at: readonly [number, number, number];
  /** For `pose` to find it by. A rider holds `grip1` (left) and `grip-1`, and stands on `pedal1` and `pedal-1`. */
  name?: string;
  /** The named part it hangs on (one listed before it); `at` is then from that part's joint. */
  on?: string;
  /** `roll`: a wheel, with its radius. `swing`: a leg or arm; `back` ones swing the other way. */
  motion?: { roll: number } | { swing: number; back?: boolean };
}

/** Right and left contact points, seen from the seat. */
export type RiderContacts = readonly [readonly [number, number, number], readonly [number, number, number]];

/** What a mover is doing right now, for its `pose`. */
export interface Motion {
  /** Seconds since the world started, and since the last frame. */
  time: number;
  dt: number;
  /** Units a second (below 0 backing up), and the same as a share of its top speed (0 to 1). */
  speed: number;
  pace: number;
  /** Signed distance rolled in the forward direction since this mover was placed. */
  distance: number;
  /** 0 walking to 1 running (a camel: galloping), eased. */
  run: number;
  /** Radians through the stride: a full turn every `step` units. */
  phase: number;
  /** 0 standing to 1 striding, eased: multiply a stride by it, so stopping doesn't freeze a leg in the air. */
  stride: number;
  /** Units that a whole stride covers now: shorter when slow, longer when running. */
  step: number;
  /** Turning, -1 to 1 (1 is to its left), eased. */
  turn: number;
  /** Gathering speed (1) or braking (-1), eased. */
  push: number;
  /** Height above the ground in a hop (0 on it), and how fast it is going up (below 0: coming down). */
  air: number;
  rise: number;
  /** 1 at the moment of landing, fading to 0 in about a third of a second: squash with it. */
  land: number;
  /** 1 at a honk or a call, fading to 0 in about half a second. */
  call: number;
  /**
   * Springs that lag behind what it does, for what bounces and dangles. `jolt`: up (above 0) and down on its
   * springs, in units. `dangle` and `sway`: how far something hanging swings, radians for rotation.x and .z.
   */
  jolt: number;
  dangle: number;
  sway: number;
  /** Seconds it has stood still. */
  idle: number;
  /** A ride with somebody on it, or a traveller on a ride. */
  riding: boolean;
  /** Riding with a leg down each side. */
  astride: boolean;
  /** Where the rider's hands and soles go, if the ride has corresponding contact points. */
  grips: RiderContacts | null;
  pedals: RiderContacts | null;
}

/** What a ride sounds like: a putt-putt engine, or an animal's feet, bell and grumbles (engine/sounds/). */
export type Voice = 'engine' | 'hooves';

export interface Mover {
  /** "Ride the <name>". */
  name: string;
  handling: Handling;
  draw(b: Builder): void;
  parts: MovingPart[];
  /** How far it goes in one full stride (at its usual speed: see `Motion.step`), and how much it bobs. */
  stride: number;
  bob: number;
  /** Where the traveller sits, for rides: a little into the cushion. */
  seat?: readonly [number, number, number];
  /** Sat on as a horse is: a leg down each side. */
  astride?: boolean;
  /** How it sounds. A ride without one is silent. */
  voice?: Voice;
  /** Where its exhaust is, for the little puffs it makes. */
  exhaust?: readonly [number, number, number];
  /** How far back the camera stays. */
  view: number;
  /**
   * Its own animation, every frame. Everything is back at rest (with `motion` and `bob` added)
   * before each call, so set or add to position, rotation and scale. `part('body')` is all of it.
   */
  pose?(m: Motion, part: (name: string) => Object3D): void;
}
