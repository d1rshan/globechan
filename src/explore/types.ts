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
  /** Beats in a bar: 3 is a waltz, with a soft low note and two chords under the tune. Default: free, as it was. */
  bar?: 3;
  /** What plays the tune (default: the soft bells every country starts with). */
  voice?: 'accordion';
}

/** Part of the map, by its middle: strongest there, gone at the edge. */
export interface Region {
  at: Vec2;
  radius: number;
}

/** The sky, the light and what's far off. Everything left out stays as in every other country. */
export interface Air {
  /** From the sea upwards: the haze (also the fog), the band over it, the middle, the top, and how far up that is reached (1: overhead). */
  sky?: { low: string; warm: string; mid: string; high: string; top: number };
  /** Where the sun is, seen from the middle of the world, and its light and glow. */
  sun?: { at: readonly [x: number, y: number, z: number]; light: string; glow: string; strength: number };
  /** The light from the sky, and back up from the ground. */
  ambient?: { above: string; below: string };
  /** Clouds: their tops and undersides. */
  clouds?: { top: string; foot: string };
  /** What lies out at sea (default: islets with palms). */
  shores?: 'islets' | 'chalk';
  /** The sails out there, and the balloons' panels. */
  sails?: { hull: string; sail: string };
  balloons?: readonly (readonly string[])[];
}

/** Weather in one part of the map, only seen by those who are there or look that way. Never in the way of play. */
export type Weather = Region & {
  kind: 'snow' | 'shower' | 'petals';
  color?: string;
  /** A faint rainbow standing here, out at sea, facing the middle of the world. */
  rainbow?: Vec2;
};

/** Something heard in one part of the map. */
export type Ambience = Region & { kind: 'cicadas' | 'bells' | 'gulls' };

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
  air?: Air;
  weather?: Weather[];
  ambience?: Ambience[];
}
