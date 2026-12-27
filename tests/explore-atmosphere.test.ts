import { Color, Scene, type WebGLRenderer } from 'three';
import { describe, expect, it, vi } from 'vitest';
import india from '../src/explore/countries/india/world';
import usa from '../src/explore/countries/usa/world';
import { airWeights, RegionalAir } from '../src/explore/engine/atmosphere';
import { HORIZON, lightUp } from '../src/explore/engine/light';

const profile = usa.atmosphere!;

describe('Explore regional air', () => {
  it('keeps the shared light and haze for worlds without a profile', () => {
    const scene = new Scene();
    const renderer = { shadowMap: {} } as WebGLRenderer;
    const { fog, sun, ambient } = lightUp(scene, renderer);
    expect(india.atmosphere).toBeUndefined();
    expect(scene.fog).toBe(fog);
    expect(fog.color.getHexString()).toBe(new Color(HORIZON).getHexString());
    expect([fog.near, fog.far, sun.intensity, ambient.intensity]).toEqual([60, 250, 1.06, 2.56]);
  });

  it('blends across overlapping region edges and returns to the base beyond them', () => {
    const weights = new Float64Array(profile.regions.length + 1);
    const sample = (x: number, z: number) => {
      airWeights(profile.regions, x, z, weights);
      expect(weights.reduce((sum, weight) => sum + weight, 0)).toBeCloseTo(1);
      expect(weights.every((weight) => weight >= 0 && weight <= 1)).toBe(true);
      return [...weights];
    };
    expect(sample(500, 500)).toEqual([1, ...profile.regions.map(() => 0)]);
    let last = sample(-130, 0);
    for (let x = -129; x < 145; x++) {
      const next = sample(x, 0);
      next.forEach((weight, i) => expect(Math.abs(weight - last[i])).toBeLessThan(0.08));
      last = next;
    }
  });

  it('changes the existing scene with location while preserving approach visibility', () => {
    const scene = new Scene();
    const lighting = lightUp(scene, { shadowMap: {} } as WebGLRenderer, true);
    const sky = Array.from({ length: 4 }, () => new Color());
    const strength = { value: 1 };
    const setCloudBank = vi.fn();
    const air = new RegionalAir(profile, sky, strength, lighting, { setCloudBank });
    const objectCount = scene.children.length;
    air.update(...usa.spawn.at);
    const marine = [lighting.fog.near, lighting.fog.far, strength.value];
    air.update(...usa.spawn.at);
    expect(setCloudBank).toHaveBeenCalledTimes(1);
    air.update(-76, 24);
    expect(lighting.fog.far).toBeGreaterThan(marine[1] + 90);
    expect(strength.value).toBeGreaterThan(marine[2] + 0.3);
    for (const { at } of usa.exhibits) {
      air.update(...at);
      expect(lighting.fog.near).toBeGreaterThanOrEqual(32);
      expect(lighting.fog.far).toBeGreaterThan(140);
    }
    expect(scene.children).toHaveLength(objectCount);
  });
});
