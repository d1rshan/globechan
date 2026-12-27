/** What there is to see far off, in any country: clouds, islets, sails, balloons and birds. None of it can be reached. */
import { type Color, Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, type Material, type Scene } from 'three';
import { bounds, nearest, random } from '../geometry';
import { Builder } from '../kit/builder';
import { puffs } from '../kit/parts/nature';
import type { SkyScenery, Vec2 } from '../types';

const drawn = (draw: (b: Builder) => void) => {
  const b = new Builder();
  draw(b);
  return b.build();
};

const cloud = (b: Builder, list: [number, number, number, number][], tones: SkyScenery['clouds'] = { top: '#ffffff', foot: '#dfe6fa' }) =>
  puffs(b, [tones.top, tones.foot], list, 0.8);

const CLOUDS = [
  (b: Builder, tones?: SkyScenery['clouds']) => cloud(b, [[0, 0.55, 0, 1], [1.05, 0.3, 0.1, 0.72], [-1.1, 0.35, 0, 0.78], [1.85, 0.1, 0, 0.45], [-1.9, 0.12, 0.05, 0.42], [0.35, 0.95, -0.2, 0.7]], tones),
  (b: Builder, tones?: SkyScenery['clouds']) => cloud(b, [[0, 0.3, 0, 0.72], [0.9, 0.5, 0, 0.86], [1.9, 0.2, 0, 0.5], [-0.9, 0.15, 0.05, 0.5]], tones),
];

function islet(b: Builder, kind: number): void {
  const top = kind % 2 ? 3.4 : 2.2;
  b.mound(6, (x, z) => (0.55 * Math.max(0, 1 - Math.hypot(x, z) / 6)) ** 0.5 * 1.5 - 0.35, '#f8ebc8', {}, { rings: 3, around: 14 });
  b.mound(4.6, (x, z) => top * (Math.cos(Math.min(1, Math.hypot(x + 0.5, z) / 4.6) * Math.PI) * 0.5 + 0.5) + 0.3, '#bfe6ae', {}, { rings: 4, around: 14, foot: '#a5dab0' });
  for (const [x, z, s] of [[1.2, 0.8, 1], [-1.8, 0.4, 0.8], [0.2, -1.4, 0.9]]) {
    b.tube([[x, 1, z], [x + 0.2, 2.6 * s + 0.6, z], [x + 0.7, 4 * s + 0.6, z]], [0.22, 0.16, 0.12], '#c9a583', {}, 5, 1);
    for (let i = 0; i < 6; i++) b.leaf(1.9 * s, 0.7, '#8fd096', { at: [x + 0.7, 4 * s + 0.6, z] }, { turn: i * 1.05, lift: 0.4, droop: 1.8, foot: '#5fb088' });
  }
}

