import { describe, expect, it } from 'vitest';
import india from '../src/explore/countries/india/world';
import japan from '../src/explore/countries/japan/world';
import { airWeights } from '../src/explore/engine/atmosphere';

describe('Honshu regional air', () => {
  it('leaves India on the shared default and keeps fog behind exhibit approaches', () => {
    expect(india.atmosphere).toBeUndefined();
    const { base, regions } = japan.atmosphere!;
    for (const { fog: [near, far] } of [base, ...regions.map(({ air }) => air)]) {
      expect(near).toBeGreaterThanOrEqual(35);
      expect(far).toBeGreaterThanOrEqual(150);
    }
  });

  it('keeps the Fuji view clearer than the snow monkey valley and blends along the road', () => {
    const { base, regions } = japan.atmosphere!;
    const weights = new Float64Array(regions.length + 1);
    const visibility = (x: number, z: number) => {
      airWeights(regions, x, z, weights);
      expect(weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
      return weights.reduce((sum, weight, i) => sum + weight * (i === 0 ? base : regions[i - 1].air).fog[1], 0);
    };
    expect(visibility(22.5, 7.5)).toBeLessThan(visibility(29, 41) - 75);
    let last = visibility(23, 10);
    for (let z = 11; z <= 41; z++) {
      const next = visibility(23, z);
      expect(Math.abs(next - last)).toBeLessThan(12);
      last = next;
    }
  });
});
