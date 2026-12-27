/** The island's surroundings: the sky, the painted land with its beach, the water, and what's far off. */
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  type DirectionalLight,
  Fog,
  LinearFilter,
  Mesh,
  MeshLambertMaterial,
  RepeatWrapping,
  type Scene,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  type Vector3,
  type WebGLRenderer,
} from 'three';
import { inside } from '../geometry';
import type { CountryWorld, Vec2 } from '../types';
import { frameOf, paintGrain, paintLand, paintMap, type Frame } from './ground';
import { Horizon } from './horizon';
import type { Layout } from './layout';
import { breeze, HORIZON, modelMaterial, SUN } from './light';
import { riverMesh, seaMesh } from './water';
import { CLEAR_SKY, Drizzle, RegionalWeather } from './weather';

/** The land is at 0. */
export const SEA_Y = -1.3;

/** The beach's slope: [out from the coast, height, colour]. It goes on under the water. */
const BEACH = [[0, 0, '#f3e2b8'], [0.45, -0.1, '#f8ebc8'], [1.5, -0.75, '#f3e2b8'], [2.35, -1.25, '#e2cd9c'], [3.4, -2.1, '#cfe0c4']] as const;
/** Where that slope meets the sea. */
const WATERLINE = 2.4;

/** How high the beach is, this far out. */
function beachAt(d: number): number {
  const i = BEACH.findIndex(([out]) => out > d);
  if (i < 1) return i < 0 ? BEACH[BEACH.length - 1][1] : 0;
  const [[a, ya], [b, yb]] = [BEACH[i - 1], BEACH[i]];
  return ya + ((yb - ya) * (d - a)) / (b - a);
}

/** The square map in the corner, and where things are on it (0 to 1). */
export interface WorldMap {
  image: HTMLCanvasElement;
  spot(at: Vec2): [x: number, y: number];
}

export class Setting {
  readonly map: WorldMap;
  private sky!: Mesh;
  private readonly skyLow = { value: new Color(HORIZON) };
  private readonly skyHigh = { value: new Color(CLEAR_SKY) };
  private readonly overcast = { value: 0 };
  private weather?: RegionalWeather;
  private rain?: Drizzle;
  private firstWeather = true;
  private time = { value: 0 };
  private horizon: Horizon;
  private still: boolean;

  /** `light`: a smaller painting and a plainer sea, for phones. `still`: the player asked for less motion. */
  constructor(
    private scene: Scene,
    private renderer: WebGLRenderer,
    world: CountryWorld,
    private layout: Layout,
    o: { light: boolean; still: boolean },
    private sun: DirectionalLight
  ) {
    const { coast } = layout;
    this.still = o.still;
    const frame = frameOf(coast, 3);
    const land = paintLand(world, coast, frame, o.light ? 2048 : 4096);
    this.map = {
      image: paintMap(land, coast, frame, 256),
      spot: ([x, z]) => [(x - frame.x) / frame.size, (z - frame.z) / frame.size],
    };
    this.addSky();
    if (world.weather?.length) {
      this.weather = new RegionalWeather(world.weather);
      if (!o.still && world.weather.some(({ drizzle }) => drizzle)) this.rain = new Drizzle(scene, o.light ? 100 : 155);
    }
    this.addLand(land, frame);
    this.addBeach();
    const around: Frame = { x: frame.x - 45, z: frame.z - 45, size: frame.size + 90 };
    const sea = seaMesh(coast, around, WATERLINE, this.time, o.light);
    sea.position.y = SEA_Y;
    scene.add(sea);
    if (world.ground.rivers.length) scene.add(riverMesh(world.ground.rivers, coast, beachAt, this.time));
    this.horizon = new Horizon(scene, coast, modelMaterial(), SEA_Y, o.light);
  }

  update(dt: number, camera: Vector3, at: Vec2): void {
    // The sky goes with you, or its far side would fall out of the camera's sight.
    this.sky.position.copy(camera);
    if (this.weather && this.scene.fog instanceof Fog) {
      const weather = this.weather.at(at);
      const weight = this.firstWeather ? 1 : 1 - Math.exp(-dt * 1.8);
      this.firstWeather = false;
      const fog = this.scene.fog;
      fog.color.lerp(weather.haze, weight);
      fog.near += (weather.near - fog.near) * weight;
      fog.far += (weather.far - fog.far) * weight;
      this.skyLow.value.copy(fog.color);
      this.skyHigh.value.lerp(weather.sky, weight);
      this.overcast.value += (weather.drizzle - this.overcast.value) * weight;
      this.sun.intensity = 1.06 * (1 - 0.58 * this.overcast.value);
      this.rain?.update(dt, camera, this.overcast.value);
    }
    if (this.still) return;
    this.time.value += dt;
    breeze.value = this.time.value;
    this.horizon.update(this.time.value);
  }

