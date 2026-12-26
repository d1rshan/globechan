// Only used to bake the catalogue's WebP. The list must never load the 3D engine.
import { OrthographicCamera, Scene, WebGLRenderer } from 'three';
import { lightUp, modelMaterial } from '../../src/explore/engine/light';
import { stand } from '../../src/explore/engine/movement';
import { MoverView } from '../../src/explore/engine/mover';
import { TRAVELLER } from '../../src/explore/kit/traveller';

const SIZE = 384;
const renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(SIZE, SIZE);
renderer.setClearColor(0x000000, 0);
const scene = new Scene();
lightUp(scene, renderer, true);
const view = new MoverView(TRAVELLER, stand(), modelMaterial(), true);
scene.add(view.group);
const camera = new OrthographicCamera(-1.14, 1.14, 1.14, -1.14, 0.01, 50);
camera.position.set(2.55, 1.95, 6);
camera.lookAt(0.17, 0.99, 0);

const FPS = 12;
const SECONDS = 4;
const blink = (time: number, at: number) => Math.max(0, 1 - Math.abs(time - at) / 0.17) ** 0.7;

function frame(time: number): string {
  // A fixed standing pose, with only the little joints alive; the page handles the hover hop.
  view.motion.time = 0;
  view.update(0);
  const at = time * Math.PI * 2 / SECONDS;
  const head = view.part('head');
  head.rotation.z = 0.055 * Math.sin(at);
  head.rotation.y = 0.02 * Math.sin(at);
  head.rotation.x = -0.016 * Math.sin(at);
  for (const s of [-1, 1]) {
    view.part(`eye${s}`).scale.set(1, 1 - 0.94 * blink(time, 1.75), 1);
    view.part(`glad${s}`).scale.setScalar(0.001);
  }
  view.part('sprout').rotation.z = -0.045 * Math.sin(at - 0.4);
  view.part('sprout').rotation.x = 0.035 * Math.sin(at);
  view.part('arm1').rotation.set(-0.08, 0, 2.34);
  view.part('arm-1').rotation.z = -0.28;
  // The pinwheel rocks gently with the leaves; everything meets at the loop seam.
  view.part('wheel').rotation.z = 0.2 + 0.23 * Math.sin(at + 0.2);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/png').split(',')[1];
}

export function renderTraveller(): string[] {
  return Array.from({ length: FPS * SECONDS }, (_, i) => frame(i / FPS));
}