/** Chalk cliffs like Étretat's, seen side on: a headland, or one that ends in an arch with a needle beside it. */
function chalk(b: Builder, kind: number): void {
  const [white, seam, grass] = ['#fffdf6', '#e2dcec', '#b5dfa0'];
  // All round it, wavy as the sea has worn it, and higher at one end.
  const [mid, half] = kind ? [12, 9] : [0, 11];
  const ring = (grow: number, up: (h: number) => number) =>
    Array.from({ length: 37 }, (_, i) => {
      const a = (i / 36) * Math.PI * 2;
      const r = grow * (1 + 0.05 * Math.sin(a * 9) + 0.03 * Math.sin(a * 5 + 1));
      const side = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.7;
      return [mid + side * half * r, up(5.7 + 1.5 * Math.sin(side * 1.7 - 0.2)), Math.cos(a) * 3.4 * r] as const;
    });
  b.loft([ring(1.07, () => -0.5), ring(1, (h) => h * 0.2), ring(0.96, (h) => h * 0.6), ring(0.97, (h) => h)], white, {}, '#f1ebf4');
  // The flint in the chalk, in lines.
  for (const k of [0.3, 0.52, 0.74]) b.loft([ring(0.985, (h) => h * k), ring(0.985, (h) => h * k + 0.13)], seam);
  b.loft([ring(0.97, (h) => h - 0.4), ring(1, (h) => h), ring(0.93, (h) => h + 0.35), ring(0.5, (h) => h + 0.9), ring(0, () => 7)], grass);
  if (!kind) return;
  // Drawn from the front, as [x, up], then stood upright.
  const upright = (line: readonly (readonly [number, number])[], thick: number, color: string) => b.prism(line.map(([u, up]) => [u, -up] as const), thick, color, { at: [0, 0, -thick / 2], rot: [Math.PI / 2, 0, 0] });
  upright([[4, -0.4], [4, 5.6], [0.6, 5.4], [-2.6, 4.7], [-4.8, 3], [-6, -0.4], [-4.5, -0.4], [-3.9, 1.7], [-2.7, 2.9], [-1.4, 2.7], [-0.7, 1.5], [-0.5, -0.4]], 2.4, white);
  upright([[4, 5.5], [4, 6], [0.4, 5.85], [-2.7, 5.1], [-3.4, 4.4], [-2.5, 4.6], [0.6, 5.3]], 2.7, grass);
  b.lathe([[1.5, -0.4], [1.05, 1.6], [0.75, 4], [0, 6.2]], white, { at: [-9.4, 0, 0.4] }, 9, '#f1ebf4');
}

const sail = (b: Builder, tones: SkyScenery['sails'] = { hull: '#e98f72', sail: '#ffffff' }) => {
  b.prism([[0, -2.2], [0.8, -1], [0.9, 0.4], [0, 2.8], [-0.9, 0.4], [-0.8, -1]], 0.8, tones.hull).prism([[0, -2.3], [0.86, -1], [0.96, 0.4], [0, 2.95], [-0.96, 0.4], [-0.86, -1]], 0.14, '#ffffff', { at: [0, 0.75, 0] });
  b.cyl(0.06, 0.08, 5, '#a57f60', { at: [0, 0.8, 0.3] }, 5);
  b.group({ rot: [0, 0, 0], at: [0, 1.5, 0.3] }, () => b.leaf(4.1, 3, tones.sail, { rot: [-Math.PI / 2, 0, Math.PI / 2] }, { steps: 4, wide: 0.16, droop: 0.16, fold: 0 }));
};

const balloon = (tones: readonly string[]) => (b: Builder) => {
  // Panels: slim leaves of the same ball, side by side.
  const n = 10;
  const profile = [[0.32, 0], [1.05, 0.75], [1.72, 1.9], [1.9, 2.9], [1.6, 4], [0.9, 4.72], [0, 5]] as const;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const half = Math.PI / n;
    for (let k = 1; k < profile.length; k++) {
      const [[r0, y0], [r1, y1]] = [profile[k - 1], profile[k]];
      const p = (r: number, y: number, s: number) => [Math.sin(a + s * half) * r, y, Math.cos(a + s * half) * r] as const;
      b.sheet([p(r0, y0, -1), p(r0, y0, 1), p(r1, y1, 1), p(r1, y1, -1)], tones[i % tones.length], [Math.sin(a), 0.3 * (k - 2.5), Math.cos(a)]);
    }
  }
  b.cyl(0.36, 0.3, 0.5, '#c39a76', { at: [0, -1.15, 0] }, 8).torus(0.37, 0.06, '#a57f60', { at: [0, -0.65, 0], rot: [Math.PI / 2, 0, 0] });
  for (const [x, z] of [[0.28, 0.28], [-0.28, 0.28], [0.28, -0.28], [-0.28, -0.28]]) b.cyl(0.02, 0.02, 0.8, '#a57f60', { at: [x * 0.95, -0.7, z * 0.95] }, 3);
};

export class Horizon {
  private clouds = new Group();
  private cloudLook = new MeshBasicMaterial({ vertexColors: true, fog: false });
  private sails: { mesh: Mesh; turn: number; far: number }[] = [];
  private balloons: { mesh: Mesh; x: number; y: number; z: number }[] = [];
  private birds: InstancedMesh;
  private pose = new Object3D();
  private middle: Vec2;
  private shorePieces: Mesh[] = [];

