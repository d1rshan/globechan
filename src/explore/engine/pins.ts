/** The pins that float over exhibits: a tangerine star to find, a green tick once found. They face you, like stickers. */
import { ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, Shape, type BufferGeometry, type Scene, type Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Color, Float32BufferAttribute } from 'three';
import { C } from '../kit/palette';

/** Seconds a pin takes to turn green. */
const POP = 0.75;

/** A map pin's outline, its tip at the origin, `grow` bigger all round. */
function drop(grow: number): Shape {
  const s = new Shape();
  const r = 0.72 + grow;
  const y = 1.45;
  const a = 0.62;
  s.moveTo(-0.14 - grow * 0.5, 0.06 - grow);
  s.quadraticCurveTo(0, -0.06 - grow, 0.14 + grow * 0.5, 0.06 - grow);
  s.quadraticCurveTo(0.34 + grow, 0.52, r * Math.cos(a), y - r * Math.sin(a));
  s.absarc(0, y, r, -a, Math.PI + a, false);
  s.quadraticCurveTo(-0.34 - grow, 0.52, -0.14 - grow * 0.5, 0.06 - grow);
  return s;
}

function star(r: number): Shape {
  const s = new Shape();
  // Curves through the dents, so the points come out soft.
  const at = (i: number, k: number) => [Math.sin((i * Math.PI) / 5) * k, Math.cos((i * Math.PI) / 5) * k] as const;
  for (let i = 0; i < 5; i++) {
    const [ax, ay] = at(i * 2 - 0.22, r * 0.93);
    const [tx, ty] = at(i * 2, r * 1.08);
    const [bx, by] = at(i * 2 + 0.22, r * 0.93);
    const [dx, dy] = at(i * 2 + 1, r * 0.56);
    if (i) s.lineTo(ax, ay);
    else s.moveTo(ax, ay);
    s.quadraticCurveTo(tx, ty, bx, by);
    s.lineTo(dx, dy);
  }
  s.closePath();
  return s;
}

function tick(): Shape {
  const s = new Shape();
  s.moveTo(-0.4, 0.02).lineTo(-0.26, 0.17).lineTo(-0.09, 0).lineTo(0.27, 0.36).lineTo(0.42, 0.21).lineTo(-0.09, -0.3);
  s.closePath();
  return s;
}

/** A flat shape at height y, from depth z, with soft edges, lighter at the top. */
function slab(shape: Shape, z: number, depth: number, y: number, low: string, high = low, bevel = 0.05): BufferGeometry {
  const g = new ExtrudeGeometry(shape, { depth, curveSegments: 14, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }).translate(0, y, z);
  g.deleteAttribute('uv');
  const pos = g.getAttribute('position');
  const [a, b, c] = [new Color(low), new Color(high), new Color()];
  const colors: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    c.lerpColors(a, b, Math.max(0, Math.min(1, pos.getY(i) / 2.1)));
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return g;
}

/** Both sides are drawn, so it reads from behind too. */
const pin = (low: string, high: string, mark: Shape) =>
  mergeGeometries([
    slab(drop(0.13), -0.1, 0.2, 0, '#e9ecf5', C.white, 0.04),
    slab(drop(0), -0.2, 0.4, 0, low, high, 0.06),
    slab(mark, -0.27, 0.54, 1.45, C.white, C.white, 0.04),
  ])!;

interface Pin {
  mesh: Mesh;
  x: number;
  z: number;
  y: number;
  /** Seconds into turning green; done above POP. */
  pop: number;
}

export class Pins {
  private pins: Pin[];
  private todo = pin('#f77f2a', '#ffb35c', star(0.5));
  private done = pin('#2fb87b', '#6fe0a8', tick());

  constructor(
    scene: Scene,
    at: readonly { x: number; z: number; top: number; found: boolean }[],
    private still: boolean
  ) {
    // Flat, unshaded colour, so they stand out against the world.
    const look = new MeshBasicMaterial({ vertexColors: true, fog: false });
    const all = new Group();
    this.pins = at.map(({ x, z, top, found }) => {
      const mesh = new Mesh(found ? this.done : this.todo, look);
      mesh.position.set(x, top + 1, z);
      all.add(mesh);
      return { mesh, x, z, y: top + 1, pop: found ? POP : -1 };
    });
    scene.add(all);
  }

  /** Turns green, with a jump and a spin; returns where, for the confetti. */
  found(i: number): Vector3 {
    const p = this.pins[i];
    p.pop = this.still ? POP : 0;
    if (this.still) p.mesh.geometry = this.done;
    return p.mesh.position;
  }

  update(time: number, dt: number, camera: Vector3, me: { x: number; z: number }): void {
    this.pins.forEach((p, i) => {
      const { mesh } = p;
      const far = Math.hypot(p.x - me.x, p.z - me.z);
      const todo = mesh.geometry === this.todo;
      // Far ones are drawn bigger, so there's always somewhere to head for. Found ones step back.
      let size = (todo ? 1 : 0.72) * (1 + Math.min(2, far / 55));
      let y = p.y;
      let yaw = Math.atan2(camera.x - p.x, camera.z - p.z);
      let tall = 1;
      if (!this.still) {
        // A little bounce, squashing as it touches down; ones you're close to hop higher.
        const t = time * (todo ? 2.6 : 1.3) + i * 1.7;
        const hop = Math.abs(Math.sin(t));
        const near = todo ? 1 + 0.8 * Math.max(0, 1 - far / 16) : 0.45;
        y += hop * 0.42 * near;
        if (todo) tall = 1 - 0.13 * Math.max(0, 1 - hop * 3.2) + 0.05 * hop;
        yaw += Math.sin(time * 0.9 + i) * 0.28;
        mesh.rotation.z = Math.sin(t * 0.5) * 0.05;
        if (p.pop >= 0 && p.pop < POP) {
          p.pop += dt;
          const k = Math.min(1, p.pop / POP);
          // Crouches, leaps with a full turn, changes at the top, and lands with a wobble.
          if (k > 0.4) mesh.geometry = this.done;
          const up = k < 0.18 ? -0.12 * (k / 0.18) : Math.sin(((k - 0.18) / 0.82) * Math.PI) * 1.5;
          y += up;
          yaw += k * k * (3 - 2 * k) * Math.PI * 4;
          size *= 1 + 0.45 * Math.sin(k * Math.PI);
          tall = k < 0.18 ? 1 - 0.25 * (k / 0.18) : 1 + 0.18 * Math.cos(k * 9) * (1 - k);
        }
      }
      mesh.position.y = y;
      mesh.rotation.y = yaw;
      mesh.scale.set(size * (2 - tall), size * tall, size);
    });
  }
}
