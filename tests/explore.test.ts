import { Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { COMING_SOON, comingSoon } from '../src/explore/coming-soon';
import { allWorlds, loadCountry } from '../src/explore/countries';
import bicycle from '../src/explore/countries/china/rides/bicycle';
import china from '../src/explore/countries/china/world';
import france from '../src/explore/countries/france/world';
import { airWeights } from '../src/explore/engine/atmosphere';
import { FollowCamera, type Crown } from '../src/explore/engine/camera';
import type { Controls } from '../src/explore/engine/controls';
import { APPROACH, hides, inApproach, join, layOut, type Layout } from '../src/explore/engine/layout';
import { pushOut, resolve, stand, step, topSpeed, type Body, type Push, type Solid, type Terrain } from '../src/explore/engine/movement';
import { strength } from '../src/explore/engine/weather';
import { MoverView } from '../src/explore/engine/mover';
import { inside, nearest, random, smooth, yawOf } from '../src/explore/geometry';
import { Builder, type Model } from '../src/explore/kit/builder';
import { RIDES, TRAVELLER, type Mover } from '../src/explore/kit/movers';
import { PROPS } from '../src/explore/kit/props';
import { collect } from '../src/explore/kit/registry';
import type { CountryWorld, Exhibit, Photo, Vec2 } from '../src/explore/types';
import { BY_ID } from '../src/lib/countries';
import { flagUrl } from '../src/lib/flags';

const field: Vec2[] = [[-50, -50], [50, -50], [50, 50], [-50, 50]];
const open: Terrain = { coast: field, solids: [] };
const walk = TRAVELLER.handling;
const go = (b: Body, push: Push, t: Terrain, seconds: number, h = walk) => {
  for (let i = 0; i < seconds * 60; i++) step(b, push, h, t, 1 / 60);
  return b;
};

describe('coming soon', () => {
  it('lists real countries with a flag, once each', () => {
    // Pool countries: the ones public/flags/ has.
    expect(COMING_SOON.filter((id) => !BY_ID.get(id)?.inPool || !flagUrl(id))).toEqual([]);
    expect(new Set(COMING_SOON).size).toBe(COMING_SOON.length);
  });

  it('drops a country once it has a world', async () => {
    const [first, ...rest] = COMING_SOON;
    expect(comingSoon([{ id: first }]).map((c) => c.id)).toEqual(rest);
    const worlds = await allWorlds();
    expect(comingSoon(worlds).filter((c) => worlds.some((w) => w.id === c.id))).toEqual([]);
  });
});

describe('world scale', () => {
  const playableArea = ({ outline }: CountryWorld) => {
    const coast = smooth(outline, true);
    return Math.abs(coast.reduce((area, [x, z], i) => {
      const [nextX, nextZ] = coast[(i + 1) % coast.length];
      return area + x * nextZ - nextX * z;
    }, 0)) / 2;
  };

  it('gives mainland China roughly three times India’s playable land area', async () => {
    const worlds = await allWorlds();
    const china = worlds.find(({ id }) => id === 'CHN')!;
    const india = worlds.find(({ id }) => id === 'IND')!;
    // The mainland model uses the real countries’ approximate 2.97× land-area ratio.
    const ratio = playableArea(china) / playableArea(india);
    expect(ratio).toBeGreaterThan(2.8);
    expect(ratio).toBeLessThan(3.2);
  });
});

describe('nearest point', () => {
  it('checks the closing segment first and keeps the first match on a tie', () => {
    expect(nearest([-60, 0], field, true)).toEqual({ x: -50, z: 0, d: 10 });
    expect(nearest([0, 0], field, true)).toEqual({ x: -50, z: 0, d: 50 });
    expect(nearest([0, 0], field, false)).toEqual({ x: 0, z: -50, d: 50 });
  });

  it('retains the exact distance for diagonal offsets and duplicate endpoints', () => {
    const line: Vec2[] = [[0, 0], [0, 0], [1, 1]];
    expect(nearest([-3, -4], line, false)).toEqual({ x: 0, z: 0, d: Math.hypot(3, 4) });
    expect(nearest([1, 0], line, false)).toEqual({ x: 0.5, z: 0.5, d: Math.hypot(0.5, 0.5) });
  });
});

describe('China regional weather', () => {
  it('blends seven regional skies and uses localized drizzle in the humid south', () => {
    const { regions } = china.atmosphere!;
    expect(regions).toHaveLength(7);
    const weights = new Float64Array(regions.length + 1);
    const wet = regions[5];
    airWeights(regions, ...wet.at, weights);
    expect(weights[6]).toBeGreaterThan(0.8);
    expect(wet.air.fog[1]).toBeLessThan(china.atmosphere!.base.fog[1]);
    airWeights(regions, 1000, 1000, weights);
    expect([...weights]).toEqual([1, 0, 0, 0, 0, 0, 0, 0]);
    const drizzle = china.weather!.find(({ at }) => at[0] === wet.at[0])!;
    expect(strength(drizzle, ...wet.at)).toBe(1);
    expect(strength(drizzle, wet.at[0] + drizzle.radius * 0.75, wet.at[1])).toBeCloseTo(0.5);
    expect(strength(drizzle, ...regions[2].at)).toBe(0);
  });
});

describe('movement', () => {
  it('goes where it is pushed, up to its top speed', () => {
    const b = go(stand(), { x: 1, z: 0 }, open, 2);
    expect(b.speed).toBeCloseTo(walk.speed);
    expect(b.x).toBeGreaterThan(10);
    expect(Math.abs(b.z)).toBeLessThan(1);
  });

  it('stops when let go', () => {
    expect(go({ ...stand(), speed: 7 }, { x: 0, z: 0 }, open, 1).speed).toBe(0);
  });

  it('never leaves the island', () => {
    const b = go(stand(), { x: 0.8, z: 0.6 }, open, 20);
    expect(b.x).toBeLessThanOrEqual(50 - walk.radius + 1e-6);
    expect(b.z).toBeLessThanOrEqual(50 - walk.radius + 1e-6);
  });

  it('runs faster, and walks again when Shift is let go', () => {
    const b = stand();
    for (let i = 0; i < 90; i++) step(b, { x: 0, z: 1, run: true }, walk, open, 1 / 60);
    expect(b.speed).toBeCloseTo(topSpeed(walk));
    expect(topSpeed(walk)).toBeGreaterThan(walk.speed * 1.3);
    go(b, { x: 0, z: 1 }, open, 1);
    expect(b.speed).toBeCloseTo(walk.speed);
  });

  it('hops once, and lands', () => {
    const b = stand();
    expect(step(b, { x: 0, z: 0, hop: true }, walk, open, 1 / 60).hopped).toBe(true);
    let [top, lands, again] = [0, 0, 0];
    for (let i = 0; i < 60; i++) {
      const out = step(b, { x: 0, z: 0, hop: b.y > 0 }, walk, open, 1 / 60);
      top = Math.max(top, b.y);
      if (out.land) lands++;
      if (out.hopped) again++;
    }
    expect(top).toBeGreaterThan(0.5);
    expect(top).toBeLessThan(1.3);
    expect([lands, again, b.y, b.rise]).toEqual([1, 0, 0, 0]);
  });

  it.each(Object.entries(RIDES))('a %s brakes when pulled back, then reverses slowly', (_, { handling }) => {
    const b = { ...stand(), speed: handling.speed };
    go(b, { x: 0, z: -1 }, open, 0.25, handling);
    expect(b.speed).toBeLessThan(handling.speed);
    expect(b.speed).toBeGreaterThan(0);
    go(b, { x: 0, z: -1 }, open, 3, handling);
    expect(b.speed).toBeCloseTo(-handling.reverse!);
    expect(handling.reverse).toBeLessThan(handling.speed / 2);
    expect(Math.abs(b.yaw)).toBeLessThan(0.01);
    // And forwards again, without turning round.
    go(b, { x: 0, z: 1 }, open, 2, handling);
    expect(b.speed).toBeGreaterThan(handling.speed * 0.8);
  });

  it.each([['traveller', TRAVELLER], ...Object.entries(RIDES)] as const)('a %s turns to where it is pushed without swinging past', (_, { handling }) => {
    for (const fps of [20, 60, 144]) {
      const b = { ...stand(), speed: handling.speed };
      let most = 0;
      for (let i = 0; i < fps * 3; i++) {
        step(b, { x: 1, z: 0 }, handling, { coast: field.map(([x, z]) => [x * 9, z * 9]), solids: [] }, 1 / fps);
        most = Math.max(most, b.yaw);
      }
      expect(b.yaw, `${fps} fps`).toBeCloseTo(Math.PI / 2, 1);
      expect(most, `${fps} fps`).toBeLessThan(Math.PI / 2 + 0.06);
    }
  });

  it('slips round a corner instead of sticking to it', () => {
    const post: Terrain = { coast: field, solids: [{ x: 0.2, z: 8, r: 2, height: 3 }] };
    expect(go(stand(), { x: 0, z: 1 }, post, 4).z).toBeGreaterThan(14);
  });

  it('bumps once and hard into a wall, softly while pushing on it', () => {
    const wall: Terrain = { coast: field, solids: [{ x: 0, z: 12, hw: 10, hd: 1, yaw: 0, height: 3 }] };
    const b = stand();
    const bumps = Array.from({ length: 180 }, () => step(b, { x: 0, z: 1 }, walk, wall, 1 / 60).bump);
    expect(Math.max(...bumps)).toBeGreaterThan(0.5);
    expect(bumps.filter((n) => n > 0.12)).toHaveLength(1);
  });

  const rides = Object.entries(RIDES);

  it.each(rides)('a %s slides along a wall it is steered into', (_, { handling }) => {
    const wall: Terrain = { coast: field, solids: [{ x: 0, z: 12, hw: 45, hd: 1, yaw: 0, height: 3 }] };
    const push = { x: Math.sin(0.5), z: Math.cos(0.5) };
    const b = go({ ...stand(-15), yaw: 0.5 }, push, wall, 3, handling);
    expect(b.speed).toBeGreaterThan(handling.speed * 0.4);
    expect(b.x).toBeGreaterThan(-5);
  });

  it.each(rides)('a %s with its nose against something gets out: sideways, and backwards', (_, { handling }) => {
    const wall: Terrain = { coast: field, solids: [{ x: 0, z: 12, hw: 45, hd: 1, yaw: 0, height: 3 }] };
    // Three posts to drive in between.
    const nook: Terrain = { coast: field, solids: [{ x: -2.6, z: 10, r: 1, height: 3 }, { x: 2.6, z: 10, r: 1, height: 3 }, { x: 0, z: 12, r: 1.4, height: 3 }] };
    for (const [at, seconds] of [[wall, 1.5], [nook, 4]] as const)
      for (const push of [{ x: 1, z: 0, round: true }, { x: -1, z: 0, round: true }, { x: 0, z: -1 }]) {
        const b = go(stand(), { x: 0, z: 1 }, at, 3, handling);
        const { x, z } = b;
        go(b, push, at, seconds, handling);
        expect(Math.hypot(b.x - x, b.z - z), JSON.stringify(push)).toBeGreaterThan(2);
      }
  });

  it.each(rides)('a %s comes round to what is behind it, unless pulled back', (_, { handling }) => {
    const b = go(stand(0, 0, -Math.PI / 2), { x: 1, z: 0, round: true }, open, 1.5, handling);
    expect(b.speed).toBeGreaterThan(handling.speed * 0.8);
    expect(b.yaw).toBeCloseTo(Math.PI / 2, 1);
  });

  it('brings something outside the coast back in', () => {
    const p = { x: 70, z: 10 };
    resolve(p, 1, open);
    expect(p.x).toBeCloseTo(49);
  });

  it('is pushed out of circles and turned boxes', () => {
    const p = { x: 1, z: 0 };
    expect(pushOut(p, 0.5, { x: 0, z: 0, r: 2, height: 1 })).toBe(true);
    expect(p.x).toBeCloseTo(2.5);
    // A long box turned to run along x: from just off its long side, out through that side.
    const q = { x: 3, z: 0.5 };
    expect(pushOut(q, 0.5, { x: 0, z: 0, hw: 1, hd: 5, yaw: Math.PI / 2, height: 1 })).toBe(true);
    expect(q.x).toBeCloseTo(3);
    expect(q.z).toBeCloseTo(1.5);
  });

  it('compass facings: 0 is north (-z), 90 is east (+x)', () => {
    expect(Math.cos(yawOf(0))).toBeCloseTo(-1);
    expect(Math.sin(yawOf(90))).toBeCloseTo(1);
  });
});

describe('moving parts', () => {
  const drive = (mover: Mover, speed: number, run: (view: MoverView) => void) => {
    const view = new MoverView(mover, { ...stand(), speed });
    for (let i = 0; i < 120; i++) {
      view.body.z += speed / 60;
      view.update(1 / 60);
      view.group.updateWorldMatrix(true, true);
      if (i > 60) run(view);
    }
  };
  /** The feet, and how far down from its joint each one's sole is. */
  const FEET = [
    ['traveller', TRAVELLER, ['foot1', 'foot-1'], -0.195],
    ['camel', RIDES.camel, ['shin11', 'shin-11', 'shin1-1', 'shin-1-1'], -0.735],
  ] as const;

  it.each(FEET)('a %s plants its feet: on the ground they stay where they are', (_, mover, feet, sole) => {
    for (const speed of [mover.handling.speed, topSpeed(mover.handling)]) {
      const was = new Map<string, Vector3>();
      let [down, slid] = [0, 0];
      drive(mover, speed, (view) => {
        for (const name of feet) {
          const at = view.part(name).localToWorld(new Vector3(0, sole, 0));
          const before = was.get(name);
          was.set(name, at);
          expect(at.y).toBeGreaterThan(-0.05);
          if (!before || at.y > 0.012 || before.y > 0.012) continue;
          down++;
          slid += Math.abs(at.z - before.z);
        }
      });
      expect(down).toBeGreaterThan(10);
      // An eighth at most of the ground that went by meanwhile.
      expect(slid).toBeLessThan((down * speed) / 60 / 8);
    }
  });

  it.each(Object.entries(RIDES))('a %s has something for its rider to hold on to, within reach', (_, mover) => {
    const grips = new MoverView(mover, stand()).grips();
    expect(grips).not.toBeNull();
    // From about where the shoulders are.
    for (const [x, y, z] of grips!) expect(Math.hypot(Math.abs(x) - 0.29, y - 0.5, z)).toBeLessThan(0.6);
  });

  it('turns the bicycle with the road and keeps its rider on the handlebars and pedals', () => {
    const bike = new MoverView(bicycle, stand());
    const rider = new MoverView(TRAVELLER, stand());
    bike.inner.add(rider.group);
    bike.ridden = true;
    rider.motion.astride = true;
    rider.sit(bicycle.seat);
    const dt = 1 / 60;
    let distance = 0;
    for (let i = 0; i < 160; i++) {
      // Move straight, brake in place, then back up while steering.
      const rolled = i < 60 ? 0.14 : i < 90 ? 0 : -0.025;
      distance += rolled;
      bike.body.speed = i < 90 ? 9 : -2;
      bike.body.yaw += i > 90 ? dt * 2 : 0;
      bike.update(dt, rolled);
      rider.body.speed = bike.body.speed;
      rider.motion.grips = bike.grips();
      rider.motion.pedals = bike.pedals();
      rider.update(dt);
      expect(bike.part('rear').rotation.x).toBeCloseTo(distance / 0.48);
      expect(bike.part('crank').rotation.x).toBeCloseTo((distance / bicycle.stride) * Math.PI * 2);
      if (i < 45) continue;
      for (const side of [-1, 1]) {
        const sole = rider.part(`foot${side}`).localToWorld(new Vector3(0, -0.193, 0.055));
        const hand = rider.part(`arm${side}`).localToWorld(new Vector3(0, -0.245, 0.005));
        expect(sole.distanceTo(bike.part(`pedal${side}`).getWorldPosition(new Vector3()))).toBeLessThan(0.025);
        expect(hand.distanceTo(bike.part(`grip${side}`).getWorldPosition(new Vector3()))).toBeLessThan(0.045);
      }
    }
  });

  it.each([['traveller', TRAVELLER], ['bicycle', bicycle], ...Object.entries(RIDES)] as const)('a %s is light: it is always on screen', (_, mover) => {
    const count = (fn: Model['draw']) => {
      const b = new Builder();
      fn(b);
      return b.build().getAttribute('position').count / 3;
    };
    const all = [mover.draw, ...mover.parts.map((p) => p.draw)].reduce((n, fn) => n + count(fn), 0);
    expect(all).toBeLessThanOrEqual(mover === TRAVELLER ? 10_000 : 8000);
  });
});

describe('camera', () => {
  /** How far away it is, frame by frame, following a walk. */
  const seen = (solids: Solid[], crowns: Crown[]) => {
    const follow = new FollowCamera(0);
    const b = stand();
    const nobody = { takeLook: () => ({ x: 0, y: 0, zoom: 1 }), looking: true } as unknown as Controls;
    return Array.from({ length: 180 }, () => {
      step(b, { x: 0, z: 1 }, walk, open, 1 / 60);
      follow.update(b, 10, nobody, solids, 1 / 60, crowns);
      return Math.hypot(follow.camera.position.x - b.x, follow.camera.position.z - b.z);
    });
  };
  const jump = (at: number[]) => Math.max(...at.slice(1).map((d, i) => Math.abs(d - at[i])));

  it.each([false, true])('survives a frame in which no time passes, or its first black picture stays (still: %s)', (still) => {
    const nobody = { takeLook: () => ({ x: 0, y: 0, zoom: 1 }), looking: false } as unknown as Controls;
    for (const { handling } of [TRAVELLER, ...Object.values(RIDES)]) {
      const follow = new FollowCamera(0, still);
      const b = stand();
      for (const dt of [0, 1 / 60, 0]) {
        for (const push of [{ x: 0, z: 0 }, { x: 1, z: 0, run: true, hop: true }]) step(b, push, handling, open, dt);
        follow.update(b, 10, nobody, [], dt);
        expect([...Object.values(b), ...follow.camera.position.toArray(), ...follow.camera.quaternion.toArray()].every(Number.isFinite)).toBe(true);
      }
    }
  });

  it('comes closer for a building behind the player, and for leaves, without jumping', () => {
    const plain = seen([], []);
    const leaves = seen([], [{ x: 0, z: 2, r: 2, low: 2, top: 6 }]);
    expect(Math.min(...leaves)).toBeLessThan(Math.min(...plain) - 1);
    expect(jump(leaves)).toBeLessThan(0.4);
    const wall = seen([{ x: 0, z: -5, hw: 9, hd: 1, yaw: 0, height: 9 }], []);
    expect(wall[30]).toBeLessThan(plain[30] - 1);
    expect(jump(wall)).toBeLessThan(0.4);
  });

  it('takes no notice of a thin trunk', () => {
    expect(seen([{ x: 0, z: -5, r: 0.5, height: 9 }], [])).toEqual(seen([], []));
  });
});

// Only the paths: one broken file mustn't stop every test here.
const paths = Object.keys(import.meta.glob('../src/explore/{kit,countries}/**/*')).map((p) => p.replace('../src/explore/', ''));
const folders = [...new Set(paths.flatMap((p) => p.match(/^countries\/([^/]+)\//)?.[1] ?? []))];

describe('model files', () => {
  const one = (): Model => ({ draw: () => {} });

  it('go by their file name, or name their variants', () => {
    expect(Object.keys(collect('model', { './rock.ts': one(), './tree.ts': { tree: one(), 'tree-deep': one() } }))).toEqual(['rock', 'tree', 'tree-deep']);
  });

  it('throw when a name is taken, in a folder or by the kit', () => {
    expect(() => collect('model', { './tree.ts': one(), './oak.ts': { tree: one() } })).toThrow('"tree": ./tree.ts and ./oak.ts');
    expect(() => join('usa', PROPS, { tree: one() })).toThrow('already has a "tree"');
    expect(() => join('usa', RIDES, { camel: TRAVELLER })).toThrow('already has a "camel"');
  });

  it('throw when they export nothing to draw', () => {
    expect(() => collect('model', { './empty.ts': {} })).toThrow('./empty.ts');
    expect(() => collect('model', { './missing.ts': undefined })).toThrow('./missing.ts');
  });

  it('throw when a model is among the rides, or a ride among the models', () => {
    expect(() => collect('ride', { './wagon.ts': one() }, 'kit/movers')).toThrow('kit/movers/wagon.ts: "wagon" is not a ride');
    expect(() => collect('model', { './cars.ts': { car: TRAVELLER } })).toThrow('./cars.ts: "car" is a ride');
  });

  it('are where something finds them', () => {
    const known = [
      /^kit\/(builder|mover|palette|registry|traveller)\.ts$/,
      /^kit\/(props|movers|parts)\/[a-z0-9-]+\.ts$/,
      /^countries\/index\.ts$/,
      /^countries\/[a-z0-9-]+\/(world|own)\.ts$/,
      /^countries\/[a-z0-9-]+\/(models|rides)\/[a-z0-9-]+\.ts$/,
    ];
    expect(paths).toContain('kit/props/tree.ts');
    const strays = paths.filter((p) => !known.some((k) => k.test(p)));
    // Joined, so the failure names them.
    expect(strays.join(', '), 'nothing looks for these files: see "Models and rides" in docs/explore.md').toBe('');
  });

  const files = import.meta.glob<object>(['../src/explore/**/{props,movers,models,rides,parts}/*.ts', '!**/index.ts'], { import: 'default' });
  const drawn = async (folder: string) => {
    const mine = Object.keys(files).filter((p) => p.startsWith(`../src/explore/${folder}/`));
    return Promise.all(mine.map(async (path) => ({ path, entry: await files[path]() })));
  };
  const all = (o: object | undefined) => Object.values(o ?? {});
  /** A model itself, or each of its variants. */
  const each = (entry: object) => ('draw' in entry ? [entry] : all(entry));

  it('of the kit are all found', async () => {
    const known = new Set([...all(PROPS), ...all(RIDES)]);
    for (const { path, entry } of [...(await drawn('kit/props')), ...(await drawn('kit/movers'))])
      expect(each(entry).every((m) => known.has(m)), path).toBe(true);
    for (const { path, entry } of await drawn('kit/parts')) expect(entry, `${path} is only for pieces: a model goes in kit/props/, a ride in kit/movers/`).toBeUndefined();
  });

  it.each(folders)('of %s are all found', async (folder) => {
    const { own } = await loadCountry(folder);
    const known = new Set([...all(own.models), ...all(own.rides)]);
    for (const { path, entry } of await drawn(`countries/${folder}`))
      expect(each(entry).every((m) => known.has(m)), `${path} isn't found: countries/${folder}/ needs an own.ts, a copy of India's`).toBe(true);
  });
});

describe('air and weather', () => {
  it('keeps the Atlantic and Alps hazier than Provence without fogging the approach', () => {
    const { base, regions } = france.atmosphere!;
    const weights = new Float64Array(regions.length + 1);
    const far = (x: number, z: number) => {
      airWeights(regions, x, z, weights);
      return weights.reduce((sum, weight, i) => sum + weight * (i === 0 ? base : regions[i - 1].air).fog[1], 0);
    };
    expect(far(-63, -39)).toBeLessThan(far(44, 53) - 100);
    expect(far(57, 13)).toBeLessThan(far(44, 53) - 100);
    expect(regions.every(({ air }) => air.fog[0] >= 35)).toBe(true);
  });

  it('is strongest in the middle of its region, and gone at the edge', () => {
    const region = { at: [10, -5] as const, radius: 20 };
    expect(strength(region, 10, -5)).toBe(1);
    const half = strength(region, 25, -5);
    expect(half).toBeGreaterThan(0);
    expect(half).toBeLessThan(1);
    expect(strength(region, 30, -5)).toBe(0);
    expect(strength(region, 10, 60)).toBe(0);
  });
});

describe('layout', () => {
  it('has no geometry for a scattered model that found no room', () => {
    const world: CountryWorld = {
      id: 'IND',
      slug: 'nowhere',
      tagline: '',
      outline: field,
      ground: { base: '#fff', patches: [], rivers: [], roads: [] },
      spawn: { at: [0, 0], facing: 0 },
      exhibits: [],
      rides: [],
      props: [{ model: 'tree', at: [20, 20] }],
      scatter: [{ models: ['giant'], at: [0, 0], radius: 40, count: 5 }],
    };
    // Tall enough for world.ts to look at what hangs over its first copy; too wide for the island.
    const giant: Model = { draw: (b) => PROPS.tree.draw(b), solid: { r: 90 } };
    const { geometries, placed } = layOut(world, { models: { giant } });
    expect(geometries.get('tree')!.boundingBox!.max.y).toBeGreaterThan(3);
    expect(placed.map((p) => p.model)).toEqual(['tree']);
    expect([...geometries.keys()]).toEqual(['tree']);
  });
});

/** Where photos may come from: Wikimedia's servers for thumbnails (older links are on `upload`). */
const PHOTO_HOSTS = ['thumb.wikimedia.org', 'upload.wikimedia.org'];
/** Of the widths Wikimedia serves to other sites, the ones that suit a card: wide photos, and upright ones. */
const PHOTO_WIDTHS = [960, 500];

/** Public domain, CC0, CC BY or CC BY-SA, with a Creative Commons link to that same licence. NC and ND are refused. */
function licenceOk({ name, url }: Photo['licence']): boolean {
  if (/^public domain$/i.test(name)) return true;
  if (/^CC0( 1\.0)?$/.test(name)) return url.startsWith('https://creativecommons.org/publicdomain/zero/1.0/');
  const [, kind, version] = name.match(/^CC (BY|BY-SA) (\d\.\d)( [A-Z]{2,})?$/) ?? [];
  return !!kind && url.startsWith(`https://creativecommons.org/licenses/${kind.toLowerCase()}/${version}/`);
}

/** Everything wrong with a country's photos: see "Photos" in docs/explore-countries.md. Never asks the network. */
function photoProblems(exhibits: readonly Pick<Exhibit, 'id' | 'photo'>[]): string[] {
  const wrong: string[] = [];
  for (const { id, photo } of exhibits) {
    if (!photo) continue;
    const check = (ok: boolean, problem: string) => ok || wrong.push(`${id}: ${problem}`);
    const src = URL.parse(photo.src);
    check(src?.protocol === 'https:' && PHOTO_HOSTS.includes(src.host), 'the image is not on an allowed host');
    // The width is in the file's name, so a wrong one shows. Full-size originals have none.
    check(PHOTO_WIDTHS.includes(photo.width) && !!src?.pathname.includes(`/${photo.width}px-`), 'not a thumbnail of an allowed width');
    check(!src?.search, 'the image link has a query');
    check(Number.isInteger(photo.height) && photo.height >= photo.width / 2 && photo.height <= photo.width * 1.5, 'an odd height');
    check(photo.source.startsWith('https://commons.wikimedia.org/wiki/File:'), 'the source is not a file page on Commons');
    check(!!photo.alt.trim(), 'no alt');
    check(!!photo.author.trim(), 'no author');
    check(photo.licence.url.startsWith('https://'), 'the licence link is not https');
    check(licenceOk(photo.licence), 'licence not allowed');
  }
  return wrong;
}

describe('photos', () => {
  const thumb = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Fort.jpg';
  const photo: Photo = {
    src: `${thumb}/960px-Fort.jpg`,
    width: 960,
    height: 640,
    alt: 'A fort on a hill',
    author: 'Someone',
    licence: { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
    source: 'https://commons.wikimedia.org/wiki/File:Fort.jpg',
  };
  const check = (p: Partial<Photo>) => photoProblems([{ id: 'fort', photo: { ...photo, ...p } }]);
  const cc = (name: string, path: string) => check({ licence: { name, url: `https://creativecommons.org/${path}/` } });

  it('may be left out', () => {
    expect(check({})).toEqual([]);
    expect(photoProblems([{ id: 'fort' }])).toEqual([]);
  });

  it('come from Wikimedia, never from us', () => {
    expect(check({ src: photo.src.replace('thumb.', 'upload.') })).toEqual([]);
    const refused = ['fort: the image is not on an allowed host'];
    expect(check({ src: '/explore/india/960px-fort.webp' })).toContain(refused[0]);
    expect(check({ src: photo.src.replace('https', 'http') })).toEqual(refused);
    expect(check({ src: photo.src.replace('wikimedia.org', 'wikimedia.org.example.com') })).toEqual(refused);
  });

  it('are thumbnails of a size that suits a card', () => {
    expect(check({ src: `${thumb}/500px-Fort.jpg`, width: 500, height: 667 })).toEqual([]);
    const refused = ['fort: not a thumbnail of an allowed width'];
    expect(check({ src: `${thumb}/1280px-Fort.jpg`, width: 1280, height: 853 })).toEqual(refused);
    expect(check({ src: `${thumb}/500px-Fort.jpg` })).toEqual(refused);
    expect(check({ src: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Fort.jpg' })).toEqual(refused);
    expect(check({ src: `${photo.src}?utm_source=x` })).toEqual(['fort: the image link has a query']);
    for (const height of [0, 300, 2000, 640.5]) expect(check({ height })).toEqual(['fort: an odd height']);
  });

  it('need their credit', () => {
    expect(check({ alt: ' ' })).toEqual(['fort: no alt']);
    expect(check({ author: '' })).toEqual(['fort: no author']);
    for (const source of ['http://commons.wikimedia.org/wiki/File:Fort.jpg', 'https://example.com/fort', photo.src])
      expect(check({ source })).toEqual(['fort: the source is not a file page on Commons']);
    expect(check({ licence: { name: 'Public domain', url: 'http://example.com' } })).toEqual(['fort: the licence link is not https']);
  });

  it('have a licence that lets us use them', () => {
    expect(check({ licence: { name: 'Public domain', url: 'https://example.com' } })).toEqual([]);
    expect(cc('CC0', 'publicdomain/zero/1.0')).toEqual([]);
    expect(cc('CC BY 2.0', 'licenses/by/2.0')).toEqual([]);
    expect(cc('CC BY-SA 3.0 DE', 'licenses/by-sa/3.0/de')).toEqual([]);
    const refused = ['fort: licence not allowed'];
    expect(cc('CC BY-NC 4.0', 'licenses/by-nc/4.0')).toEqual(refused);
    expect(cc('CC BY-ND 4.0', 'licenses/by-nd/4.0')).toEqual(refused);
    expect(cc('CC BY-NC-SA 4.0', 'licenses/by-nc-sa/4.0')).toEqual(refused);
    expect(cc('CC BY 4.0', 'licenses/by-nc/4.0')).toEqual(refused);
    expect(cc('Fair use', 'licenses/by/4.0')).toEqual(refused);
  });
});

/** Seeded, so a failure happens again. */
function* pushes(seed: number) {
  const rnd = random(seed);
  for (;;) {
    const a = rnd() * Math.PI * 2;
    const [hold, force, run] = [5 + rnd() * 50, rnd() < 0.15 ? 0 : 1, rnd() < 0.5];
    for (let i = 0; i < hold; i++) yield { x: Math.sin(a) * force, z: Math.cos(a) * force, run, hop: rnd() < 0.05 };
  }
}

const blocked = (x: number, z: number, r: number, solids: readonly Solid[]) => solids.some((s) => pushOut({ x, z }, r - 0.01, s));

for (const folder of folders) {
  describe(`the world of ${folder}`, () => {
    let world: CountryWorld;
    let layout: Layout;
    // Throws if anything names a model or a ride that doesn't exist. Not outside the tests, or it would stop them all.
    beforeAll(async () => {
      const country = await loadCountry(folder);
      world = country.world;
      layout = layOut(world, country.own);
    });

    it('is a country we know', () => {
      expect(BY_ID.get(world.id)?.inPool).toBe(true);
    });

    it('has exhibits with their own ids, a short story and a source', () => {
      expect(new Set(world.exhibits.map((e) => e.id)).size).toBe(world.exhibits.length);
      for (const e of world.exhibits) {
        expect(e.id, e.id).toMatch(/^[a-z0-9-]+$/);
        expect(e.text.length, e.id).toBeLessThanOrEqual(260);
        expect(e.source.url, e.id).toMatch(/^https:\/\//);
      }
    });

    it('has photos we may use, that fit', () => {
      expect(photoProblems(world.exhibits)).toEqual([]);
    });

    it('has its weather over the land or near its coast', () => {
      for (const { kind, at } of world.weather ?? []) expect(inside(at, layout.coast) || nearest(at, layout.coast, true).d < 10, kind).toBe(true);
    });

    it('starts you, and parks the rides, on open ground', () => {
      for (const { at, r } of [{ at: world.spawn.at, r: 1.3 }, ...layout.rides.map(({ at, mover }) => ({ at, r: mover.handling.radius }))]) {
        expect(inside(at, layout.coast), String(at)).toBe(true);
        expect(blocked(at[0], at[1], r, layout.solids), String(at)).toBe(false);
      }
    });

    it('leaves the rides room to drive off', () => {
      for (const { at, yaw, mover } of layout.rides) {
        for (let d = 0; d <= 8; d += 0.5) {
          const p: Vec2 = [at[0] + Math.sin(yaw) * d, at[1] + Math.cos(yaw) * d];
          const where = `${mover.name} at ${at}, ${d} ahead`;
          expect(inside(p, layout.coast), where).toBe(true);
          expect(blocked(p[0], p[1], mover.handling.radius, layout.solids), where).toBe(false);
        }
      }
    });

    it('lets you see every exhibit as you walk up to its front', () => {
      // Scattered things keep out of all of it; what's placed by hand, out of the closer part.
      const near = APPROACH.length * 0.75;
      const inTheWay = world.exhibits.flatMap((e, i) => [
        ...layout.placed.filter((p, k) => k !== i && hides(e, layout.exhibits[i].radius, p, layout.geometries.get(p.model)!, near)).map((p) => `${p.model} at ${p.x}, ${p.z} hides ${e.id}`),
        ...layout.rides
          .filter(({ at: [x, z], mover: { handling: { radius: r } } }) => inApproach(e, layout.exhibits[i].radius, { x, z, yaw: 0 }, { x0: -r, x1: r, z0: -r, z1: r }, near))
          .map((r) => `${r.mover.name} at ${r.at} hides ${e.id}`),
      ]);
      expect(inTheWay).toEqual([]);
    });

    it('lets you walk to every exhibit', () => {
      const cell = 1.5;
      const key = (i: number, j: number) => `${i},${j}`;
      const [sx, sz] = world.spawn.at;
      const seen = new Set([key(0, 0)]);
      const queue: [number, number][] = [[0, 0]];
      const left = new Set(world.exhibits.map((_, i) => i));
      while (queue.length && left.size) {
        const [i, j] = queue.pop()!;
        const [x, z] = [sx + i * cell, sz + j * cell];
        for (const k of left) {
          const e = world.exhibits[k];
          if (Math.hypot(e.at[0] - x, e.at[1] - z) < layout.exhibits[k].radius + (e.reach ?? 5)) left.delete(k);
        }
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const [ni, nj] = [i + di, j + dj];
          const p: Vec2 = [sx + ni * cell, sz + nj * cell];
          if (seen.has(key(ni, nj)) || !inside(p, layout.coast) || blocked(p[0], p[1], walk.radius, layout.solids)) continue;
          seen.add(key(ni, nj));
          queue.push([ni, nj]);
        }
      }
      expect([...left].map((k) => world.exhibits[k].id)).toEqual([]);
    });

    it('keeps you on the island and out of walls, whatever you do', () => {
      const drivers = [{ at: world.spawn.at, handling: walk }, ...layout.rides.map((r) => ({ at: r.at, handling: r.mover.handling }))];
      drivers.forEach(({ at, handling: h }, n) => {
        const b = stand(...at);
        const push = pushes(n + 1);
        for (let i = 0; i < 2500; i++) {
          step(b, push.next().value!, h, layout, i % 3 ? 1 / 60 : 1 / 20);
          if (!inside([b.x, b.z], layout.coast)) expect.fail(`off the island at ${b.x}, ${b.z}`);
          if (blocked(b.x, b.z, h.radius, layout.solids)) expect.fail(`in a wall at ${b.x}, ${b.z}`);
          if (b.y < 0 || Math.abs(b.speed) > topSpeed(h) + 0.01) expect.fail(`y ${b.y}, speed ${b.speed}`);
        }
      });
    });

    it('stays light enough for phones', () => {
      const triangles = layout.placed.reduce((n, p) => n + layout.geometries.get(p.model)!.getAttribute('position').count / 3, 0);
      // In all: about a third to a half of it is in view at once (engine/world.ts, `addThings`).
      expect(triangles).toBeLessThan(300_000);
      expect(layout.geometries.size).toBeLessThan(60);
    });
  });
}