  /** `look`: what models are made of. `sea`: how high the water is. */
  constructor(scene: Scene, coast: readonly Vec2[], look: Material, private sea: number, light: boolean, regional = false) {
    const b = bounds(coast);
    this.middle = [(b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2];
    const rnd = random(coast.length);
    // Unshaded: their colours have the shade in them.
    const sky = this.cloudLook;
    CLOUDS.forEach((draw, kind) => {
      const n = light ? 7 : 11;
      const mesh = new InstancedMesh(drawn(draw), sky, n);
      for (let i = 0; i < n; i++) {
        const a = ((i + kind * 0.5 + rnd() * 0.5) / n) * Math.PI * 2;
        const far = 200 + rnd() * 75;
        this.pose.position.set(Math.sin(a) * far, 9 + (i % 3) * 17 + rnd() * 12, Math.cos(a) * far);
        // Side on, seen from the middle.
        this.pose.rotation.set(0, a, 0);
        this.pose.scale.setScalar(8 + rnd() * 9);
        this.pose.updateMatrix();
        mesh.setMatrixAt(i, this.pose.matrix);
      }
      mesh.frustumCulled = false;
      this.clouds.add(mesh);
    });
    this.clouds.position.set(this.middle[0], 0, this.middle[1]);
    scene.add(this.clouds);

    // Islets and sails find room on the open sea, further out where the coast is.
    const open = (a: number, gap: number) => {
      let far = 40;
      while (far < 190 && nearest([this.middle[0] + Math.sin(a) * far, this.middle[1] + Math.cos(a) * far], coast, true).d < gap) far += 4;
      return far + (far < 60 ? 30 : 0);
    };
    const land = [0, 1].map((kind) => drawn((b) => islet(b, kind)));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + rnd() * 0.5;
      const far = Math.max(open(a, 34), 95) + rnd() * 16;
      const m = new Mesh(land[i % 2], look);
      m.position.set(this.middle[0] + Math.sin(a) * far, sea, this.middle[1] + Math.cos(a) * far);
      m.rotation.y = rnd() * 6;
      m.scale.setScalar(1 + rnd() * 0.9);
      this.shorePieces.push(m);
      scene.add(m);
    }
    const boat = drawn(sail);
    for (let i = 0; i < 6; i++) {
      const mesh = new Mesh(boat, look);
      const turn = (i / 6) * Math.PI * 2 + 0.5;
      this.sails.push({ mesh, turn, far: 108 + (i % 3) * 9 });
      scene.add(mesh);
    }
    ([[['#ff9f6b', '#fff3d9'], -34, 24, -120], [['#7fcdbf', '#ffffff', '#ffd66e'], 52, 30, -108], [['#a9b6ff', '#ffffff'], -92, 22, 12], [['#ffd66e', '#ff9f6b'], 78, 24, 48]] as const).forEach(([tones, x, y, z]) => {
      const mesh = new Mesh(drawn(balloon(tones)), look);
      mesh.scale.setScalar(1.7);
      this.balloons.push({ mesh, x: this.middle[0] + x, y, z: this.middle[1] + z });
      scene.add(mesh);
    });

    const bird = drawn((b) => {
      b.blob(0.3, '#ffffff', { scale: [0.7, 0.6, 1.7] }, { foot: '#cfd6ee', lump: 0, detail: 0 });
      for (const s of [-1, 1]) b.leaf(1.7, 0.6, '#ffffff', {}, { turn: (s * Math.PI) / 2, lift: 0.35, droop: 0.7, fold: 0.1, wide: 0.25, foot: '#c3cbe8' });
    });
    this.birds = new InstancedMesh(bird, regional ? sky.clone() : sky, 14);
    this.birds.frustumCulled = false;
    scene.add(this.birds);
    this.update(0);
  }

