/**
 * Draws one model (or ride) at a time, from any side, in a world's own light. One WebGL renderer
 * does every picture and copies it to a plain canvas: browsers allow only a few WebGL contexts.
 */
import {
  Box3,
  BoxGeometry,
  CircleGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  OrthographicCamera,
  Path,
  PerspectiveCamera,
  RingGeometry,
  Scene,
  Shape,
  ShapeGeometry,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type Camera,
} from 'three';
import { FollowCamera } from '../engine/camera';
import type { Controls } from '../engine/controls';
import { HORIZON, lightUp, modelMaterial, roundShade } from '../engine/light';
import { stand } from '../engine/movement';
import { MoverView } from '../engine/mover';
import { SEA_Y } from '../engine/setting';
import { Builder, type Footprint } from '../kit/builder';
import { TRAVELLER, type Mover } from '../kit/movers';
import { C } from '../kit/palette';
import type { Item } from './catalogue';

export type View = 'corner' | 'front' | 'player' | 'side' | 'back' | 'top';

/** Where the camera is, seen from the model, which faces +z. */
const FROM: Record<Exclude<View, 'player'>, Vector3> = {
  corner: new Vector3(0.75, 0.55, 1).normalize(),
  front: new Vector3(0, 0, 1),
  side: new Vector3(1, 0, 0),
  back: new Vector3(0, 0, -1),
  top: new Vector3(0, 1, 0),
};

/** How far from the model's front the player stands: close enough to open its story. */
const WALKED_UP = 4;

export interface Facts {
  width: number;
  height: number;
  depth: number;
  /** Its lowest point: below 0 is hidden by the ground, above 0 floats. */
  foot: number;
  triangles: number;
  /** Shown on the sea; null if it doesn't reach down that far, so there's nothing to ask. */
  water: boolean | null;
  solid: Footprint[];
}

const corners = ({ min, max }: Box3) => [min.x, max.x].flatMap((x) => [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new Vector3(x, y, z))));

const pointsOf = (m: Mesh) => {
  const pos = m.geometry.getAttribute('position');
  return Array.from({ length: pos.count }, (_, i) => new Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld));
};

const boxOf = (meshes: Mesh[]) => meshes.reduce((box, m) => box.expandByObject(m, true), new Box3());

/**
 * Is it made to float? Then it reaches below the sea with a broad bottom, like a hull or the feet
 * of a pier. Dunes and rocks go as deep, but they're balls sunk in the ground: narrow at the foot.
 */
export function floats(points: readonly Vector3[]): boolean {
  const box = new Box3().setFromPoints(points as Vector3[]);
  if (box.min.y > SEA_Y) return false;
  const all = box.getSize(new Vector3());
  const foot = new Box3().setFromPoints(points.filter((p) => p.y < box.min.y + 0.1)).getSize(new Vector3());
  return foot.x > all.x / 2 && foot.z > all.z / 2;
}

const newWalker = (material: MeshLambertMaterial, mover = TRAVELLER) => {
  const v = new MoverView(mover, stand(), material);
  v.group.add(roundShade(mover));
  return v;
};

