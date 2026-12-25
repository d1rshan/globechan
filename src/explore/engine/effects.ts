/**
 * Little puffs, sparkles and tufts: one instanced mesh and a fixed pool, so a cloud of dust is one
 * draw call and nothing is allocated while playing. When the pool is full, the oldest go first.
 */
import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, MeshBasicMaterial, Object3D, OctahedronGeometry, type Scene } from 'three';
import { C } from '../kit/palette';

const MOST = 180;

/** What the vertex shader turns the little ball into. */
const PUFF = 0;
const STAR = 1;

interface Bit {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Seconds lived, and to live. */
  age: number;
  life: number;
  size: number;
  /** Taller than wide by this much: leaves and confetti. */
  tall: number;
  fall: number;
  /** Share of its speed lost a second. */
  drag: number;
  spin: number;
  star: number;
  color: Color;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const PARTY = [C.tangerine, C.butter, C.coral, C.teal, C.lilac, C.white];

export class Effects {
  private bits: Bit[] = Array.from({ length: MOST }, () => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 1, life: 0, size: 0, tall: 1, fall: 0, drag: 0, spin: 0, star: PUFF, color: new Color(),
  }));
  private next = 0;
  private busy = false;
  private mesh: InstancedMesh;
  private kind = new InstancedBufferAttribute(new Float32Array(MOST), 1).setUsage(DynamicDrawUsage);
  private pose = new Object3D();
  private white = new Color(C.white);

  constructor(scene: Scene) {
    // An octahedron, blown up into a ball: its six corners become the points of a star.
    const ball = new OctahedronGeometry(1, 3);
    ball.setAttribute('star', this.kind);
    const look = new MeshBasicMaterial({ fog: true });
    look.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float star;\nvarying float vLit;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          transformed = mix(transformed, sign(transformed) * pow(abs(transformed), vec3(3.2)) * 1.7, star);
          vLit = mix(0.9 + 0.1 * smoothstep(-0.9, 0.5, normalize(mat3(instanceMatrix) * position).y), 1.0, star);`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vLit;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vLit;');
    };
    this.mesh = new InstancedMesh(ball, look, MOST);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.setColorAt(0, this.white);
    scene.add(this.mesh);
  }

  private add(x: number, y: number, z: number, size: number, life: number, color: Color | string): Bit {
    const b = this.bits[this.next];
    this.next = (this.next + 1) % MOST;
    this.busy = true;
    b.x = x;
    b.y = y;
    b.z = z;
    b.vx = b.vy = b.vz = b.age = b.fall = b.spin = 0;
    b.tall = 1;
    b.drag = 3;
    b.star = PUFF;
    b.size = size;
    b.life = life;
    b.color.set(color);
    return b;
  }

  /** A puff kicked up behind a foot or a wheel, going (dx, dz). */
  dust(x: number, z: number, dx: number, dz: number, size: number, color: Color): void {
    // Three together, one big and two small, read as a little cloud; one alone as a ball.
    for (let i = 0; i < 3; i++) {
      const mine = size * (i ? rnd(0.4, 0.65) : rnd(0.85, 1.1));
      const b = this.add(x + rnd(-1, 1) * size * (i ? 1 : 0.2), mine * 0.4, z + rnd(-1, 1) * size * (i ? 1 : 0.2), mine, rnd(0.35, 0.6), color);
      b.color.lerp(this.white, rnd(0.3, 0.5));
      b.vx = dx + rnd(-0.5, 0.5);
      b.vz = dz + rnd(-0.5, 0.5);
      b.vy = rnd(0.5, 1.1);
    }
  }

  /** A small round puff out of an exhaust, growing lighter as it rises. */
  smoke(x: number, y: number, z: number, dx: number, dz: number, size: number): void {
    const b = this.add(x, y, z, size * rnd(0.8, 1.2), rnd(0.5, 0.8), '#f1eff6');
    b.vx = dx;
    b.vz = dz;
    b.vy = rnd(0.4, 0.8);
    b.drag = 2.5;
  }

  /** A ring of puffs along the ground: a landing, or getting on. */
  poof(x: number, z: number, radius: number, size: number, color: Color, n = 13): void {
    const turn = rnd(0, 6);
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * Math.PI * 2;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const b = this.add(x + s * radius, size * 0.3, z + c * radius, size * (i % 2 ? rnd(0.75, 1) : rnd(0.4, 0.6)), rnd(0.35, 0.6), color);
      b.color.lerp(this.white, rnd(0.25, 0.5));
      const out = i % 2 ? 2.6 : 3.8;
      b.vx = s * out;
      b.vz = c * out;
      b.vy = rnd(0.5, 1);
      b.drag = 5;
    }
  }

  /** One twinkle, for something waiting to be found. */
  sparkle(x: number, y: number, z: number): void {
    const b = this.add(x, y, z, rnd(0.2, 0.36), rnd(0.8, 1.2), Math.random() < 0.6 ? '#ffe9a8' : C.white);
    b.star = STAR;
    b.vy = 0.5;
    b.drag = 0;
    b.spin = rnd(-1.2, 1.2);
  }

  /** Something found: stars and confetti out of its pin. */
  burst(x: number, y: number, z: number): void {
    for (let i = 0; i < 34; i++) {
      const a = rnd(0, Math.PI * 2);
      const out = rnd(2, 7);
      const b = this.add(x, y, z, rnd(0.14, 0.4), rnd(0.9, 1.6), PARTY[i % PARTY.length]);
      b.star = i % 2 ? STAR : PUFF;
      if (b.star) b.size *= 1.4;
      b.vx = Math.cos(a) * out;
      b.vz = Math.sin(a) * out;
      b.vy = rnd(2, 8);
      b.fall = 9;
      b.drag = 1.6;
      b.spin = rnd(-5, 5);
    }
  }

  /** Bits of grass (or petals, or drops) flying up as something runs through. */
  tuft(x: number, z: number, dx: number, dz: number, color: Color, n: number): void {
    for (let i = 0; i < n; i++) {
      const b = this.add(x + rnd(-0.35, 0.35), rnd(0.2, 0.5), z + rnd(-0.35, 0.35), rnd(0.06, 0.1), rnd(0.45, 0.75), color);
      b.color.lerp(this.white, rnd(0, 0.3));
      b.tall = 2.2;
      b.vx = dx * 0.35 + rnd(-1.4, 1.4);
      b.vz = dz * 0.35 + rnd(-1.4, 1.4);
      b.vy = rnd(2.2, 4);
      b.fall = 11;
      b.drag = 1;
      b.spin = rnd(-9, 9);
    }
  }

  update(dt: number): void {
    if (!this.busy) return;
    const { mesh, pose, kind } = this;
    let n = 0;
    for (const b of this.bits) {
      if (b.age >= b.life) continue;
      b.age += dt;
      const slow = Math.max(0, 1 - b.drag * dt);
      b.vx *= slow;
      b.vz *= slow;
      b.vy = b.vy * slow - b.fall * dt;
      b.x += b.vx * dt;
      b.y = Math.max(0.02, b.y + b.vy * dt);
      b.z += b.vz * dt;
      const t = Math.min(1, b.age / b.life);
      // Pops up fast, then melts away.
      const size = b.size * Math.min(1, t * 6) * (1 - t * t * t);
      if (size <= 0.001) continue;
      pose.position.set(b.x, b.y, b.z);
      pose.rotation.set(b.tall > 1 ? b.spin * b.age : 0, b.spin * b.age, b.star ? b.spin * b.age * 0.4 : 0);
      pose.scale.set(size, size * b.tall, size);
      pose.updateMatrix();
      mesh.setMatrixAt(n, pose.matrix);
      mesh.setColorAt(n, b.color);
      kind.setX(n, b.star);
      n++;
    }
    mesh.count = n;
    this.busy = n > 0 || this.bits.some((b) => b.age < b.life);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
    kind.needsUpdate = true;
  }
}
