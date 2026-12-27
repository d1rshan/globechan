/** Regional haze and a small, moving veil of rain that follows the camera. */
import { BufferGeometry, Color, Float32BufferAttribute, LineSegments, ShaderMaterial, type Scene, type Vector3 } from 'three';
import { clamp, random } from '../geometry';
import type { Vec2, WeatherRegion } from '../types';
import { HORIZON } from './light';

export interface WeatherSample {
  haze: Color;
  sky: Color;
  near: number;
  far: number;
  drizzle: number;
}

export const CLEAR_SKY = '#8fc6f2';

type Tint = Omit<WeatherRegion, 'haze' | 'sky'> & { haze: Color; sky: Color };

export class RegionalWeather {
  private readonly zones: Tint[];
  private readonly defaultHaze = new Color(HORIZON);
  private readonly defaultSky = new Color(CLEAR_SKY);
  private readonly haze = new Color();
  private readonly sky = new Color();
  private readonly sample: WeatherSample = { haze: this.haze, sky: this.sky, near: 60, far: 250, drizzle: 0 };

  constructor(zones: readonly WeatherRegion[]) {
    this.zones = zones.map((zone) => ({ ...zone, haze: new Color(zone.haze), sky: new Color(zone.sky) }));
  }

  /** Smooth radial weights leave a broad, gradual transition between nearby climates. */
  at([x, z]: Vec2): WeatherSample {
    let total = 0;
    let near = 0;
    let far = 0;
    let drizzle = 0;
    this.haze.setRGB(0, 0, 0);
    this.sky.setRGB(0, 0, 0);
    for (const zone of this.zones) {
      const distance = Math.hypot(x - zone.at[0], z - zone.at[1]);
      const t = clamp((1 - distance / zone.radius) / 0.55, 0, 1);
      const w = t * t * (3 - 2 * t);
      total += w;
      near += zone.visibility[0] * w;
      far += zone.visibility[1] * w;
      drizzle += (zone.drizzle ?? 0) * w;
      this.haze.r += zone.haze.r * w;
      this.haze.g += zone.haze.g * w;
      this.haze.b += zone.haze.b * w;
      this.sky.r += zone.sky.r * w;
      this.sky.g += zone.sky.g * w;
      this.sky.b += zone.sky.b * w;
    }
    const clear = Math.max(0, 1 - total);
    const all = total + clear;
    this.haze.setRGB(
      (this.haze.r + this.defaultHaze.r * clear) / all,
      (this.haze.g + this.defaultHaze.g * clear) / all,
      (this.haze.b + this.defaultHaze.b * clear) / all
    );
    this.sky.setRGB(
      (this.sky.r + this.defaultSky.r * clear) / all,
      (this.sky.g + this.defaultSky.g * clear) / all,
      (this.sky.b + this.defaultSky.b * clear) / all
    );
    this.sample.near = (near + 60 * clear) / all;
    this.sample.far = (far + 250 * clear) / all;
    this.sample.drizzle = drizzle / all;
    return this.sample;
  }
}

export class Drizzle {
  private readonly rain: LineSegments;
  private readonly time = { value: 0 };
  private readonly amount = { value: 0 };

  constructor(scene: Scene, count: number) {
    const rnd = random(941);
    const positions: number[] = [];
    const tips: number[] = [];
    for (let i = 0; i < count; i++) {
      const x = (rnd() - 0.5) * 32;
      const y = rnd() * 7;
      const z = (rnd() - 0.5) * 32;
      positions.push(x, y, z, x, y, z);
      tips.push(0, 0.17 + rnd() * 0.22);
    }
    const geometry = new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(positions, 3))
      .setAttribute('tip', new Float32BufferAttribute(tips, 1));
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: this.time, amount: this.amount },
      vertexShader: /* glsl */ `
        attribute float tip;
        uniform float time;
        varying float fade;
        void main() {
          float y = mod(position.y - time * 7.0, 7.0);
          vec3 p = vec3(position.x - (y + tip) * 0.16, y + tip, position.z + y * 0.08);
          vec4 view = modelViewMatrix * vec4(p, 1.0);
          fade = smoothstep(1.4, 3.0, -view.z) * (1.0 - smoothstep(9.0, 17.0, -view.z)) * smoothstep(0.1, 1.1, y);
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: /* glsl */ `
        uniform float amount;
        varying float fade;
        void main() {
          gl_FragColor = vec4(0.83, 0.93, 0.98, amount * fade);
        }`,
    });
    this.rain = new LineSegments(geometry, material);
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    scene.add(this.rain);
  }

  update(dt: number, camera: Vector3, strength: number): void {
    this.amount.value = strength * 0.65;
    this.rain.visible = strength > 0.045;
    if (!this.rain.visible) return;
    this.time.value += dt;
    this.rain.position.set(camera.x, 0, camera.z);
  }
}
