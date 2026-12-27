import { Color } from 'three';
import type { Atmosphere } from '../types';
import type { Horizon } from './horizon';
import type { lightUp } from './light';

/** Smooth radial weights. Slot zero holds the background air between regions. */
export function airWeights(regions: Atmosphere['regions'], x: number, z: number, weights: Float64Array): void {
  let base = 1;
  let total = 0;
  for (let i = 0; i < regions.length; i++) {
    const { at, radius } = regions[i];
    const t = Math.min(1, Math.max(0, (Math.hypot(x - at[0], z - at[1]) / radius - 0.25) / 0.75));
    const weight = 1 - t * t * (3 - 2 * t);
    weights[i + 1] = weight;
    base *= 1 - weight;
    total += weight;
  }
  weights[0] = base;
  const sum = base + total;
  for (let i = 0; i <= regions.length; i++) weights[i] /= sum;
}

/** Reuses the existing sky, clouds, lights and fog, including in reduced motion. */
export class RegionalAir {
  private readonly samples;
  private readonly weights;
  private x = NaN;
  private z = NaN;

  constructor(
    private profile: Atmosphere,
    private sky: Color[],
    private sunStrength: { value: number },
    private lighting: ReturnType<typeof lightUp>,
    private horizon: Pick<Horizon, 'setCloudBank'>
  ) {
    this.samples = [profile.base, ...profile.regions.map(({ air }) => air)].map((air) => ({
      ...air, sky: air.sky.map((color) => new Color(color)),
    }));
    this.weights = new Float64Array(this.samples.length);
  }

  update(x: number, z: number): void {
    if (x === this.x && z === this.z) return;
    this.x = x;
    this.z = z;
    airWeights(this.profile.regions, x, z, this.weights);
    let near = 0, far = 0, height = 0, spread = 0, sun = 0;
    for (const color of this.sky) color.setRGB(0, 0, 0);
    for (let i = 0; i < this.samples.length; i++) {
      const weight = this.weights[i];
      if (!weight) continue;
      const sample = this.samples[i];
      near += sample.fog[0] * weight;
      far += sample.fog[1] * weight;
      height += sample.clouds[0] * weight;
      spread += sample.clouds[1] * weight;
      sun += sample.sun * weight;
      for (let j = 0; j < this.sky.length; j++) {
        const color = this.sky[j];
        const tint = sample.sky[j];
        color.r += tint.r * weight;
        color.g += tint.g * weight;
        color.b += tint.b * weight;
      }
    }
    this.lighting.fog.color.copy(this.sky[0]);
    this.lighting.fog.near = near;
    this.lighting.fog.far = far;
    this.lighting.sun.intensity = 0.25 + 0.81 * sun;
    this.lighting.ambient.intensity = 2.56 + 0.33 * (1 - sun);
    this.sunStrength.value = sun;
    this.horizon.setCloudBank(height, spread, this.sky[2]);
  }
}
