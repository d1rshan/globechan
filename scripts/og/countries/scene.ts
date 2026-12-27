// Bake a tiny island with the same materials and lighting as the Explore model viewer.
import { Box3, Group, LatheGeometry, Mesh, MeshLambertMaterial, OrthographicCamera, Scene, Vector2, Vector3, WebGLRenderer, type Object3D } from 'three';
import { lightUp, modelMaterial, roundShade } from '../../../src/explore/engine/light';
import { stand } from '../../../src/explore/engine/movement';
import { MoverView } from '../../../src/explore/engine/mover';
import { Builder, type Model } from '../../../src/explore/kit/builder';
import { TRAVELLER } from '../../../src/explore/kit/traveller';
import bush from '../../../src/explore/kit/props/bush';
import cherry from '../../../src/explore/kit/props/cherry-tree';
import bridge from '../../../src/explore/countries/usa/models/golden-gate-bridge';
import canyon from '../../../src/explore/countries/usa/models/grand-canyon';
import fuji from '../../../src/explore/countries/japan/models/mount-fuji';
import torii from '../../../src/explore/countries/japan/models/fushimi-inari';
import eiffel from '../../../src/explore/countries/france/models/eiffel-tower';
import abbey from '../../../src/explore/countries/france/models/mont-saint-michel';
import lavender from '../../../src/explore/countries/france/models/lavender';
import wall from '../../../src/explore/countries/china/models/great-wall';
import hall from '../../../src/explore/countries/china/models/forbidden-city';

interface Piece {
  model: Model;
  x: number;
  z: number;
  width?: number;
  height?: number;
  angle?: number;
  relief?: number;
}

const islands = {
  usa: {
    ground: '#9fd1bf',
    pieces: [
      { model: bridge, x: -1.9, z: -1.4, width: 8.1, angle: 0.19 },
      { model: canyon, x: 3.2, z: 0.25, width: 4.6, angle: -0.24 },
    ],
  },
  japan: {
    ground: '#a2d2b0',
    pieces: [
      { model: fuji, x: -2.35, z: -0.95, width: 6.7, relief: 1.22 },
      { model: torii, x: 2.8, z: 0.2, width: 4.8, angle: -0.22 },
      { model: cherry, x: -4.35, z: 1.3, height: 1.55, angle: 0.4 },
    ],
  },
  france: {
    ground: '#acd3b2',
    pieces: [
      { model: eiffel, x: -1.7, z: -0.7, height: 5.9, angle: 0.23 },
      { model: abbey, x: 3.15, z: 0.05, width: 4.6, angle: -0.26 },
      ...[-3.9, -3.2, -2.5].map((x, i) => ({ model: lavender, x, z: 1.7 + i * 0.17, height: 0.52, angle: i })),
    ],
  },
  china: {
    ground: '#a4cfaa',
    pieces: [
      { model: wall, x: -2.25, z: -1, width: 7, angle: Math.PI - 0.23, relief: 1.55 },
      { model: hall, x: 3.07, z: 0, width: 5.35, angle: -0.25 },
    ],
  },
} satisfies Record<string, { ground: string; pieces: Piece[] }>;

function place(object: Object3D, { x, z, width, height, angle = 0, relief = 1 }: Omit<Piece, 'model'>): Group {
  object.rotation.y = angle;
  // Hidden joints (such as the traveller's cycling legs) don't touch the island.
  object.updateMatrixWorld(true);
  const bounds = new Box3();
  object.traverseVisible(part => {
    if (part instanceof Mesh) bounds.expandByObject(part, true);
  });
  const size = bounds.getSize(new Vector3());
  const center = bounds.getCenter(new Vector3());
  const group = new Group();
  group.add(object);
  object.position.set(-center.x, -bounds.min.y, -center.z);
  group.scale.setScalar(height ? height / size.y : (width ?? size.x) / size.x);
  group.scale.y *= relief;
  group.position.set(x, 0, z);
  group.traverseVisible(part => {
    if (part instanceof Mesh) part.castShadow = part.receiveShadow = true;
  });
  return group;
}

export function renderIslands(): Record<string, string> {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(1240, 736);
  renderer.setClearColor(0, 0);
  const camera = new OrthographicCamera(-6.65, 6.65, 3.95, -3.95, 0.01, 100);
  camera.position.set(0, 9.75, 21);
  camera.lookAt(0, 2.35, 0);
  const material = modelMaterial();
  const result: Record<string, string> = {};
  for (const [slug, island] of Object.entries(islands)) {
    const scene = new Scene();
    const { sun } = lightUp(scene, renderer, true, 10);
    sun.position.set(-18, 30, 20);
    const base = new Mesh(
      new LatheGeometry([[0, -0.48], [0.95, -0.48], [0.985, -0.39], [1, -0.2], [0.992, -0.078], [0.973, 0], [0, 0]].map(([x, y]) => new Vector2(x, y)), 96),
      new MeshLambertMaterial({ color: island.ground }),
    );
    base.scale.set(6, 1, 3.55);
    base.receiveShadow = true;
    scene.add(base);
    const pieces: Piece[] = [...island.pieces,
      { model: bush.bush, x: -4.65, z: 1.72, height: 0.36 },
      { model: bush.bush, x: 3.95, z: 1.8, height: 0.4 },
      { model: bush.bush, x: 4.75, z: 0.85, height: 0.31 },
    ];
    for (const piece of pieces) {
      const builder = new Builder();
      piece.model.draw(builder);
      scene.add(place(new Mesh(builder.build(), material), piece));
    }
    const traveller = new MoverView(TRAVELLER, stand(), material, true);
    traveller.part('arm1').rotation.set(-0.08, 0, 2.34);
    for (const side of [-1, 1]) traveller.part(`glad${side}`).scale.setScalar(0.001);
    const mascot = place(traveller.group, { x: 0.55, z: 2.62, height: 3.12, angle: 0.1 });
    const shade = roundShade(TRAVELLER);
    shade.position.set(mascot.position.x, 0.015, mascot.position.z);
    shade.scale.copy(mascot.scale);
    scene.add(mascot, shade);
    renderer.render(scene, camera);
    result[slug] = renderer.domElement.toDataURL('image/png').split(',')[1];
  }
  renderer.dispose();
  return result;
}
