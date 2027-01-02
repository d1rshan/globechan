/**
 * The pastel 3D globe, drawn directly with three.js.
 *
 * Why not globe.gl any more: it raycast every country mesh on each mouse move and rebuilt
 * all ~240 polygon objects on every hover change, which is where the lag came from. Here
 * all land is ONE mesh (one draw call). Each country's colour and "lift" live in a tiny
 * state texture the GPU reads, so a highlight is a 4-number write, animated smoothly.
 * Picking is a ray-sphere hit plus a bounding-box filtered point-in-polygon test.
 *
 * Browser-only: import it dynamically from client code.
 */
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ColorManagement,
  DataTexture,
  FloatType,
  Group,
  InstancedMesh,
  LineSegments,
  LinearSRGBColorSpace,
  Matrix4,
  Mesh,
  NearestFilter,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  RGBAFormat,
  Raycaster,
  Scene,
  ShaderMaterial,
  Sphere,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { geoBounds, geoContains } from 'd3-geo';
import { COUNTRIES, type CountryMeta } from './countries';
import { loadSettings } from './settings';
import { LAND_TOP, R, toLatLng, toXYZ, type LandBuffers } from './globe-coords';
import { loadLand, type CountryFeature } from './globe-data';

// Colours are authored as sRGB hex and used as-is: no physically-based conversion.
ColorManagement.enabled = false;

export type { CountryFeature };
/** `muted`: greyed out, for countries outside a quiz's region. */
export type HighlightState = 'target' | 'selected' | 'correct' | 'wrong' | 'muted';

/** Space taken by the page's own UI at each edge of the globe's element, in px. */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface CountryHit {
  /** Country id (Natural Earth ADM0_A3), or null for open ocean. */
  id: string | null;
  lat: number;
  lng: number;
}

export const PALETTE = {
  oceanShallow: '#a9d6f0',
  oceanDeep: '#86c0e6',
  oceanRim: '#d7ecf8',
  halo: '#d4ebf8',
  /** Neighbouring countries get different soft pastels, like a toy globe. No oranges or
   *  reds, so the highlight colours below always stand out. */
  land: ['#cdeed5', '#e2edc8', '#e4e2f6', '#f1ebdc', '#d3ece9'],
  dot: '#ffffff',
  target: '#ff9a3d',
  selected: '#7f93ff',
  correct: '#3fcf8e',
  wrong: '#f0646e',
  muted: '#e9eaee',
};

const LIFT: Record<HighlightState | 'hover', number> = {
  target: 0.024,
  selected: 0.018,
  correct: 0.022,
  wrong: 0.01,
  muted: 0,
  hover: 0.009,
};

/** Taps within this many CSS pixels of a small country's centre select it. */
const SNAP_PX = 24;

/** Greedy map colouring: neighbours differ, and colours are used about equally often. */
function colorMap(nb: number[][], k: number): number[] {
  const out = new Array<number>(nb.length).fill(-1);
  const used = new Array<number>(k).fill(0);
  const order = nb.map((_, i) => i).sort((a, b) => nb[b].length - nb[a].length);
  for (const i of order) {
    const taken = new Set(nb[i].map((j) => out[j]));
    let best = -1;
    for (let c = 0; c < k; c++) if (!taken.has(c) && (best < 0 || used[c] < used[best])) best = c;
    if (best < 0) best = i % k;
    out[i] = best;
    used[best]++;
  }
  return out;
}

const toRad = (d: number) => (d * Math.PI) / 180;
function angularDistDeg(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const a =
    Math.sin(toRad(lat1)) * Math.sin(toRad(lat2)) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return (Math.acos(Math.max(-1, Math.min(1, a))) * 180) / Math.PI;
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t: number) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

interface Marker {
  lat: number;
  lng: number;
  color: string;
  kind?: 'hop';
}
interface MarkerTravel {
  from: { lat: number; lng: number };
  start?: number;
}
interface Arc {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
}
interface Tween {
  from: { lat: number; lng: number; altitude: number };
  dLng: number;
  to: { lat: number; lng: number; altitude: number };
  hop: number;
  start: number;
  ms: number;
  ease: (t: number) => number;
}
interface Burst {
  mesh: Mesh;
  start: number;
  ms: number;
}
interface Float {
  el: HTMLElement;
  pos: Vector3;
  until: number;
}

// --- shaders -----------------------------------------------------------------

const LIGHT = /* glsl */ `const vec3 L = normalize(vec3(-0.45, 0.6, 0.75));`;

