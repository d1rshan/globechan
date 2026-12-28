// Bake two poses from the same traveller used in Explore. The live flag is layered over its hand.
import { OrthographicCamera, Scene, WebGLRenderer } from 'three';
import { lightUp, modelMaterial } from '../../src/explore/engine/light';
import { stand } from '../../src/explore/engine/movement';
import { MoverView } from '../../src/explore/engine/mover';
import { TRAVELLER } from '../../src/explore/kit/traveller';

export function renderFlagHost(): string[] {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(320, 320);
  renderer.setClearColor(0, 0);
  const scene = new Scene();
  lightUp(scene, renderer, true, 3);
  const view = new MoverView(TRAVELLER, stand(), modelMaterial(), true);
  scene.add(view.group);
  view.part('stick').visible = false;
  // The right mitten reaches out for the pole rather than up into the flag.
  view.part('arm1').rotation.set(-0.2, 0, 1.2);
  view.part('arm-1').rotation.z = -0.28;
  const camera = new OrthographicCamera(-1.04, 1.04, 1.04, -1.04, 0.01, 50);
  camera.position.set(0.15, 1.7, 6);
  camera.lookAt(0.06, 0.98, 0);
  const poses = [false, true].map((happy) => {
    for (const side of [-1, 1]) {
      view.part(`eye${side}`).visible = !happy;
      view.part(`glad${side}`).scale.setScalar(happy ? 1 : 0.001);
    }
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL().split(',')[1];
  });
  renderer.dispose();
  return poses;
}
