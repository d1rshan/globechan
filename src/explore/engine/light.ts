/** How everything is lit, coloured and shaded: the same in a world and in the model previewer. */
import {
  CircleGeometry,
  DirectionalLight,
  Fog,
  HemisphereLight,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PCFShadowMap,
  Vector3,
  type Scene,
  type WebGLRenderer,
} from 'three';
import type { Mover } from '../kit/movers';
import { C } from '../kit/palette';

/** Where the sun is, seen from the middle of the world. */
export const SUN = new Vector3(75, 112, 100);

/** The air far away, where the sky meets the sea. */
export const HORIZON = '#eaf3f8';

/** The breeze: seconds it has blown. Things that called `sway` in the builder follow it; a stopped one stands still. */
export const breeze = { value: 0 };

/** What every model is made of: its colours are in its vertices. */
export function modelMaterial(): MeshLambertMaterial {
  const look = new MeshLambertMaterial({ vertexColors: true });
  look.onBeforeCompile = (shader) => {
    shader.uniforms.breeze = breeze;
    // Models without a `sway` attribute read 0 from it: they stand still.
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float sway;\nuniform float breeze;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          if (sway > 0.0) {
            // Each one in its own time, with gusts that travel over the land.
            float when = breeze * 1.35 - instanceMatrix[3].x * 0.16 - instanceMatrix[3].z * 0.11;
            transformed.x += sway * (sin(when) + 0.4 * sin(when * 2.3 + position.y));
            transformed.z += sway * 0.6 * cos(when * 0.8 + position.x);
          }
        #endif`
      );
    // A soft edge of sky light on what turns away from you, as on a vinyl toy.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float edge = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
      float above = 0.35 + 0.65 * saturate(dot(normal, viewMatrix[1].xyz));
      outgoingLight += vec3(0.95, 0.97, 1.0) * edge * edge * edge * above * 0.17;
      #include <opaque_fragment>`
    );
  };
  return look;
}

/** Adds the sky's light, the sun with its shadows, and the haze far away. `light`: a smaller shadow map. */
export function lightUp(scene: Scene, renderer: WebGLRenderer, light = false) {
  // Colours are sRGB hex used as they are (kit/builder.ts).
  renderer.outputColorSpace = LinearSRGBColorSpace;
  const fog = new Fog(HORIZON, 60, 250);
  scene.fog = fog;
  // A cool sky and a warm sun, so shadows turn lilac instead of grey. Together they are white on open ground.
  const ambient = new HemisphereLight('#f0f2ff', '#eadcee', 2.56);
  scene.add(ambient);
  const sun = new DirectionalLight('#ffeccb', 1.06);
  sun.position.copy(SUN);
  sun.castShadow = true;
  const span = 105;
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 10, far: 320 });
  sun.shadow.mapSize.setScalar(light ? 2048 : 4096);
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.06;
  sun.shadow.radius = 1.6;
  sun.shadow.intensity = 0.86;
  scene.add(sun);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // Nothing that casts one ever moves, but for a little swaying: draw the shadows once.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  return { fog, ambient, sun };
}

/** The soft round shadow under each thing that moves; the real shadows are drawn just once. */
export function roundShade({ handling }: Mover): Mesh {
  const look = new MeshBasicMaterial({ color: C.ink, transparent: true, opacity: 0.16, depthWrite: false });
  const m = new Mesh(new CircleGeometry(handling.radius * 1.15, 24).rotateX(-Math.PI / 2), look);
  m.position.y = 0.04;
  return m;
}
