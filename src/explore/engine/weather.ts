/**
 * Snow, a sun shower, petals on the breeze: each in its own part of the map. One draw call each, moved
 * by the graphics card alone; it stays where it is, so it can be seen from outside too.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  OctahedronGeometry,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector3,
  type Scene,
} from 'three';
import { clamp, random } from '../geometry';
import type { Region, Weather } from '../types';

/** How strong something in a region is here: 1 around its middle, 0 from its edge on. */
export function strength({ at, radius }: Region, x: number, z: number): number {
  const k = clamp((1 - Math.hypot(x - at[0], z - at[1]) / radius) / 0.5, 0, 1);
  return k * k * (3 - 2 * k);
}

interface Fall {
  count: number;
  /** Half its width, height and depth. */
  shape: [number, number, number];
  /** Where they appear, the way they go from there, and how long that takes (seconds). */
  from: [low: number, high: number];
  way: [number, number, number];
  life: number;
  wobble: number;
  spin: number;
  color: string;
  /** Mixed in among the first colour. */
  also: string;
}

const FALLS: Record<Weather['kind'], Fall> = {
  snow: { count: 300, shape: [0.1, 0.1, 0.1], from: [15, 15], way: [2, -15, 1], life: 11, wobble: 0.5, spin: 0, color: '#ffffff', also: '#eef0ff' },
  shower: { count: 260, shape: [0.022, 0.38, 0.022], from: [15, 15], way: [1.2, -15, 0.6], life: 1.5, wobble: 0, spin: 0, color: '#d4e6ff', also: '#ffffff' },
  drizzle: { count: 330, shape: [0.022, 0.25, 0.022], from: [9, 9], way: [1.5, -9, 0.6], life: 1.6, wobble: 0, spin: 0, color: '#cfdfeb', also: '#e8f2f7' },
  petals: { count: 170, shape: [0.2, 0.035, 0.12], from: [0.8, 5], way: [7, 0.6, -3], life: 9, wobble: 0.7, spin: 2.2, color: '#f6b8cf', also: '#ffd9e4' },
};

function fall(w: Weather, time: { value: number }, light: boolean): InstancedMesh {
  const f = FALLS[w.kind];
  const n = Math.round(f.count * (light ? 0.5 : 1));
  const rnd = random(n + Math.round(w.radius));
  const look = new ShaderMaterial({
    fog: true,
    uniforms: UniformsUtils.merge([UniformsLib.fog, { shape: { value: new Vector3(...f.shape) }, way: { value: new Vector3(...f.way) }, life: { value: f.life }, wobble: { value: f.wobble }, spin: { value: f.spin } }]),
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      attribute float seed;
      attribute vec3 tone;
      uniform float time, life, wobble, spin;
      uniform vec3 shape, way;
      varying vec3 vTone;
      vec2 turned(vec2 v, float a) { return vec2(v.x * cos(a) - v.y * sin(a), v.x * sin(a) + v.y * cos(a)); }
      void main() {
        vTone = tone;
        float t = time / life * (0.85 + 0.3 * fract(seed * 7.0)) + seed;
        float p = fract(t);
        vec3 at = instanceMatrix[3].xyz + way * p;
        at.xz += wobble * vec2(sin(time * 0.8 + seed * 40.0), cos(time * 0.6 + seed * 70.0));
        at.y += wobble * 0.5 * sin(time * 1.1 + seed * 90.0);
        // Grows and shrinks at its ends, never pops; and none right in front of your eyes.
        float size = instanceMatrix[0].x * min(1.0, 9.0 * min(p, 1.0 - p)) * smoothstep(3.0, 7.0, distance(at, cameraPosition));
        vec3 q = position * shape * size;
        q.xy = turned(q.xy, time * spin + seed * 50.0 * sign(spin));
        q.yz = turned(q.yz, time * spin * 0.7 + seed * 30.0 * sign(spin));
        vec4 mvPosition = viewMatrix * vec4(at + q, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      varying vec3 vTone;
      void main() {
        gl_FragColor = vec4(vTone, 1.0);
        #include <fog_fragment>
      }`,
  });
  look.uniforms.time = time;

  const seeds = new Float32Array(n);
  const tones = new Float32Array(n * 3);
  const [color, also] = [new Color(w.color ?? f.color), new Color(f.also)];
  const g = new OctahedronGeometry(1, w.kind === 'snow' ? 1 : 0);
  const mesh = new InstancedMesh(g, look, n);
  const pose = new Object3D();
  for (let i = 0; i < n; i++) {
    const [a, out] = [rnd() * Math.PI * 2, Math.sqrt(rnd()) * w.radius];
    const [x, z] = [w.at[0] + Math.sin(a) * out, w.at[1] + Math.cos(a) * out];
    pose.position.set(x - f.way[0] / 2, f.from[0] + rnd() * (f.from[1] - f.from[0]), z - f.way[2] / 2);
    pose.scale.setScalar(strength(w, x, z) * (0.7 + rnd() * 0.6));
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
    seeds[i] = rnd();
    color.clone().lerp(also, i % 3 ? rnd() * 0.4 : 1).toArray(tones, i * 3);
  }
  g.setAttribute('seed', new InstancedBufferAttribute(seeds, 1));
  g.setAttribute('tone', new InstancedBufferAttribute(tones, 3));
  mesh.computeBoundingSphere();
  // Room for the way they go.
  mesh.boundingSphere!.radius += Math.hypot(...f.way) + 1;
  return mesh;
}

const BOW = ['#ff9d9d', '#ffc58f', '#fff0a0', '#a8e6b4', '#9fd0ff', '#c3aef5'];

/** Fades at its rims and into the haze at its feet. */
function rainbow([x, z]: readonly [number, number]): Mesh {
  const [inner, outer, around] = [40, 48, 40];
  const pos: number[] = [];
  const tint: number[] = [];
  const faces: number[] = [];
  const rows = BOW.length + 2;
  for (let i = 0; i <= around; i++) {
    const a = (i / around) * Math.PI;
    for (let k = 0; k < rows; k++) {
      const r = outer - ((outer - inner) * k) / (rows - 1);
      pos.push(Math.cos(a) * r, Math.sin(a) * r, 0);
      const c = new Color(BOW[clamp(k - 1, 0, BOW.length - 1)]);
      tint.push(c.r, c.g, c.b, k && k < rows - 1 ? 0.42 * Math.min(1, Math.sin(a) * 1.8) : 0);
      if (i && k) {
        const at = i * rows + k;
        faces.push(at - 1, at, at - rows, at - 1, at - rows, at - rows - 1);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(tint), 4));
  g.setIndex(faces);
  const mesh = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, side: 2 }));
  mesh.position.set(x, -3, z);
  mesh.rotation.y = Math.atan2(-x, -z);
  return mesh;
}

/** `time`: seconds since the start. `still`: nothing falls, but the rainbow stays. */
export function addWeather(scene: Scene, weather: readonly Weather[], time: { value: number }, o: { light: boolean; still: boolean }): void {
  for (const w of weather) {
    if (!o.still) scene.add(fall(w, time, o.light));
    if (w.rainbow) scene.add(rainbow(w.rainbow));
  }
}
