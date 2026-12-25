/** Moving water, drawn by the graphics card: the sea around the island, and the rivers. */
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  Mesh,
  RedFormat,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector3,
} from 'three';
import { inside, nearest, smooth } from '../geometry';
import type { CountryWorld, Vec2 } from '../types';
import type { Frame } from './ground';

const color = (hex: string) => new Color(hex);

/** How far each spot is from the coast, below 0 on land: what the shallows and the surf follow. */
function coastDistance(coast: readonly Vec2[], frame: Frame, px: number): DataTexture {
  const data = new Uint16Array(px * px);
  for (let j = 0; j < px; j++) {
    for (let i = 0; i < px; i++) {
      const p: Vec2 = [frame.x + ((i + 0.5) / px) * frame.size, frame.z + ((j + 0.5) / px) * frame.size];
      const { d } = nearest(p, coast, true);
      data[j * px + i] = DataUtils.toHalfFloat(inside(p, coast) ? -d : d);
    }
  }
  const t = new DataTexture(data, px, px, RedFormat, HalfFloatType);
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

const VERTEX = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  attribute vec3 flow;
  varying vec3 vFlow;
  varying vec2 vAt;
  void main() {
    vFlow = flow;
    vAt = (modelMatrix * vec4(position, 1.0)).xz;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const NOISE = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  uniform float time;
  varying vec3 vFlow;
  varying vec2 vAt;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.5); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }`;

/** `reach`: how far out from the coast the water's edge is. */
export function seaMesh(coast: readonly Vec2[], frame: Frame, reach: number, time: { value: number }, light: boolean): Mesh {
  const look = new ShaderMaterial({
    fog: true,
    defines: light ? {} : { SPARKLES: '' },
    uniforms: UniformsUtils.merge([UniformsLib.fog, {
      far: { value: null },
      frame: { value: new Vector3(frame.x, frame.z, frame.size) },
      reach: { value: reach },
      shallow: { value: color('#b4ece0') },
      mid: { value: color('#9adcea') },
      deep: { value: color('#86c4ee') },
    }]),
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      ${NOISE}
      uniform sampler2D far;
      uniform vec3 frame, shallow, mid, deep;
      uniform float reach;
      void main() {
        float d = texture2D(far, (vAt - frame.xy) / frame.z).r - reach;
        float seen = length(vAt - cameraPosition.xz);
        float wobble = noise(vAt * 0.5 + time * 0.12) - 0.5;
        vec3 c = mix(shallow, mid, smoothstep(0.5, 8.0, d + wobble * 2.0));
        c = mix(c, deep, smoothstep(9.0, 42.0, d + wobble * 6.0));
        // Broad soft bands of a second blue.
        c += 0.035 * smoothstep(0.5, 0.62, noise(vAt * vec2(0.07, 0.13) + time * 0.03)) * smoothstep(6.0, 14.0, d);
        // The surf breathes in and out; behind it, lines of foam roll in and fade.
        float edge = d + wobble * 0.7 + 0.22 * sin(time * 0.9 + vAt.x * 0.15 + vAt.y * 0.11);
        float foam = 1.0 - smoothstep(0.32, 0.5, edge);
        float line = fract(edge / 2.7 + time * 0.13);
        float torn = smoothstep(0.36, 0.5, noise(vAt * 0.8 - time * 0.05));
        foam = max(foam, smoothstep(0.0, 0.05, line) * (1.0 - smoothstep(0.08, 0.17, line)) * torn * (1.0 - smoothstep(2.0, 7.5, d)) * 0.85);
        // Little curved ripples, near enough to make out.
        float bend = noise(vAt * 0.35 + 7.0) * 5.0;
        float ripple = sin(vAt.y * 1.5 + bend + time * 0.35) * 0.5 + 0.5;
        float dash = smoothstep(0.64, 0.74, noise(vAt * vec2(0.42, 0.9) + vec2(time * 0.07, 3.0)));
        foam = max(foam, smoothstep(0.955, 0.985, ripple) * dash * 0.55 * (1.0 - smoothstep(35.0, 95.0, seen)));
        #ifdef SPARKLES
          vec2 cell = floor(vAt / 2.2);
          float pick = hash(cell);
          vec2 off = fract(vAt / 2.2) - 0.25 - 0.5 * vec2(hash(cell + 3.1), hash(cell + 8.7));
          float star = max(0.0, 1.0 - 14.0 * min(abs(off.x) + 3.5 * abs(off.y), abs(off.y) + 3.5 * abs(off.x)));
          foam = max(foam, star * step(0.8, pick) * pow(max(0.0, sin(time * 1.6 + pick * 90.0)), 8.0) * step(1.5, d));
        #endif
        gl_FragColor = vec4(mix(c, vec3(1.0), foam), 1.0);
        #include <fog_fragment>
      }`,
  });
  look.uniforms.time = time;
  look.uniforms.far.value = coastDistance(coast, frame, light ? 128 : 192);
  return new Mesh(new CircleGeometry(400, 48).rotateX(-Math.PI / 2), look);
}