const oceanShader = {
  vertexShader: /* glsl */ `
    varying vec3 vN; varying vec3 vV;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal);
      vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uShallow; uniform vec3 uDeep; uniform vec3 uRim;
    varying vec3 vN; varying vec3 vV;
    ${LIGHT}
    void main() {
      vec3 n = normalize(vN); vec3 v = normalize(vV);
      float ndl = dot(n, L);
      // Soft, even shading: no shiny highlight spot, just a gentle edge glow.
      vec3 col = mix(uDeep, uShallow, smoothstep(-0.6, 0.9, ndl));
      float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0);
      col = mix(col, uRim, fr * 0.45);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

const haloShader = {
  vertexShader: /* glsl */ `
    varying vec3 vN;
    void main() {
      vN = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uColor; varying vec3 vN;
    void main() {
      // Back faces of a bigger shell: strongest right at the globe's edge, fading outward.
      float i = pow(clamp(-normalize(vN).z * 2.1, 0.0, 1.0), 2.2);
      gl_FragColor = vec4(uColor, i * 0.7);
    }`,
};

const STATE_LOOKUP = /* glsl */ `
  uniform sampler2D uState; uniform float uN;
  attribute float country;
  vec4 stateOf() { return texture2D(uState, vec2((country + 0.5) / uN, 0.5)); }`;

const landShader = {
  vertexShader: /* glsl */ `
    ${STATE_LOOKUP}
    varying vec3 vColor; varying float vSide; varying vec3 vN; varying vec3 vV;
    void main() {
      vec4 st = stateOf();
      float top = step(${R.toFixed(1)}, length(position));
      vec3 p = position * (1.0 + top * st.a);
      vColor = st.rgb;
      vSide = 1.0 - smoothstep(0.35, 0.8, dot(normalize(normal), normalize(position)));
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vN = normalize(normalMatrix * normal);
      vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vColor; varying float vSide; varying vec3 vN; varying vec3 vV;
    ${LIGHT}
    void main() {
      vec3 n = normalize(vN); vec3 v = normalize(vV);
      vec3 col = vColor * (0.8 + 0.2 * dot(n, L));
      col *= mix(1.0, 0.8, vSide);
      col = mix(col, vec3(1.0), pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0) * 0.12);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

const borderShader = {
  vertexShader: /* glsl */ `
    ${STATE_LOOKUP}
    void main() {
      vec4 st = stateOf();
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position * (1.0 + st.a), 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform float uOpacity;
    void main() { gl_FragColor = vec4(1.0, 1.0, 1.0, uOpacity); }`,
};

const dotShader = {
  vertexShader: /* glsl */ `
    varying vec3 vN; varying vec3 vC; varying vec3 vV;
    void main() {
      vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
      vC = instanceColor;
      vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vN; varying vec3 vC; varying vec3 vV;
    ${LIGHT}
    void main() {
      vec3 n = normalize(vN);
      vec3 col = vC * (0.85 + 0.15 * dot(n, L));
      gl_FragColor = vec4(col, 1.0);
    }`,
};

const ringShader = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      float a = 0.0;
      for (int k = 0; k < 3; k++) {
        float t = fract(uTime * 0.55 + float(k) / 3.0);
        a += (1.0 - t) * smoothstep(0.07, 0.0, abs(d - t));
      }
      gl_FragColor = vec4(uColor, clamp(a, 0.0, 1.0) * 0.95);
    }`,
};

const arcShader = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform float uTime; uniform vec3 uA; uniform vec3 uB; varying vec2 vUv;
    void main() {
      float dash = step(0.42, fract(vUv.x * 14.0 - uTime * 1.4));
      vec3 col = mix(uA, uB, vUv.x);
      float reveal = smoothstep(0.0, 0.02, clamp(uTime * 0.9, 0.0, 1.2) - vUv.x);
      gl_FragColor = vec4(col, dash * reveal);
    }`,
};

/** One-shot ripple: a ring that grows and fades, with a soft glow inside it. */
const burstShader = {
  vertexShader: ringShader.vertexShader,
  fragmentShader: /* glsl */ `
    uniform float uT; uniform vec3 uColor; varying vec2 vUv;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      float r = 0.15 + 0.85 * (1.0 - pow(1.0 - uT, 3.0));
      float fade = 1.0 - uT;
      float ring = smoothstep(0.09, 0.0, abs(d - r));
      float glow = 0.35 * (1.0 - smoothstep(0.0, r, d)) * step(d, r);
      gl_FragColor = vec4(mix(uColor, vec3(1.0), ring * 0.25), clamp((ring + glow) * fade, 0.0, 1.0));
    }`,
};

// --- the globe -----------------------------------------------------------------

export class GameGlobe {
  readonly features: CountryFeature[];
  readonly featureById: Map<string, CountryFeature>;

  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(40, 1, 1, 4000);
  private controls: OrbitControls;
  private root = new Group();
  private canvas: HTMLCanvasElement;
  private markerLayer: HTMLDivElement;

  private n: number;
  private indexById = new Map<string, number>();
  private bounds: [[number, number], [number, number]][];
  private baseColor: Float32Array;
  private cur: Float32Array;
  private tgt: Float32Array;
  private stateTex: DataTexture;
  private states = new Map<string, HighlightState>();
  private stateColors: Partial<Record<HighlightState, string>> = {};
  private hoverId: string | null = null;
  private picking = false;
  private clickHandler: ((hit: CountryHit) => void) | null = null;

  private small: CountryMeta[];
  private dots: InstancedMesh;
  private rings: Mesh[] = [];
  private arcs: Mesh[] = [];
  private routeDots: InstancedMesh | null = null;
  private markers: (Marker & { el: HTMLElement; pos: Vector3; travel?: MarkerTravel })[] = [];
  private flagPosts: { post: Group & { dispose(): void }; spacing: number }[] = [];
  private bursts: Burst[] = [];
  private floats: Float[] = [];
  private ringMat: ShaderMaterial;

  private tween: Tween | null = null;
  private borders: LineSegments;
  /** Where "re-center" goes: the last place the game flew the camera to.
   *  A NaN altitude means "the whole-globe overview", recomputed for the current screen. */
  private home = { lat: 20, lng: 10, altitude: NaN };
  /** Camera distance at which the whole globe fits the visible area (see resize()). */
  private fitDist = R * 3.5;
  /** How much narrower the visible area is than a typical desktop view (>= 1). */
  private narrowness = 1;
  /** The player's "Idle spin" setting. */
  private spinAllowed = true;
  /** Set by the game: true between rounds (intro, results), when the globe may spin. */
  private idleMode = true;
  /** Any touch, drag, zoom or flight pauses the idle spin until this time. */
  private resumeAt = 0;
  private introStart = -1;
  private time = 0;
  private last = 0;
  private lastDist = 0;
  private dirty = true;
  private raf = 0;
  private ro: ResizeObserver;
  private down: { x: number; y: number; t: number } | null = null;
  private hoverQueued: PointerEvent | null = null;
  private size = { w: 1, h: 1 };
  private insets: Insets = { top: 64, right: 0, bottom: 0, left: 0 };
  /** Where the globe's centre sits relative to the screen centre (px), and where it is heading. */
  private offset = { x: 0, y: 0 };
  private offsetTarget = { x: 0, y: 0 };
  private raycaster = new Raycaster();
  private tmp = new Vector3();

  private constructor(
    private el: HTMLElement,
    features: CountryFeature[],
    colorIdx: number[],
    land: LandBuffers
  ) {
    this.features = features;
    this.featureById = new Map(features.map((f) => [f.properties.id, f]));
    features.forEach((f, i) => this.indexById.set(f.properties.id, i));
    this.bounds = features.map((f) => geoBounds(f) as [[number, number], [number, number]]);
    this.n = features.length;
    this.small = COUNTRIES.filter((c) => c.small && this.featureById.has(c.id));

    // Renderer: transparent so the page's pastel sky shows through.
    const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = LinearSRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    this.renderer = renderer;
    this.canvas = renderer.domElement;
    this.canvas.className = 'globe-canvas';
    el.appendChild(this.canvas);
    this.markerLayer = document.createElement('div');
    this.markerLayer.className = 'globe-markers';
    el.appendChild(this.markerLayer);

    this.scene.add(this.root);

    // Sea.
    const ocean = new Mesh(
      new SphereGeometry(R, 128, 96),
      new ShaderMaterial({
        ...oceanShader,
        uniforms: {
          uShallow: { value: new Color(PALETTE.oceanShallow) },
          uDeep: { value: new Color(PALETTE.oceanDeep) },
          uRim: { value: new Color(PALETTE.oceanRim) },
        },
      })
    );
    this.root.add(ocean);

    // Soft pastel halo.
    const halo = new Mesh(
      new SphereGeometry(R * 1.14, 64, 48),
      new ShaderMaterial({
        ...haloShader,
        side: BackSide,
        transparent: true,
        depthWrite: false,
        uniforms: { uColor: { value: new Color(PALETTE.halo) } },
      })
    );
    this.root.add(halo);

    // Per-country state: rgb = colour, a = lift. Animated on the CPU, read on the GPU.
    this.baseColor = new Float32Array(this.n * 3);
    this.cur = new Float32Array(this.n * 4);
    this.tgt = new Float32Array(this.n * 4);
    const c = new Color();
    for (let i = 0; i < this.n; i++) {
      c.set(PALETTE.land[colorIdx[i] ?? i % PALETTE.land.length]);
      this.baseColor.set([c.r, c.g, c.b], i * 3);
      this.cur.set([c.r, c.g, c.b, 0], i * 4);
      this.tgt.set([c.r, c.g, c.b, 0], i * 4);
    }
    this.stateTex = new DataTexture(this.cur, this.n, 1, RGBAFormat, FloatType);
    this.stateTex.magFilter = this.stateTex.minFilter = NearestFilter;
    this.stateTex.needsUpdate = true;
    const stateUniforms = { uState: { value: this.stateTex }, uN: { value: this.n } };

    const landGeo = new BufferGeometry();
    landGeo.setAttribute('position', new BufferAttribute(land.position, 3));
    landGeo.setAttribute('normal', new BufferAttribute(land.normal, 3));
    landGeo.setAttribute('country', new BufferAttribute(land.country, 1));
    landGeo.setIndex(new BufferAttribute(land.index, 1));
    landGeo.boundingSphere = new Sphere(new Vector3(), R * 1.1);
    this.root.add(new Mesh(landGeo, new ShaderMaterial({ ...landShader, uniforms: stateUniforms })));

    const lineGeo = new BufferGeometry();
    lineGeo.setAttribute('position', new BufferAttribute(land.linePosition, 3));
    lineGeo.setAttribute('country', new BufferAttribute(land.lineCountry, 1));
    lineGeo.boundingSphere = new Sphere(new Vector3(), R * 1.1);
    this.borders = new LineSegments(
      lineGeo,
      new ShaderMaterial({
        ...borderShader,
        transparent: true,
        depthWrite: false,
        uniforms: { ...stateUniforms, uOpacity: { value: 0.85 } },
      })
    );
    this.root.add(this.borders);

    // Dots: enlarged tap targets for small countries. Tapping near one works even when
    // the player has hidden them in settings.
    this.dots = new InstancedMesh(new SphereGeometry(1, 18, 12), new ShaderMaterial(dotShader), this.small.length);
    this.small.forEach((_, i) => this.dots.setColorAt(i, c.set(PALETTE.dot)));
    this.dots.frustumCulled = false;
    this.root.add(this.dots);
    // Apply saved settings before the first frame, so hidden dots never flash on load.
    const saved = loadSettings();
    this.dots.visible = saved.dots;
    this.borders.visible = saved.borders;
    this.spinAllowed = saved.spin;

    this.ringMat = new ShaderMaterial({
      ...ringShader,
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uColor: { value: new Color(PALETTE.target) } },
    });

    // Camera + smooth, damped controls.
    this.scene.add(this.camera);
    const controls = new OrbitControls(this.camera, this.canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.enablePan = false;
    // Close enough to tap tiny countries, but never so close the globe stops reading as a globe.
    controls.minDistance = R * 1.45;
    controls.maxDistance = R * 4.2;
    controls.zoomSpeed = 0.8;
    controls.autoRotate = false; // driven by the frame loop, see loop()
    controls.autoRotateSpeed = 0.6;
    controls.addEventListener('start', () => {
      this.tween = null;
      this.pauseSpin();
    });
    controls.addEventListener('end', () => this.pauseSpin());
    controls.addEventListener('change', () => (this.dirty = true));
    this.controls = controls;

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(el);
    this.resize();
    // Start on the whole-globe overview, sized so it fits this screen.
    this.setCamera(this.home.lat, this.home.lng, this.overviewAltitude());
    this.bindPointer();
    this.recomputeTargets();
    this.updateDots();

    this.introStart = performance.now();
    this.root.scale.setScalar(0.6);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  static async create(el: HTMLElement): Promise<GameGlobe> {
    // Usually already on its way: globe-boot.ts starts it before this chunk loads.
    const { features, neighbors, land } = await loadLand();
    return new GameGlobe(el, features, colorMap(neighbors, PALETTE.land.length), land);
  }

  // --- frame loop ------------------------------------------------------------

  private loop = (now: number): void => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (document.hidden || this.paused) return;
    this.time += dt;
    let active = false;

    if (this.introStart >= 0) {
      const t = clamp((now - this.introStart) / 1100, 0, 1);
      this.root.scale.setScalar(0.6 + 0.4 * easeOutBack(t));
      if (t >= 1) this.introStart = -1;
      active = true;
    }

    // Idle spin: only between rounds, only if the player allows it, and never while
    // they are touching the globe or within a few seconds of their last interaction.
    this.controls.autoRotate = this.idleMode && this.spinAllowed && now >= this.resumeAt && !this.tween && !this.down;

    if (this.tween) {
      this.stepTween(now);
      active = true;
    } else {
      const dist = this.camera.position.length();
      this.controls.rotateSpeed = clamp(((dist - R) / R) * 0.42, 0.07, 0.85);
      if (this.controls.update(dt)) active = true;
    }

    const dist = this.camera.position.length();
    if (Math.abs(dist - this.lastDist) > 0.01) {
      this.lastDist = dist;
      this.updateDots();
      for (const r of this.rings) r.scale.setScalar(this.ringSize());
    }

    if (this.stepOffset(dt)) active = true;
    if (this.stepStates(dt)) active = true;
    if (this.rings.length || this.arcs.length) {
      this.ringMat.uniforms.uTime.value = this.time;
      for (const a of this.arcs) (a.material as ShaderMaterial).uniforms.uTime.value += dt;
      active = true;
    }
    if (this.bursts.length) {
      this.stepBursts(now);
      active = true;
    }
    if (this.floats.length) {
      this.placeFloats(now);
      active = true;
    }
    if (this.markers.length && (active || this.dirty || this.markers.some(m => m.travel))) this.placeMarkers(now);
    if (this.flagPosts.length && (active || this.dirty)) this.placeFlagPosts();

    if (active || this.dirty) {
      this.renderer.render(this.scene, this.camera);
      this.dirty = false;
    }
  };

  /** Eases each country's colour and lift toward its target. Returns true while moving. */
  private stepStates(dt: number): boolean {
    const k = 1 - Math.exp(-dt * 14);
    let moving = false;
    // Highlighted target countries bob gently so they read as "pick me".
    const bob = 0.005 * Math.sin(this.time * 3.2);
    for (const [id, s] of this.states) {
      if (s !== 'target') continue;
      const i = this.indexById.get(id);
      if (i !== undefined) this.tgt[i * 4 + 3] = LIFT.target + bob;
    }
    for (let j = 0; j < this.cur.length; j++) {
      const d = this.tgt[j] - this.cur[j];
      if (Math.abs(d) > 1e-4) {
        this.cur[j] += d * k;
        moving = true;
      } else if (d !== 0) {
        this.cur[j] = this.tgt[j];
        moving = true;
      }
    }
    if (moving) {
      this.stateTex.needsUpdate = true;
      this.updateDots();
    }
    return moving;
  }

  // --- appearance ------------------------------------------------------------

  private recomputeTargets(): void {
    const c = new Color();
    for (let i = 0; i < this.n; i++) {
      const id = this.features[i].properties.id;
      const s = this.states.get(id);
      let lift = 0;
      if (s) {
        c.set(this.stateColors[s] ?? PALETTE[s]);
        lift = LIFT[s];
      } else {
        c.setRGB(this.baseColor[i * 3], this.baseColor[i * 3 + 1], this.baseColor[i * 3 + 2]);
        if (this.picking && id === this.hoverId) {
          c.lerp(new Color(PALETTE.selected), 0.35);
          lift = LIFT.hover;
        }
      }
      this.tgt.set([c.r, c.g, c.b, lift], i * 4);
    }
    const dc = new Color();
    this.small.forEach((m, i) => {
      const s = this.states.get(m.id);
      if (s) dc.set(this.stateColors[s] ?? PALETTE[s]);
      else if (this.picking && m.id === this.hoverId) dc.set(PALETTE.selected);
      else dc.set(PALETTE.dot);
      this.dots.setColorAt(i, dc);
    });
    if (this.dots.instanceColor) this.dots.instanceColor.needsUpdate = true;
    this.dirty = true;
  }

  private dotScale(): number {
    return clamp((this.camera.position.length() - R) * 0.0085, 0.22, 2.1);
  }
  private ringSize(): number {
    return clamp((this.camera.position.length() - R) * 0.11, 4, 26);
  }

  private updateDots(): void {
    const s = this.dotScale();
    const m = new Matrix4();
    const q = new Quaternion();
    const scl = new Vector3(s, s, s);
    this.small.forEach((c, i) => {
      const idx = this.indexById.get(c.id);
      const lift = idx === undefined ? 0 : this.cur[idx * 4 + 3];
      const [x, y, z] = toXYZ(c.lat, c.lng, LAND_TOP * (1 + lift) + s * 0.35);
      m.compose(this.tmp.set(x, y, z), q, scl);
      this.dots.setMatrixAt(i, m);
    });
    this.dots.instanceMatrix.needsUpdate = true;
  }

  private placeMarkers(now: number): void {
    const { w, h } = this.size;
    const camDir = this.camera.position.clone().normalize();
    for (const m of this.markers) {
      let point = m.pos;
      if (m.travel) {
        m.travel.start ??= now;
        const t = clamp((now - m.travel.start) / 420, 0, 1);
        const from = new Vector3(...toXYZ(m.travel.from.lat, m.travel.from.lng, 1));
        const to = m.pos.clone().normalize();
        const angle = from.angleTo(to);
        const lift = hopLift(angle);
        point = slerp(from, to, angle, t).multiplyScalar(m.pos.length() + Math.sin(Math.PI * t) * lift);
        if (t === 1) m.travel = undefined;
      }
      const facing = point.clone().normalize().dot(camDir);
      const v = point.clone().multiplyScalar(this.root.scale.x).project(this.camera);
      m.el.style.transform = `translate3d(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px, 0)`;
      m.el.style.opacity = facing > 0.08 ? '1' : '0';
    }
  }

  /**
   * The part of the screen the globe may use, as distances from each edge in px: the game
   * page measures its header and answer card and passes them in (see globe-boot.ts).
   * The globe centres itself in what is left, and slides there smoothly when it changes
   * (a new card, the phone keyboard opening).
   */
  setInsets(insets: Insets): void {
    const same = (Object.keys(insets) as (keyof Insets)[]).every((k) => Math.abs(insets[k] - this.insets[k]) < 1);
    if (same) return;
    // An overview stays an overview: if the camera sits at the whole-globe distance,
    // keep it there for the new space.
    const wasOverview =
      !this.tween && Number.isNaN(this.home.altitude) && Math.abs(this.camera.position.length() - this.overviewDist()) < R * 0.05;
    this.insets = { ...insets };
    this.resize();
    // Mid-flight to an overview (results): land at the overview for the new space.
    if (this.tween && Number.isNaN(this.home.altitude)) this.tween.to.altitude = this.overviewAltitude();
    if (wasOverview) {
      const pov = this.pointOfView();
      this.flyTo(pov.lat, pov.lng, this.overviewAltitude(), 450, false, 'out');
    }
  }

  private overviewDist(): number {
    return R * (1 + this.overviewAltitude());
  }

  private resize(): void {
    const r = this.el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const first = this.size.w === 1;
    this.size = { w: r.width, h: r.height };
    this.renderer.setSize(r.width, r.height, false);
    const w = r.width;
    const h = r.height;
    this.camera.aspect = w / h;
    // Centre the globe in the band the header and the card leave free.
    const { top, right, bottom, left } = this.insets;
    const bandW = Math.max(120, w - left - right);
    const bandH = Math.max(120, h - top - bottom);
    this.offsetTarget = { x: Math.round(left + bandW / 2 - w / 2), y: Math.round(top + bandH / 2 - h / 2) };
    if (first) this.offset = { ...this.offsetTarget };
    this.applyOffset();

    // Distance at which the whole globe fits that band, with a small margin. The FOV is
    // vertical, so on a tall, narrow phone the width is usually the limit.
    const tanHalf = Math.tan(((this.camera.fov / 2) * Math.PI) / 180);
    const k = (Math.min(bandW, bandH) / 2) * tanHalf / (h / 2); // tan of the usable half-angle
    const margin = 1.04;
    this.fitDist = R / Math.sin(Math.atan(k / margin));
    this.controls.maxDistance = Math.max(R * 4.2, this.fitDist * 1.02);
    // A desktop-sized view has k of about 0.3; smaller bands pull country framings back.
    this.narrowness = clamp(0.3 / k, 1, 1.8);
    this.dirty = true;
  }

  private applyOffset(): void {
    const { w, h } = this.size;
    this.camera.setViewOffset(w, h, -this.offset.x, -this.offset.y, w, h);
    this.camera.updateProjectionMatrix();
  }

  /** Eases the globe toward the centre of its band. Returns true while moving. */
  private stepOffset(dt: number): boolean {
    const dx = this.offsetTarget.x - this.offset.x;
    const dy = this.offsetTarget.y - this.offset.y;
    if (!dx && !dy) return false;
    const k = 1 - Math.exp(-dt * 12);
    this.offset.x = Math.abs(dx) < 0.5 ? this.offsetTarget.x : this.offset.x + dx * k;
    this.offset.y = Math.abs(dy) < 0.5 ? this.offsetTarget.y : this.offset.y + dy * k;
    this.applyOffset();
    return true;
  }

  /** Altitude (in globe radii above the surface) at which the whole globe is visible. */
  fitAltitude(): number {
    return this.fitDist / R - 1;
  }

  /** Altitude for whole-globe views: never closer than `min`, and always fits the screen. */
  overviewAltitude(min = 2.4): number {
    return Math.max(min, this.fitAltitude());
  }

  /** Scale a country-framing altitude so a narrow (phone) view shows as much as a desktop one. */
  frameScale(): number {
    return this.narrowness;
  }

  // --- camera ----------------------------------------------------------------

  private setCamera(lat: number, lng: number, altitude: number): void {
    const [x, y, z] = toXYZ(clamp(lat, -85, 85), lng, R * (1 + altitude));
    this.camera.position.set(x, y, z);
    this.camera.lookAt(0, 0, 0);
  }

  pointOfView(): { lat: number; lng: number; altitude: number } {
    const p = this.camera.position;
    return { ...toLatLng(p.x, p.y, p.z), altitude: p.length() / R - 1 };
  }

  /** `ease: 'out'` starts at full speed: smoother when one flight interrupts another (Name It). */
  flyTo(lat: number, lng: number, altitude: number, ms = 1200, setHome = true, ease: 'inOut' | 'out' = 'inOut'): void {
    if (setHome) this.home = { lat, lng, altitude };
    this.pauseSpin();
    const from = this.pointOfView();
    let dLng = lng - from.lng;
    if (dLng > 180) dLng -= 360;
    if (dLng < -180) dLng += 360;
    const ang = angularDistDeg(from.lat, from.lng, lat, lng);
    this.tween = {
      from,
      dLng,
      to: { lat, lng, altitude },
      // Far hops pull back a little mid-flight, which feels smoother than a flat slide.
      hop: clamp((ang - 30) / 150, 0, 1) * 0.6,
      start: performance.now(),
      ms,
      ease: ease === 'out' ? easeOut : easeInOut,
    };
  }

  private stepTween(now: number): void {
    const tw = this.tween!;
    const t = clamp((now - tw.start) / tw.ms, 0, 1);
    const e = tw.ease(t);
    const lat = tw.from.lat + (tw.to.lat - tw.from.lat) * e;
    const lng = tw.from.lng + tw.dLng * e;
    const alt = tw.from.altitude + (tw.to.altitude - tw.from.altitude) * e + tw.hop * Math.sin(Math.PI * e);
    this.setCamera(lat, lng, alt);
    if (t >= 1) {
      this.tween = null;
      this.controls.update();
    }
  }

  /** Fly to a whole-globe view; "re-center" then returns to the overview for the current screen size. */
  flyToOverview(lat: number, lng: number, ms = 1200): void {
    this.flyTo(lat, lng, this.overviewAltitude(), ms, false);
    this.home = { lat, lng, altitude: NaN };
  }

  /**
   * Stops drawing while something covers the globe (the passport sheet): an idle spin under a
   * dialog redraws the globe, and re-blurs it, every frame for nothing.
   */
  setPaused(on: boolean): void {
    this.paused = on;
    this.dirty = true;
  }
  private paused = false;

  /** The game says whether it is between rounds (the globe may idle-spin) or in one (never spins). */
  setIdle(on: boolean): void {
    this.idleMode = on;
    this.dirty = true;
  }

  /** Pause the idle spin; it resumes by itself after a few quiet seconds. */
  private pauseSpin(ms = 3000): void {
    this.resumeAt = performance.now() + ms;
  }

  // --- player settings & buttons -------------------------------------------------

  /** Zoom by a factor of the camera's distance (< 1 zooms in), within the allowed range. */
  zoomBy(factor: number): void {
    const pov = this.pointOfView();
    const target = this.tween?.to ?? pov;
    const dist = clamp(R * (1 + target.altitude) * factor, this.controls.minDistance, this.controls.maxDistance);
    const from = this.tween ? target : pov;
    this.flyTo(from.lat, from.lng, dist / R - 1, 380, false);
  }

  /** Fly back to the current round's view (or the starting view). */
  recenter(): void {
    const alt = Number.isNaN(this.home.altitude) ? this.overviewAltitude() : this.home.altitude;
    this.flyTo(this.home.lat, this.home.lng, alt, 900, false);
  }

  setDotsVisible(on: boolean): void {
    this.dots.visible = on;
    this.dirty = true;
  }

  setBordersVisible(on: boolean): void {
    this.borders.visible = on;
    this.dirty = true;
  }

  setSpinAllowed(on: boolean): void {
    this.spinAllowed = on;
    this.dirty = true;
  }

  // --- public API --------------------------------------------------------------

  /** Override highlight colors for a single game without changing the shared palette. */
  setStateColors(colors: Partial<Record<HighlightState, string>>): void {
    this.stateColors = { ...colors };
    this.recomputeTargets();
  }

  setStates(states: Record<string, HighlightState>): void {
    this.states = new Map(Object.entries(states));
    this.recomputeTargets();
  }

  /** Pulsing rings, used so small highlighted countries cannot be missed. */
  setRings(points: { lat: number; lng: number }[]): void {
    for (const r of this.rings) {
      this.root.remove(r);
      r.geometry.dispose();
    }
    this.rings = points.map((p) => {
      const mesh = new Mesh(new PlaneGeometry(2, 2), this.ringMat);
      const [x, y, z] = toXYZ(p.lat, p.lng, LAND_TOP + 0.6);
      mesh.position.set(x, y, z);
      mesh.lookAt(x * 2, y * 2, z * 2);
      mesh.scale.setScalar(this.ringSize());
      mesh.renderOrder = 2;
      this.root.add(mesh);
      return mesh;
    });
    this.dirty = true;
  }

  setMarkers(markers: Marker[], from?: MarkerTravel['from']): void {
    this.markerLayer.replaceChildren();
    this.markers = markers.map((m) => {
      const el = document.createElement('div');
      el.className = m.kind === 'hop' ? 'globe-marker globe-marker-hop' : 'globe-marker';
      el.style.setProperty('--c', m.color);
      el.innerHTML = '<span></span>';
      this.markerLayer.appendChild(el);
      const [x, y, z] = toXYZ(m.lat, m.lng, LAND_TOP + 0.3);
      const travel = from && m.kind === 'hop' && !matchMedia('(prefers-reduced-motion: reduce)').matches
        ? { from }
        : undefined;
      return { ...m, el, pos: new Vector3(x, y, z), travel };
    });
    this.dirty = true;
  }

  /** Screen coordinates within the globe for a raised, solved country. */
  flagPoint(lat: number, lng: number): { x: number; y: number } | null {
    this.tmp.set(...toXYZ(lat, lng, LAND_TOP * (1 + LIFT.correct)));
    return this.projectFlag(this.tmp);
  }

  addFlagPost(lat: number, lng: number, post: Group & { dispose(): void }): void {
    post.position.set(...toXYZ(lat, lng, LAND_TOP * (1 + LIFT.correct)));
    // Local Y follows the surface normal and X points east.
    post.rotation.set(Math.PI / 2 - lat * Math.PI / 180, lng * Math.PI / 180, 0, 'YXZ');
    // Reserve space for newer solves in globe units. Screen-space overlap changes
    // on every drag and used to make older flags blink in and out.
    let nearest: Vector3 | undefined;
    let gap = 24;
    for (const older of this.flagPosts) {
      const distance = older.post.position.distanceTo(post.position);
      older.spacing = Math.min(older.spacing, distance);
      if (distance < gap) {
        nearest = older.post.position;
        gap = distance;
      }
    }
    // Fly the cloth away from a nearby pole. Decide once at planting so
    // the flag never flips sides while the player moves the camera.
    if (nearest && nearest.dot(new Vector3(1, 0, 0).applyQuaternion(post.quaternion)) > 0) {
      post.rotateY(Math.PI);
    }
    this.flagPosts.push({ post, spacing: Infinity });
    this.root.add(post);
    this.dirty = true;
  }

  clearFlagPosts(): void {
    for (const { post } of this.flagPosts) {
      this.root.remove(post);
      post.dispose();
    }
    this.flagPosts = [];
    this.dirty = true;
  }

  private projectFlag(position: Vector3): { x: number; y: number } | null {
    const v = this.flagProjection.copy(position).multiplyScalar(this.root.scale.x);
    // Only steer an incoming flight toward a visible landing point.
    if (v.dot(this.camera.position) <= v.lengthSq()) return null;
    v.project(this.camera);
    if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
    return { x: (v.x + 1) * this.size.w / 2, y: (1 - v.y) * this.size.h / 2 };
  }

  private readonly flagProjection = new Vector3();

  private placeFlagPosts(): void {
    // Leave clipping to the depth buffer. Even with the base behind the
    // horizon or outside the viewport, the cloth can still be in sight.
    this.camera.updateMatrixWorld();
    const pixelAngle = 2 * Math.tan(this.camera.fov * Math.PI / 360) / this.size.h;
    for (const { post, spacing } of this.flagPosts) {
      const depth = -this.flagProjection.copy(post.position).applyMatrix4(this.camera.matrixWorldInverse).z;
      const size = Math.min(12, depth * pixelAngle * 13);
      // A crowded post keeps a readable minimum and grows as we zoom in.
      post.scale.setScalar(clamp(spacing / 3.6, size * 0.45, size));
    }
  }

  setArcs(arcs: Arc[]): void {
    for (const a of this.arcs) {
      this.root.remove(a);
      a.geometry.dispose();
      (a.material as ShaderMaterial).dispose();
    }
    this.arcs = arcs.map((a) => {
      const s = new Vector3(...toXYZ(a.startLat, a.startLng, 1));
      const e = new Vector3(...toXYZ(a.endLat, a.endLng, 1));
      const ang = s.angleTo(e);
      const height = R * (0.04 + 0.32 * (ang / Math.PI));
      const pts: Vector3[] = [];
      const steps = 48;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        // Spherical interpolation along the great circle, lifted in a smooth hump.
        const p = slerp(s, e, ang, t).multiplyScalar(LAND_TOP + Math.sin(Math.PI * t) * height + 0.4);
        pts.push(p);
      }
      const geo = new TubeGeometry(new CatmullRomCurve3(pts), 96, 0.55, 8, false);
      const mesh = new Mesh(
        geo,
        new ShaderMaterial({
          ...arcShader,
          transparent: true,
          depthWrite: false,
          uniforms: {
            uTime: { value: 0 },
            uA: { value: new Color(PALETTE.selected) },
            uB: { value: new Color(PALETTE.target) },
          },
        })
      );
      this.root.add(mesh);
      return mesh;
    });
    this.dirty = true;
  }

  /** A trail of raised cream dots. Geometry depth hides the back of the route behind the globe. */
  setRouteDots(arcs: Arc[]): void {
    if (this.routeDots) {
      this.root.remove(this.routeDots);
      this.routeDots.geometry.dispose();
      (this.routeDots.material as ShaderMaterial).dispose();
      this.routeDots.dispose();
      this.routeDots = null;
    }

    const beads = arcs.flatMap(arc => {
      const from = new Vector3(...toXYZ(arc.startLat, arc.startLng, 1));
      const to = new Vector3(...toXYZ(arc.endLat, arc.endLng, 1));
      const angle = from.angleTo(to);
      const distance = angle * LAND_TOP;
      const count = Math.max(1, Math.round(distance / 3.7));
      const radius = clamp(distance / count * 0.31, 0.65, 1.35);
      return Array.from({ length: count }, (_, i) => {
        const t = (i + 0.5) / count;
        const center = slerp(from, to, angle, t)
          .multiplyScalar(LAND_TOP + 0.6 + Math.sin(Math.PI * t) * hopLift(angle));
        return { center, radius };
      });
    });

    if (beads.length) {
      // A single draw call keeps long trails cheap to render while dragging the globe.
      const dots = new InstancedMesh(new SphereGeometry(1, 12, 8), new ShaderMaterial(dotShader), beads.length);
      dots.name = 'border-hop-trail';
      const matrix = new Matrix4();
      const cream = new Color('#fffdf0');
      beads.forEach(({ center, radius }, i) => {
        dots.setMatrixAt(i, matrix.makeScale(radius, radius, radius).setPosition(center));
        dots.setColorAt(i, cream);
      });
      this.routeDots = dots;
      this.root.add(dots);
    }
    this.dirty = true;
  }

  /** A quick celebratory pop: the country flashes bright and jumps up, then settles. */
  pop(id: string): void {
    const i = this.indexById.get(id);
    if (i === undefined) return;
    for (let k = 0; k < 3; k++) this.cur[i * 4 + k] += (1 - this.cur[i * 4 + k]) * 0.75;
    this.cur[i * 4 + 3] = 0.085;
    this.stateTex.needsUpdate = true;
    this.dirty = true;
  }

  /** A one-off ripple on the globe's surface. */
  burst(lat: number, lng: number, color: string = PALETTE.correct, scale = 1.6, ms = 900): void {
    const mesh = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        ...burstShader,
        transparent: true,
        depthWrite: false,
        uniforms: { uT: { value: 0 }, uColor: { value: new Color(color) } },
      })
    );
    const [x, y, z] = toXYZ(lat, lng, LAND_TOP + 0.7);
    mesh.position.set(x, y, z);
    mesh.lookAt(x * 2, y * 2, z * 2);
    mesh.scale.setScalar(this.ringSize() * scale);
    mesh.renderOrder = 3;
    this.root.add(mesh);
    this.bursts.push({ mesh, start: performance.now(), ms });
    this.dirty = true;
  }

  private stepBursts(now: number): void {
    this.bursts = this.bursts.filter((b) => {
      const t = (now - b.start) / b.ms;
      if (t >= 1) {
        this.root.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as ShaderMaterial).dispose();
        return false;
      }
      (b.mesh.material as ShaderMaterial).uniforms.uT.value = t;
      return true;
    });
  }

  /** A short label that floats up from a place on the globe and fades (e.g. "+142"). */
  floatText(lat: number, lng: number, html: string, className = '', ms = 1300): void {
    const el = document.createElement('div');
    el.className = `globe-float ${className}`;
    el.innerHTML = `<span>${html}</span>`;
    el.style.setProperty('--ms', `${ms}ms`);
    this.markerLayer.appendChild(el);
    const [x, y, z] = toXYZ(lat, lng, LAND_TOP + 0.3);
    const f = { el, pos: new Vector3(x, y, z), until: performance.now() + ms };
    this.floats.push(f);
    this.placeFloats(performance.now());
    this.dirty = true;
  }

  private placeFloats(now: number): void {
    const { w, h } = this.size;
    const camDir = this.camera.position.clone().normalize();
    this.floats = this.floats.filter((f) => {
      if (now >= f.until) {
        f.el.remove();
        return false;
      }
      const v = f.pos.clone().multiplyScalar(this.root.scale.x).project(this.camera);
      f.el.style.transform = `translate3d(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px, 0)`;
      f.el.style.visibility = f.pos.clone().normalize().dot(camDir) > 0.05 ? 'visible' : 'hidden';
      return true;
    });
  }

  /** Degrees between the centre of the view and a place. */
  angleFromView(lat: number, lng: number): number {
    const pov = this.pointOfView();
    return angularDistDeg(pov.lat, pov.lng, lat, lng);
  }

  setPicking(on: boolean, handler: ((hit: CountryHit) => void) | null = null): void {
    this.picking = on;
    this.clickHandler = on ? handler : null;
    this.hoverId = null;
    this.el.style.cursor = '';
    this.recomputeTargets();
  }

  /** Country containing a lat/lng, or null for the sea. */
  countryAt(lat: number, lng: number): string | null {
    for (let i = 0; i < this.n; i++) {
      const [[w, s], [e, n]] = this.bounds[i];
      if (lat < s - 0.01 || lat > n + 0.01) continue;
      const inLng = w <= e ? lng >= w - 0.01 && lng <= e + 0.01 : lng >= w - 0.01 || lng <= e + 0.01;
      if (!inLng) continue;
      if (geoContains(this.features[i], [lng, lat])) return this.features[i].properties.id;
    }
    return null;
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.controls.dispose();
    this.clearFlagPosts();
    this.renderer.dispose();
    this.canvas.remove();
    this.markerLayer.remove();
  }

  // --- picking -------------------------------------------------------------------

  private bindPointer(): void {
    const cv = this.canvas;
    cv.addEventListener('pointerdown', (e) => {
      this.down = { x: e.clientX, y: e.clientY, t: performance.now() };
      this.pauseSpin();
      this.tween = null;
    });
    cv.addEventListener('wheel', () => this.pauseSpin(), { passive: true });
    cv.addEventListener('pointercancel', () => (this.down = null));
    cv.addEventListener('pointerup', (e) => {
      const d = this.down;
      this.down = null;
      this.pauseSpin();
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 7 || performance.now() - d.t > 700) return;
      this.handleTap(e);
    });
    cv.addEventListener('pointermove', (e) => {
      if (!this.picking || e.buttons || e.pointerType !== 'mouse') return;
      if (!this.hoverQueued) requestAnimationFrame(() => this.doHover());
      this.hoverQueued = e;
    });
    cv.addEventListener('pointerleave', () => this.setHover(null));
  }

  private doHover(): void {
    const e = this.hoverQueued;
    this.hoverQueued = null;
    if (!e || !this.picking) return;
    const hit = this.hitAt(e);
    this.setHover(hit?.id ?? null);
  }

  private setHover(id: string | null): void {
    if (id === this.hoverId) return;
    this.hoverId = id;
    this.el.style.cursor = id ? 'pointer' : '';
    if (this.picking) this.recomputeTargets();
  }

  private hitAt(ev: { clientX: number; clientY: number }): CountryHit | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const y = ev.clientY - rect.top;
    const ndc = new Vector2((x / rect.width) * 2 - 1, -(y / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const p = this.raycaster.ray.intersectSphere(new Sphere(new Vector3(), LAND_TOP * this.root.scale.x), new Vector3());
    if (!p) return null;
    const { lat, lng } = toLatLng(p.x, p.y, p.z);
    // A tap close to a small country selects it, even on the sea or a big neighbour.
    const snapped = this.snapToSmall(x, y);
    if (snapped) return { id: snapped.id, lat: snapped.lat, lng: snapped.lng };
    return { id: this.countryAt(lat, lng), lat, lng };
  }

  private handleTap(ev: PointerEvent): void {
    if (!this.picking || !this.clickHandler) return;
    const hit = this.hitAt(ev);
    if (hit) this.clickHandler(hit);
  }

  private snapToSmall(x: number, y: number): CountryMeta | null {
    const pov = this.pointOfView();
    const { w, h } = this.size;
    let best: CountryMeta | null = null;
    let bestD = SNAP_PX;
    const v = new Vector3();
    for (const c of this.small) {
      if (angularDistDeg(pov.lat, pov.lng, c.lat, c.lng) > 70) continue; // far side
      v.set(...toXYZ(c.lat, c.lng, LAND_TOP)).project(this.camera);
      const d = Math.hypot(((v.x + 1) / 2) * w - x, ((1 - v.y) / 2) * h - y);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }
}

function hopLift(angle: number): number {
  return 2 + Math.min(3, angle * 6);
}

function slerp(a: Vector3, b: Vector3, ang: number, t: number): Vector3 {
  if (ang < 1e-6) return a.clone();
  const s = Math.sin(ang);
  return a
    .clone()
    .multiplyScalar(Math.sin((1 - t) * ang) / s)
    .add(b.clone().multiplyScalar(Math.sin(t * ang) / s));
}