export class Stage {
  private renderer = new WebGLRenderer({ antialias: true, alpha: true });
  private scene = new Scene();
  private fog;
  private material = modelMaterial();
  private ground = new Mesh(new CircleGeometry(400, 48).rotateX(-Math.PI / 2), new MeshLambertMaterial());
  /** In place of the ground under things that float, unshaded as in a world. */
  private water = new Mesh(new CircleGeometry(400, 48).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: C.sea }));
  /** A piece of land for the traveller to stand on then, sized and placed in each view. */
  private shore = new Mesh(new BoxGeometry(1, 40, 1).translate(0.5, -20, 0.5), this.ground.material);
  /** Stands next to models for scale, and is the player in the player's view. */
  private walker = newWalker(this.material);
  private subject = new Group();
  private mover: MoverView | null = null;
  private rider: MoverView | null = null;
  private outline = new Group();
  private outlineLook = new MeshBasicMaterial({ color: '#e0523f', transparent: true });
  /** What to fit in the picture: the model's box, and every point of it that shows above ground. */
  private box = new Box3();
  private points: Vector3[] = [];

  constructor() {
    this.renderer.setPixelRatio(1);
    lightUp(this.scene, this.renderer);
    this.fog = this.scene.fog;
    this.ground.receiveShadow = true;
    this.water.position.y = SEA_Y;
    this.shore.receiveShadow = true;
    this.scene.add(this.ground, this.water, this.shore, this.walker.group);
  }

  /** Puts an item on the stage, in place of the one before. `water` overrules the guess that it floats. */
  show(item: Item, water?: boolean): Facts {
    for (const old of [this.subject, this.outline]) {
      old.removeFromParent();
      old.traverse((o) => o instanceof Mesh && (o.geometry as BufferGeometry).dispose());
    }
    this.subject = new Group();
    this.outline = new Group();
    this.mover = null;
    this.rider = null;
    this.ground.material.color.set(item.ground);

    if ('mover' in item) {
      this.mover = newWalker(this.material, item.mover);
      this.subject.add(this.mover.group);
    } else {
      const b = new Builder();
      item.model.draw(b);
      const mesh = new Mesh(b.build(), this.material);
      mesh.castShadow = mesh.receiveShadow = true;
      this.subject.add(mesh);
    }
    const facts = this.measure(item, water);
    this.water.visible = !!facts.water;
    this.ground.visible = !facts.water;
    if ('mover' in item && item.mover.seat) this.seat(item.mover.seat);
    this.box = boxOf(this.parts());
    this.drawOutline(facts.solid);
    // The footprint has to fit too: it can be bigger than the model.
    this.points = corners(new Box3().setFromObject(this.outline)).filter((p) => Number.isFinite(p.x));
    // A mover at full stretch as well as at rest, so the pictures don't jump when it runs.
    for (const stretched of this.mover ? [true, false] : [false]) {
      this.run(stretched);
      for (const m of this.parts()) {
        for (const p of pointsOf(m)) {
          this.box.expandByPoint(p);
          this.points.push(p.setY(Math.max(this.level, p.y)));
        }
      }
    }
    this.scene.add(this.subject, this.outline);
    this.renderer.shadowMap.needsUpdate = true;
    return facts;
  }

  /** The meshes that are the model itself: not the round shade under a ride. */
  private parts(): Mesh[] {
    const all: Mesh[] = [];
    this.subject.updateMatrixWorld(true);
    this.subject.traverseVisible((o) => o instanceof Mesh && o.material === this.material && all.push(o));
    return all;
  }

  /** How high the ground, or the water, is. */
  private get level(): number {
    return this.water.visible ? SEA_Y : 0;
  }

  private measure(item: Item, water?: boolean): Facts {
    const drawn = this.parts();
    const box = boxOf(drawn);
    const size = box.getSize(new Vector3());
    const solid = 'mover' in item ? { r: item.mover.handling.radius } : (item.model.solid ?? []);
    return {
      width: size.x,
      height: size.y,
      depth: size.z,
      foot: box.min.y,
      triangles: drawn.reduce((n, m) => n + m.geometry.getAttribute('position').count / 3, 0),
      water: 'mover' in item || box.min.y > SEA_Y ? null : (water ?? floats(drawn.flatMap(pointsOf))),
      solid: Array.isArray(solid) ? solid : [solid],
    };
  }

  private seat(at: NonNullable<Mover['seat']>): void {
    const rider = new MoverView(TRAVELLER, stand(), this.material);
    rider.sit(at);
    this.mover!.inner.add(rider.group);
    this.rider = rider;
    this.mover!.ridden = true;
  }

  private drawOutline(solid: Footprint[]): void {
    const size = this.box.getSize(new Vector3());
    const line = Math.min(0.14, Math.max(0.03, Math.max(size.x, size.z) * 0.012));
    for (const f of solid) {
      let edge: BufferGeometry;
      if ('r' in f) edge = new RingGeometry(f.r - line, f.r, 56);
      else {
        const rect = <P extends Path>(path: P, w: number, d: number) => path.moveTo(-w, -d).lineTo(w, -d).lineTo(w, d).lineTo(-w, d) as P;
        const shape = rect(new Shape(), f.w / 2, f.d / 2);
        shape.holes.push(rect(new Path(), f.w / 2 - line, f.d / 2 - line));
        edge = new ShapeGeometry(shape);
      }
      const m = new Mesh(edge.rotateX(-Math.PI / 2), this.outlineLook);
      m.position.set(f.x ?? 0, this.level + 0.06, f.z ?? 0);
      m.renderOrder = 1;
      this.outline.add(m);
    }
  }

  set footprint(on: boolean) {
    this.outline.visible = on;
  }

  /** Sets a mover off on the spot, caught mid-stride, or stops it. */
  run(on: boolean): void {
    if (!this.mover) return;
    const { body, mover } = this.mover;
    body.speed = mover.handling.speed;
    // Whole strides and a quarter: the legs at their widest.
    this.tick(((Math.ceil(body.speed / mover.stride) + 0.25) * mover.stride) / body.speed);
    if (on) return;
    body.speed = 0;
    this.tick(1);
  }

  /** Lets time pass for a mover that is running. */
  tick(dt: number): void {
    this.mover?.update(dt);
    if (!this.rider || !this.mover) return;
    this.rider.motion.astride = !!this.mover.mover.astride;
    this.rider.motion.grips = this.mover.grips();
    this.rider.motion.pedals = this.mover.pedals();
    this.rider.body.speed = this.mover.body.speed;
    this.rider.update(dt);
  }

  /** Draws one view, filling the canvas. */
  draw(view: View, canvas: HTMLCanvasElement): void {
    const { width: w, height: h } = canvas;
    const { walker, box } = this;
    const ctx = canvas.getContext('2d')!;
    // The horizon's colour, as in the game; straight on, the sky's, for pale models to stand out.
    ctx.fillStyle = view === 'player' ? HORIZON : C.sky;
    ctx.fillRect(0, 0, w, h);

    const fit = box.clone();
    walker.group.visible = !this.mover && (view === 'front' || view === 'player');
    const wide = walker.mover.handling.radius + 0.5;
    if (this.mover) {
      // Its rider is there for scale.
    } else if (view === 'front') {
      Object.assign(walker.body, { x: box.max.x + wide, z: 0, yaw: 0 });
      // Room for the whole traveller too.
      fit.expandByPoint(new Vector3(box.max.x + wide * 1.9, 1.8, 0));
    } else if (view === 'player') {
      // A step to the side, or they'd hide small things.
      Object.assign(walker.body, { x: Math.min(2.8, Math.max(0, box.max.x) + wide), z: box.max.z + WALKED_UP, yaw: Math.PI });
    }
    walker.update(0);
    this.shore.visible = this.water.visible && walker.group.visible;
    if (view === 'front') {
      // Only as deep as they are: the camera is far in front.
      this.shore.position.set(box.max.x + 0.2, 0, -1);
      this.shore.scale.set(400, 1, 2);
    } else {
      this.shore.position.set(-400, 0, box.max.z + WALKED_UP - 1.5);
      this.shore.scale.set(800, 1, 400);
    }

    let camera: Camera;
    if (view === 'player') camera = this.follow(w, h);
    else if (view === 'corner') camera = this.lens(w / h);
    else {
      if (view === 'top') fit.setFromPoints(this.points);
      const flat = this.flat(fit, FROM[view], w / h);
      camera = flat;
      if (view !== 'top') {
        // The ground (or the water) is edge-on: paint it in, so what's below it shows as such.
        const y = ((flat.top + flat.position.y - this.level) / (flat.top - flat.bottom)) * h;
        ctx.fillStyle = this.water.visible ? C.sea : `#${this.ground.material.color.getHexString()}`;
        ctx.fillRect(0, y, w, h - y);
        ctx.fillStyle = 'rgba(52, 64, 90, 0.35)';
        ctx.fillRect(0, y, w, Math.max(1, h / 400));
      }
    }
    // From above, the footprint shows through roofs.
    this.outlineLook.depthTest = view !== 'top';
    this.scene.fog = view === 'player' ? this.fog : null;
    this.renderer.setSize(w, h, false);
    this.renderer.render(this.scene, camera);
    ctx.drawImage(this.renderer.domElement, 0, 0);
  }

  /** The game's own camera, behind the player (or the ride: then you're on it). */
  private follow(w: number, h: number): Camera {
    const { body, mover } = this.mover ?? this.walker;
    const follow = new FollowCamera(body.yaw);
    follow.resize(w, h);
    const nobody = { looking: false, takeLook: () => ({ x: 0, y: 0, zoom: 1 }) } as unknown as Controls;
    // Long enough for the camera to settle.
    follow.update(body, mover.view, nobody, [], 10);
    return follow.camera;
  }

  /** Straight on, with no perspective, fitted to the box. */
  private flat(box: Box3, from: Vector3, aspect: number): OrthographicCamera {
    const camera = new OrthographicCamera();
    if (from.y) camera.up.set(0, 0, -1);
    const at = box.getCenter(new Vector3());
    camera.position.copy(at).addScaledVector(from, 200);
    camera.lookAt(at);
    camera.updateMatrixWorld();
    const seen = corners(box).map((p) => p.applyMatrix4(camera.matrixWorldInverse));
    const halfW = Math.max(...seen.map((p) => Math.abs(p.x))) * 1.1;
    const halfH = Math.max(...seen.map((p) => Math.abs(p.y))) * 1.16;
    const half = Math.max(halfH, halfW / aspect);
    Object.assign(camera, { left: -half * aspect, right: half * aspect, top: half, bottom: -half, near: 1, far: 420 });
    camera.updateProjectionMatrix();
    return camera;
  }

  /** From a corner, a little above, as in a photo: just far enough back to fit every point. */
  private lens(aspect: number): PerspectiveCamera {
    const fov = 30;
    const tan = Math.tan((fov * Math.PI) / 360) / 1.12;
    const turn = new Matrix4().lookAt(FROM.corner, new Vector3(), new Vector3(0, 1, 0));
    const back = turn.clone().invert();
    const seen = this.points.map((p) => p.clone().applyMatrix4(back));
    const mid = new Box3().setFromPoints(seen).getCenter(new Vector3());
    let far = 0;
    for (const p of seen) far = Math.max(far, p.z - mid.z + Math.max(Math.abs(p.y - mid.y), Math.abs(p.x - mid.x) / aspect) / tan);
    const camera = new PerspectiveCamera(fov, aspect, far * 0.05, far + 800);
    camera.quaternion.setFromRotationMatrix(turn);
    camera.position.copy(mid.applyMatrix4(turn)).addScaledVector(FROM.corner, far);
    return camera;
  }
}