/** `down(d)`: how high the beach is, d units out from the coast: rivers run down it to the sea. */
export function riverMesh(rivers: CountryWorld['ground']['rivers'], coast: readonly Vec2[], down: (d: number) => number, time: { value: number }): Mesh {
  const lines = rivers.map((r) => ({ line: smooth(r.points, false, 10), width: r.width }));
  const pos: number[] = [];
  const flow: number[] = [];
  const faces: number[] = [];
  const across = [-1, -0.4, 0.4, 1];
  lines.forEach(({ line, width }, k) => {
    let run = 0;
    line.forEach((p, i) => {
      const a = line[Math.max(0, i - 1)];
      const b = line[Math.min(line.length - 1, i + 1)];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [nx, nz] = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
      if (i) run += Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]);
      const start = pos.length / 3;
      for (const u of across) {
        const at: Vec2 = [p[0] + nx * u * width * 0.5, p[1] + nz * u * width * 0.5];
        const out = inside(at, coast) ? 0 : nearest(at, coast, true).d;
        // Rivers that meet lie one above the other, and have no foam where they join.
        const joins = lines.some((o, j) => j !== k && nearest(at, o.line, false).d < o.width / 2 + 0.7);
        pos.push(at[0], down(out) + 0.03 - k * 0.006, at[1]);
        flow.push(u, run + k * 37, joins || out > 0 ? 0 : 1);
      }
      if (!i) return;
      for (let u = 0; u < across.length - 1; u++) {
        const [q, r] = [start - across.length + u, start + u];
        faces.push(q, q + 1, r, q + 1, r + 1, r);
      }
    });
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('flow', new BufferAttribute(new Float32Array(flow), 3));
  g.setIndex(faces);
  const look = new ShaderMaterial({
    fog: true,
    side: 2,
    uniforms: UniformsUtils.merge([UniformsLib.fog, { shallow: { value: color('#b2e8e4') }, deep: { value: color('#8fd0ec') } }]),
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      ${NOISE}
      uniform vec3 shallow, deep;
      void main() {
        float side = abs(vFlow.x);
        float wobble = noise(vec2(vFlow.y * 0.9 - time * 0.5, vFlow.x * 2.0)) - 0.5;
        vec3 c = mix(deep, shallow, smoothstep(0.35, 0.95, side + wobble * 0.35));
        float foam = smoothstep(0.86, 0.9, side + wobble * 0.13) * vFlow.z * 0.85;
        // Long streaks carried by the stream.
        float streak = noise(vec2(vFlow.y * 0.55 - time * 0.75, vFlow.x * 6.0 + sin(vFlow.y * 0.4)));
        foam = max(foam, smoothstep(0.76, 0.82, streak) * 0.5 * (1.0 - smoothstep(0.6, 0.85, side)));
        gl_FragColor = vec4(mix(c, vec3(1.0), foam), 1.0);
        #include <fog_fragment>
      }`,
  });
  look.uniforms.time = time;
  return new Mesh(g, look);
}