  private addSky(): void {
    const look = new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      uniforms: { low: this.skyLow, warm: { value: new Color('#fff2dc') }, mid: { value: new Color('#c4e6f8') }, high: this.skyHigh, overcast: this.overcast, sun: { value: SUN.clone().normalize() } },
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        uniform vec3 low, warm, mid, high, sun;
        uniform float overcast;
        void main() {
          vec3 dir = normalize(vDir);
          // Hazy at the sea, a warm band over it, then bluer and bluer.
          vec3 c = mix(low, warm, smoothstep(0.0, 0.07, dir.y) * 0.75);
          c = mix(c, mid, smoothstep(0.05, 0.24, dir.y));
          c = mix(c, high, smoothstep(0.18, 0.75, dir.y));
          c = mix(c, low, overcast * 0.5);
          float near = max(0.0, dot(dir, sun));
          c = mix(c, vec3(1.0, 0.95, 0.82), pow(near, 9.0) * 0.55 * (1.0 - overcast));
          c = mix(c, vec3(1.0, 0.985, 0.92), (smoothstep(0.9925, 0.9945, near) * 0.75 + smoothstep(0.985, 0.9925, near) * 0.25) * (1.0 - overcast));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.sky = new Mesh(new SphereGeometry(380, 24, 16), look);
    this.sky.renderOrder = -1;
    this.scene.add(this.sky);
  }

  private texture(canvas: HTMLCanvasElement): CanvasTexture {
    const t = new CanvasTexture(canvas);
    t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    t.magFilter = LinearFilter;
    return t;
  }

  private addLand(canvas: HTMLCanvasElement, frame: Frame): void {
    const { coast } = this.layout;
    const shape = new Shape();
    coast.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
    const top = new ShapeGeometry(shape).rotateX(-Math.PI / 2);
    const pos = top.getAttribute('position');
    const uv = top.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - frame.x) / frame.size, 1 - (pos.getZ(i) - frame.z) / frame.size);
    const look = new MeshLambertMaterial({ map: this.texture(canvas) });
    const grain = this.texture(paintGrain(512));
    grain.wrapS = grain.wrapT = RepeatWrapping;
    look.onBeforeCompile = (shader) => {
      shader.uniforms.grain = { value: grain };
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D grain;')
        .replace('#include <map_fragment>', `#include <map_fragment>\ndiffuseColor.rgb *= 0.075 + texture2D(grain, vMapUv * ${(frame.size / 9).toFixed(1)}).rgb;`);
    };
    const ground = new Mesh(top, look);
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  /** From the grass down to the sea, all the way round. */
  private addBeach(): void {
    const { coast } = this.layout;
    const n = coast.length;
    // Straight out from the coast at each of its points.
    const out = coast.map((p, i): Vec2 => {
      const [a, b] = [coast[(i + n - 1) % n], coast[(i + 1) % n]];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [x, z] = [(b[1] - a[1]) / long, -(b[0] - a[0]) / long];
      return inside([p[0] + x * 0.05, p[1] + z * 0.05], coast) ? [-x, -z] : [x, z];
    });
    const verts: number[] = [];
    const colors: number[] = [];
    const faces: number[] = [];
    coast.forEach((p, i) => {
      BEACH.forEach(([d, y, color], k) => {
        verts.push(p[0] + out[i][0] * d, y, p[1] + out[i][1] * d);
        colors.push(...new Color(color).toArray());
        const [a, b] = [i * BEACH.length + k, ((i + 1) % n) * BEACH.length + k];
        if (k) faces.push(a - 1, b - 1, a, b - 1, b, a);
      });
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(verts), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
    g.setIndex(faces);
    g.computeVertexNormals();
    // Towards the sky, whichever way round the coast was drawn.
    const normal = g.getAttribute('normal');
    if (normal.getY(0) < 0) {
      g.setIndex(faces.reverse());
      g.computeVertexNormals();
    }
    const beach = new Mesh(g, new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
    beach.receiveShadow = true;
    this.scene.add(beach);
  }
}
