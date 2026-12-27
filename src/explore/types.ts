/**
 * What a country's little world is made of. A world is plain data (countries/<name>/world.ts):
 * it names models, and the kit or the country's own files draw them. No three.js here, so
 * the pages can read worlds at build time.
 *
 * Units: about a metre and a half; the traveller is ~1.7 tall. x runs east, z runs south.
 * Facings are compass degrees (0 north, 90 east).
 */
export type Vec2 = readonly [x: number, z: number];

export type ExhibitKind = 'place' | 'food' | 'person' | 'nature' | 'culture';

export interface Placement {
  /** A model's name, from kit/props/ or the country's models/. */
  model: string;
  at: Vec2;
  facing?: number;
  scale?: number;
}

/** A real picture of an exhibit, shown straight from Wikimedia: we never host one. */
export interface Photo {
  /** The scaled image, from Wikimedia's API. */
  src: string;
  /** That image's size in pixels, so the card can keep its place while it loads. */
  width: number;
  height: number;
  /** What it shows, for those who can't see it. */
  alt: string;
  author: string;
  /** Public domain, CC0, CC BY or CC BY-SA. */
  licence: { name: string; url: string };
  /** The file's own page on Wikimedia Commons. */
  source: string;
}

/** Something to find: a model with a story card. */
export interface Exhibit extends Placement {
  /** Saved in players' browsers once found: never rename one. */
  id: string;
  kind: ExhibitKind;
  title: string;
  /** Where in the country it is. */
  place: string;
  /** The story: two or three short sentences. */
  text: string;
  /** Where the facts come from. */
  source: { name: string; url: string };
  photo?: Photo;
  /** How far from the model's edge it can be opened (default 5). */
  reach?: number;
}

/** Many copies of small models strewn over an area, clear of roads, rivers and everything solid. */
export interface Scatter {
  models: string[];
  at: Vec2;
  radius: number;
  count: number;
  scale?: readonly [min: number, max: number];
}

/** What the world's quiet tune is made from. */
export interface Mood {
  /** Semitones above the root, rising, within an octave: `[0, 2, 4, 7, 9]`. */
  scale: readonly number[];
  /** The home note, as a MIDI number: 60 is middle C. */
  root: number;
  /** Beats a minute. */
  tempo: number;
}

export interface Air {
  /** Horizon, glow just above it, middle sky, and zenith. */
  sky: readonly [horizon: string, glow: string, middle: string, zenith: string];
  /** Distances in world units. Keep the near end beyond landmark approaches. */
  fog: readonly [near: number, far: number];
  /** Cloud bank height and horizontal scale, relative to the shared clouds. */
  clouds: readonly [height: number, spread: number];
  /** Share of direct sunlight, from overcast to clear. */
  sun: number;
}

export interface Atmosphere {
  base: Air;
  regions: readonly { at: Vec2; radius: number; air: Air }[];
}

export interface CountryWorld {
  /** The country's id in countries.json. */
  id: string;
  /** The page: /explore/<slug>/. */
  slug: string;
  tagline: string;
  /** The island's coast, in order. Smoothed. A loose drawing of the country, not its legal borders. */
  outline: Vec2[];
  ground: {
    /** The land's colour, and the soft patches of other land painted over it. */
    base: string;
    patches: { at: Vec2; radius: number; color: string }[];
    /** Lines through these points, smoothed. */
    rivers: { points: Vec2[]; width: number }[];
    roads: { points: Vec2[]; width?: number }[];
  };
  spawn: { at: Vec2; facing: number };
  exhibits: Exhibit[];
  /** Parked rides, by name: kit/movers/ or the country's rides/. */
  rides: { mover: string; at: Vec2; facing: number }[];
  props: Placement[];
  scatter: Scatter[];
  /** The scale and pace of its music (default: a bright pentatonic). */
  music?: Mood;
  /** Optional climate-inspired sky and light, blended along the road. */
  atmosphere?: Atmosphere;
}