  setCloudBank(height: number, spread: number, tint: Color): void {
    this.clouds.scale.set(spread, height, spread);
    this.cloudLook.color.setRGB(1, 1, 1).lerp(tint, Math.max(0, 1 - height) * 0.27);
  }

  /** `time`: seconds since the start; always the same for players who asked for less motion. */
  update(time: number): void {
    const [mx, mz] = this.middle;
    this.clouds.rotation.y = time * 0.0035;
    for (const { mesh, turn, far } of this.sails) {
      const a = turn + (time * 0.55) / far;
      mesh.position.set(mx + Math.sin(a) * far, this.sea - 0.3 + Math.sin(time * 1.1 + turn) * 0.12, mz + Math.cos(a) * far * 1.05);
      mesh.rotation.set(Math.sin(time * 0.9 + turn) * 0.03, a + Math.PI / 2, Math.sin(time * 0.7 + turn) * 0.05);
    }
    this.balloons.forEach(({ mesh, x, y, z }, i) => {
      mesh.position.set(x + Math.sin(time * 0.04 + i) * 9, y + Math.sin(time * 0.35 + i * 2) * 1.2, z + Math.cos(time * 0.033 + i) * 7);
      mesh.rotation.y = time * 0.05 + i;
    });
    // Two loose arrows of birds, gliding in wide circles.
    for (let i = 0; i < this.birds.count; i++) {
      const flock = i % 2;
      const k = Math.floor(i / 2);
      const wing = (k % 2 ? 1 : -1) * Math.ceil(k / 2);
      const far = 46 + flock * 26 + wing * 2.1;
      const a = (flock ? 1 : -1) * (time * 0.055 - Math.abs(wing) * 0.045) + flock * 2.4;
      this.pose.position.set(mx + Math.sin(a) * far, 17 + flock * 7 + Math.sin(time * 0.6 + i) * 0.4, mz - 10 + Math.cos(a) * far * 1.3);
      this.pose.rotation.set(0, a + (flock ? 1 : -1) * (Math.PI / 2), 0);
      // A few beats, then a long glide.
      const beat = Math.max(0, Math.sin(time * 0.5 + i * 0.4)) * Math.sin(time * 7 + i);
      this.pose.scale.set(1, 1 + beat * 1.3, 1);
      this.pose.updateMatrix();
      this.birds.setMatrixAt(i, this.pose.matrix);
    }
    this.birds.instanceMatrix.needsUpdate = true;
  }

  /** Replace the default artwork before its first render, keeping the existing instances. */
  setScenery(style: SkyScenery): void {
    this.clouds.children.forEach((child, i) => {
      const mesh = child as InstancedMesh;
      mesh.geometry.dispose();
      mesh.geometry = drawn((b) => CLOUDS[i](b, style.clouds));
    });
    if (style.shores === 'chalk') this.setChalkCoast();
    this.sails[0].mesh.geometry.dispose();
    const boat = drawn((b) => sail(b, style.sails));
    for (const { mesh } of this.sails) mesh.geometry = boat;
    this.balloons.forEach(({ mesh }, i) => {
      mesh.geometry.dispose();
      mesh.geometry = drawn(balloon(style.balloons[i % style.balloons.length]));
    });
  }

  private setChalkCoast(): void {
    const cliffs = [0, 1].map((kind) => drawn((b) => chalk(b, kind)));
    const oldShore = new Set(this.shorePieces.map(({ geometry }) => geometry));
    const [mx, mz] = this.middle;
    this.shorePieces.forEach((mesh, i) => {
      const angle = Math.atan2(mesh.position.x - mx, mesh.position.z - mz);
      mesh.position.x += Math.sin(angle) * 34;
      mesh.position.z += Math.cos(angle) * 34;
      mesh.rotation.y = angle + (mesh.rotation.y - 3) * 0.12;
      mesh.geometry = cliffs[Number(i % 3 === 1)];
    });
    for (const geometry of oldShore) geometry.dispose();
  }
}
