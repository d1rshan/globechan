/**
 * Draws models from simple rounded shapes in flat pastel colours, the way the globe is drawn:
 * no files to load, no textures. A model comes out as one geometry with its colours in the
 * vertices, so a hundred trees are one draw call.
 *
 * Every shape stands on its `at` point (balls are centred on it). Models face +z.
 */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ColorManagement,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  IcosahedronGeometry,
  LatheGeometry,
  Matrix4,
  Quaternion,
  Shape,
  ShapeUtils,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// Colours are sRGB hex used as they are, like the globe's (src/lib/globe.ts).
ColorManagement.enabled = false;

type V3 = readonly [number, number, number];
export interface Pose {
  at?: V3;
  /** Radians, around the shape's foot. */
  rot?: V3;
  scale?: V3 | number;
}

const DIGITS: Record<string, string> = {
  '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg',
};

export class Builder {
  private parts: BufferGeometry[] = [];
  private stack: Matrix4[] = [new Matrix4()];

  private matrix({ at = [0, 0, 0], rot = [0, 0, 0], scale = 1 }: Pose): Matrix4 {
    const s = typeof scale === 'number' ? new Vector3(scale, scale, scale) : new Vector3(...scale);
    return new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...rot)), s);
  }

  /** `foot`: the colour at its foot, blending up into `color`. */
  private add(geo: BufferGeometry, color: string, pose: Pose, foot?: string): this {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    g.applyMatrix4(this.stack[this.stack.length - 1].clone().multiply(this.matrix(pose)));
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    const pos = g.getAttribute('position');
    const c = new Color(color);
    const low = foot ? new Color(foot) : null;
    const mixed = new Color();
    const out = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      // A touch darker towards the foot: soft contact shading for free.
      const k = 0.9 + (0.1 * (pos.getY(i) - min.y)) / (max.y - min.y || 1);
      if (low) {
        const up = (k - 0.9) * 10;
        mixed.lerpColors(low, c, up * up * (3 - 2 * up)).toArray(out, i * 3);
      } else out.set([c.r * k, c.g * k, c.b * k], i * 3);
    }
    g.setAttribute('color', new BufferAttribute(out, 3));
    this.parts.push(g);
    return this;
  }

  /** Everything drawn in `fn` moves together. */
  group(pose: Pose, fn: () => void): this {
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(this.matrix(pose)));
    fn();
    this.stack.pop();
    return this;
  }

  /** The same thing n times around a circle; each copy faces outwards (+z). */
  ring(n: number, radius: number, fn: (i: number) => void, start = 0): this {
    for (let i = 0; i < n; i++) {
      const a = start + (i / n) * Math.PI * 2;
      this.group({ at: [Math.sin(a) * radius, 0, Math.cos(a) * radius], rot: [0, a, 0] }, () => fn(i));
    }
    return this;
  }

  /** A box; `round` softens its edges (0 for thin or tiny ones). */
  box(w: number, h: number, d: number, color: string, pose: Pose = {}, round = 0.12): this {
    const r = Math.min(round, w / 2.1, h / 2.1, d / 2.1);
    const g = r > 0.01 ? new RoundedBoxGeometry(w, h, d, 1, r) : new BoxGeometry(w, h, d);
    return this.add(g.translate(0, h / 2, 0), color, pose);
  }

  cyl(rTop: number, rFoot: number, h: number, color: string, pose: Pose = {}, sides = 14): this {
    return this.add(new CylinderGeometry(rTop, rFoot, h, sides).translate(0, h / 2, 0), color, pose);
  }

  cone(r: number, h: number, color: string, pose: Pose = {}, sides = 14): this {
    return this.add(new ConeGeometry(r, h, sides).translate(0, h / 2, 0), color, pose);
  }

  ball(r: number, color: string, pose: Pose = {}, detail = 12): this {
    return this.add(new SphereGeometry(r, detail, Math.ceil(detail * 0.7)), color, pose);
  }

  torus(r: number, tube: number, color: string, pose: Pose = {}, arc = Math.PI * 2): this {
    return this.add(new TorusGeometry(r, tube, 6, 18, arc), color, pose);
  }

  /** A shape turned on a wheel, from [radius, height] points: domes, pots, robes. */
  lathe(profile: readonly (readonly [number, number])[], color: string, pose: Pose = {}, sides = 16, foot?: string): this {
    return this.add(new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), sides), color, pose, foot);
  }

  /**
   * A soft raised patch wrapped onto a ball of radius r (centred on `at`, facing +z): land on a globe,
   * a spot on a cow. `outline` is in radians across the ball from the patch's middle, smoothed;
   * every bit of its edge must be in sight of the middle.
   */
  patch(r: number, outline: readonly (readonly [number, number])[], color: string, pose: Pose = {}, thick = 0.03, steps = 5): this {
    const n = outline.length;
    const edge: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [outline[(i + n - 1) % n], outline[i], outline[(i + 1) % n], outline[(i + 2) % n]];
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const curve = (k: 0 | 1) => b[k] + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k])));
        edge.push([curve(0), curve(1)]);
      }
    }
    // Counter-clockwise, or it would face inwards.
    if (edge.reduce((sum, [x, y], i) => sum + x * edge[(i + 1) % edge.length][1] - y * edge[(i + 1) % edge.length][0], 0) < 0) edge.reverse();
    const pos: number[] = [0, 0, r + thick];
    const faces: number[] = [];
    // [share of the way to the edge, share of the thickness]; the rim sinks in, so it never floats.
    const rings = [[0.4, 1], [0.75, 0.97], [0.93, 0.72], [1, -0.4]];
    rings.forEach(([out, lift], ring) => {
      edge.forEach(([x, y], i) => {
        const angle = Math.hypot(x, y) * out || 1e-6;
        const turn = Math.atan2(y, x);
        const far = r + thick * lift;
        pos.push(Math.sin(angle) * Math.cos(turn) * far, Math.sin(angle) * Math.sin(turn) * far, Math.cos(angle) * far);
        const at = (k: number, j: number) => 1 + k * edge.length + (j % edge.length);
        if (ring === 0) faces.push(0, at(0, i), at(0, i + 1));
        else faces.push(at(ring - 1, i), at(ring, i), at(ring, i + 1), at(ring - 1, i), at(ring, i + 1), at(ring - 1, i + 1));
      });
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(faces);
    g.computeVertexNormals();
    return this.add(g, color, pose);
  }

  /**
   * A shell fitted over the top of a ball of radius r (centred on `at`), down to a rim of any shape:
   * hair, a bonnet, icing, snow. `rim` gives the latitude it reaches (radians, 0 is halfway) for each
   * turn from the front (0 is +z, more goes to +x, up to ±PI). `under`: over the bottom instead, up to
   * the rim, for beards. `puff` scales it out: by turn, and from 0 at the pole to 1 at the rim.
   */
  cap(r: number, rim: (turn: number) => number, color: string, pose: Pose = {}, { under = false, puff = () => 1, sides = 28, rows = 6, foot }: { under?: boolean; puff?: (turn: number, down: number) => number; sides?: number; rows?: number; foot?: string } = {}): this {
    const side = under ? -1 : 1;
    const pos: number[] = [0, side * r * puff(0, 0), 0];
    const faces: number[] = [];
    // The last ring tucks the rim in, so it reads as thick and never shows a hole.
    for (let i = 1; i <= rows + 1; i++) {
      for (let j = 0; j < sides; j++) {
        const turn = (j / sides) * Math.PI * 2 - Math.PI;
        const down = Math.min(1, i / rows);
        const lat = side * (Math.PI / 2) + (rim(turn) - side * (Math.PI / 2)) * down;
        const far = r * puff(turn, down) * (i > rows ? 0.82 : 1);
        pos.push(Math.sin(turn) * Math.cos(lat) * far, Math.sin(lat) * far, Math.cos(turn) * Math.cos(lat) * far);
        const at = (k: number, n: number) => 1 + (k - 1) * sides + (n % sides);
        const quad = i === 1 ? [0, at(1, j), at(1, j + 1)] : [at(i - 1, j), at(i, j), at(i, j + 1), at(i - 1, j), at(i, j + 1), at(i - 1, j + 1)];
        faces.push(...(under ? quad.reverse() : quad));
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(faces);
    g.computeVertexNormals();
    return this.add(g, color, pose, foot);
  }

  /** An onion dome of radius r, with its gold finial. */
  dome(r: number, color: string, pose: Pose = {}, finial = '#e8c15a'): this {
    return this.group(pose, () => {
      this.lathe([[r * 0.86, 0], [r, r * 0.35], [r * 0.98, r * 0.7], [r * 0.78, r * 1.15], [r * 0.42, r * 1.5], [r * 0.12, r * 1.75], [0, r * 1.9]], color);
      this.cone(r * 0.09, r * 0.6, finial, { at: [0, r * 1.75, 0] }, 6);
    });
  }

  /** A flat panel in the shape of a pointed arch, standing on `at` and facing +z. */
  arch(w: number, h: number, color: string, pose: Pose = {}, depth = 0.08): this {
    const s = new Shape();
    const spring = h - w * 0.62;
    s.moveTo(-w / 2, 0).lineTo(w / 2, 0).lineTo(w / 2, spring);
    s.quadraticCurveTo(w / 2, h - w * 0.2, 0, h);
    s.quadraticCurveTo(-w / 2, h - w * 0.2, -w / 2, spring);
    return this.add(new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 5 }), color, pose);
  }

  /** A flat-sided block from a plan of [x, z] corners. */
  prism(plan: readonly (readonly [number, number])[], h: number, color: string, pose: Pose = {}): this {
    const s = new Shape(plan.map(([x, z]) => new Vector2(x, -z)));
    return this.add(new ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), color, pose);
  }

  /**
   * A flat shape drawn from the front as [x, y] points, `depth` thick towards +z. For things set on a wall:
   * it has no back.
   */
  relief(outline: readonly (readonly [number, number])[], depth: number, color: string, pose: Pose = {}, foot?: string): this {
    const line = outline.map(([x, y]) => new Vector2(x, y));
    // Counter-clockwise, or it would face inwards.
    if (ShapeUtils.isClockWise(line)) line.reverse();
    const pos = ShapeUtils.triangulateShape(line, []).flatMap((t) => t.flatMap((i) => [line[i].x, line[i].y, depth]));
    line.forEach((p, i) => {
      const q = line[(i + 1) % line.length];
      if (depth) pos.push(p.x, p.y, 0, q.x, q.y, 0, q.x, q.y, depth, p.x, p.y, 0, q.x, q.y, depth, p.x, p.y, depth);
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.computeVertexNormals();
    return this.add(g, color, pose, foot);
  }

  /**
   * A smooth skin over a row of lines with equally many points, as over the ribs of a boat. Going along
   * the lines and then to the next one, it faces left; `both` draws its inside too.
   */
  loft(lines: readonly (readonly V3[])[], color: string, pose: Pose = {}, foot?: string, both = false): this {
    const n = lines[0].length;
    const faces: number[] = [];
    for (let i = 0; i < lines.length - 1; i++)
      for (let j = 0; j < n - 1; j++) {
        const p = i * n + j;
        faces.push(p, p + 1, p + n, p + 1, p + n + 1, p + n);
      }
    const skin = (index: number[]) => {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(lines.flatMap((l) => l.flatMap((p) => [...p]))), 3));
      g.setIndex(index);
      g.computeVertexNormals();
      return g;
    };
    const out = skin(faces);
    return this.add(both ? mergeGeometries([out, skin([...faces].reverse())])! : out, color, pose, foot);
  }

  /**
   * A soft, slightly lumpy ball: a puff of leaves, a cloud, a stone. `foot` colours its underside,
   * `lump` is how uneven it is (0.1 a little), `seed` which way. Triangles: 20 × (detail + 1)².
   */
  blob(r: number, color: string, pose: Pose = {}, { foot, lump = 0.08, seed = 0, detail = 1 }: { foot?: string; lump?: number; seed?: number; detail?: number } = {}): this {
    const ball = new IcosahedronGeometry(r, detail);
    ball.deleteAttribute('uv').deleteAttribute('normal');
    const g = mergeVertices(ball);
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const [x, y, z] = [pos.getX(i) / r, pos.getY(i) / r, pos.getZ(i) / r];
      const k = 1 + lump * (Math.sin(x * 3.1 + seed * 1.7) + Math.sin(y * 3.7 + seed * 2.9 + 1) + Math.sin(z * 3.3 + seed * 4.1 + 2));
      pos.setXYZ(i, x * r * k, y * r * k, z * r * k);
    }
    g.computeVertexNormals();
    return this.add(g, color, pose, foot);
  }

  /** A bent, tapering rod through the points (smoothed), closed at both ends: trunks, tails, ropes. One radius per point. */
  tube(points: readonly V3[], radii: readonly number[], color: string, pose: Pose = {}, sides = 6, steps = 2, foot?: string): this {
    const path = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
    const n = (points.length - 1) * steps;
    const pos: number[] = [];
    const faces: number[] = [];
    let across = new Vector3();
    for (let i = 0; i <= n; i++) {
      const at = path.getPoint(i / n);
      const along = path.getTangent(i / n);
      // Carried on from ring to ring, so the rod doesn't twist.
      if (!i) across.set(1, 0, 0);
      if (Math.abs(across.dot(along)) > 0.9) across.set(0, 0, 1);
      across = across.addScaledVector(along, -across.dot(along)).normalize();
      const up = along.clone().cross(across);
      const f = (i / n) * (radii.length - 1);
      const r = radii[Math.floor(f)] + (radii[Math.min(radii.length - 1, Math.ceil(f))] - radii[Math.floor(f)]) * (f % 1);
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * Math.PI * 2;
        const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
        pos.push(at.x + across.x * c + up.x * s, at.y + across.y * c + up.y * s, at.z + across.z * c + up.z * s);
        const [p, q] = [i * sides + j, i * sides + ((j + 1) % sides)];
        if (i < n) {
          faces.push(p, q, p + sides);
          // Nothing to close where it ends in a point.
          if (i < n - 1 || radii[radii.length - 1] > 0) faces.push(q, q + sides, p + sides);
        }
      }
    }
    for (let j = 1; j < sides - 1; j++) {
      if (radii[0] > 0) faces.push(0, j + 1, j);
      if (radii[radii.length - 1] > 0) faces.push(n * sides, n * sides + j, n * sides + j + 1);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(faces);
    g.computeVertexNormals();
    return this.add(g, color, pose, foot);
  }

  /**
   * A leaf, petal or blade seen from both sides: it grows from `at`, along +z turned by `turn`, rising by `lift`
   * radians and bending down by `droop` on the way. `fold` lifts its middle; `wide` is where it's widest (0 to 1).
   * With one step it's a flat diamond of 4 triangles, for petals and specks.
   */
  leaf(length: number, width: number, color: string, pose: Pose = {}, { turn = 0, lift = 0, droop = 0.8, fold = 0.2, steps = 3, wide = 0.4, foot }: { turn?: number; lift?: number; droop?: number; fold?: number; steps?: number; wide?: number; foot?: string } = {}): this {
    const rows: V3[][] = [];
    let [y, z] = [0, 0];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const w = (width / 2) * (t < wide ? 0.25 + 0.75 * Math.sin(((t / wide) * Math.PI) / 2) : Math.cos((((t - wide) / (1 - wide)) * Math.PI) / 2) ** 0.8);
      rows.push(i === steps ? [[0, y, z]] : [[-w, y - w * fold, z], [0, y + w * fold, z], [w, y - w * fold, z]]);
      const a = droop * (t + 0.5 / steps);
      y -= (Math.sin(a) * length) / steps;
      z += (Math.cos(a) * length) / steps;
    }
    const pos: number[] = [];
    const tri = (a: V3, b: V3, c: V3) => pos.push(...a, ...b, ...c);
    if (steps === 1) {
      const [w, mid] = [width / 2, wide * length];
      tri([0, 0, 0], [0, y, z], [w, 0, mid]);
      tri([0, 0, 0], [-w, 0, mid], [0, y, z]);
    } else rows.slice(1).forEach((far, i) => {
      const near = rows[i];
      if (far.length === 1) return void (tri(near[0], far[0], near[1]), tri(near[1], far[0], near[2]));
      for (const k of [0, 1]) (tri(near[k], far[k], near[k + 1]), tri(near[k + 1], far[k], far[k + 1]));
    });
    const top = new BufferGeometry();
    top.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    const smoothTop = mergeVertices(top);
    smoothTop.computeVertexNormals();
    const under = smoothTop.clone();
    under.setIndex(Array.from(under.index!.array).reverse());
    under.computeVertexNormals();
    return this.add(mergeGeometries([smoothTop, under])!.rotateX(-lift).rotateY(turn), color, pose, foot);
  }

  /**
   * A piece of rising ground, round, of radius r: `height(x, z)` says how high it is. Hills, dunes, mountains,
   * and what lies on them: the same shape drawn again a little higher, sunk where it shouldn't show.
   * Triangles: around × (2 × rings - 1).
   */
  mound(r: number, height: (x: number, z: number) => number, color: string, pose: Pose = {}, { rings = 6, around = 22, foot }: { rings?: number; around?: number; foot?: string } = {}): this {
    const pos: number[] = [0, height(0, 0), 0];
    const faces: number[] = [];
    for (let i = 1; i <= rings; i++) {
      for (let j = 0; j < around; j++) {
        // Turned half a step each ring: rounder ridges than a straight grid.
        const a = ((j + (i % 2) / 2) / around) * Math.PI * 2;
        const [x, z] = [(Math.sin(a) * r * i) / rings, (Math.cos(a) * r * i) / rings];
        pos.push(x, height(x, z), z);
        const at = (ring: number, k: number) => 1 + (ring - 1) * around + ((k + around) % around);
        if (i === 1) faces.push(0, at(1, j), at(1, j + 1));
        else if (i % 2) faces.push(at(i - 1, j), at(i, j), at(i - 1, j + 1), at(i, j), at(i, j + 1), at(i - 1, j + 1));
        else faces.push(at(i - 1, j), at(i, j), at(i, j + 1), at(i - 1, j), at(i, j + 1), at(i - 1, j + 1));
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(faces);
    g.computeVertexNormals();
    return this.add(g, color, pose, foot);
  }

  /** A flat piece with four corners, in order, seen from the side that `out` points to. */
  sheet(corners: readonly [V3, V3, V3, V3], color: string, out: V3, pose: Pose = {}): this {
    const [a, b, c, d] = corners.map((p) => new Vector3(...p));
    const facing = b.clone().sub(a).cross(c.clone().sub(a)).dot(new Vector3(...out)) > 0;
    const order = facing ? [a, b, c, a, c, d] : [a, c, b, a, d, c];
    const g = new BufferGeometry().setFromPoints(order);
    g.computeVertexNormals();
    return this.add(g, color, pose);
  }

  /** Lets the whole model sway in the breeze (engine/light.ts), more the higher up: `k` units at a height of 1. */
  sway(k: number): this {
    this.swaying = k;
    return this;
  }
  private swaying = 0;

  /** Numbers in chunky strokes, `size` tall, centred on `at` and facing +z. */
  digits(text: string, size: number, color: string, pose: Pose = {}): this {
    const w = size * 0.5;
    const t = size * 0.13;
    const seg: Record<string, [number, number, boolean]> = {
      a: [0, size, true], g: [0, size / 2, true], d: [0, 0, true],
      f: [-w / 2, size * 0.5, false], b: [w / 2, size * 0.5, false], e: [-w / 2, 0, false], c: [w / 2, 0, false],
    };
    return this.group(pose, () => {
      [...text].forEach((ch, i) => {
        const x = (i - (text.length - 1) / 2) * size * 0.8;
        for (const k of DIGITS[ch] ?? '') {
          const [sx, sy, flat] = seg[k];
          if (flat) this.box(w + t, t, t, color, { at: [x + sx, sy, 0] }, 0);
          else this.box(t, size / 2 + t, t, color, { at: [x + sx, sy, 0] }, 0);
        }
      });
    });
  }

  build(): BufferGeometry {
    const g = mergeGeometries(this.parts);
    if (!g) throw new Error('A model needs at least one shape');
    if (this.swaying) {
      const pos = g.getAttribute('position');
      // Rising faster than the height, so feet stay put and trunks bend.
      const sway = Float32Array.from({ length: pos.count }, (_, i) => this.swaying * Math.max(0, pos.getY(i)) ** 1.5);
      g.setAttribute('sway', new BufferAttribute(sway, 1));
    }
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

/** What can't be walked through, in the model's own space: a circle or a box, off-centre if need be. */
export type Footprint = { x?: number; z?: number } & ({ r: number } | { w: number; d: number });

export interface Model {
  draw(b: Builder): void;
  /** Leave out for things you can walk over or through. */
  solid?: Footprint | Footprint[];
}
