/**
 * The land, painted: one canvas with the country's patches, rivers and roads, laid over the
 * island and drawn small as the minimap too.
 */
import { bounds, nearest, random, smooth } from '../geometry';
import { C } from '../kit/palette';
import type { CountryWorld, Vec2 } from '../types';

/** The square of the world a painting covers. */
export interface Frame {
  x: number;
  z: number;
  size: number;
}

const SAND = '#f8ebc8';

export function frameOf(points: readonly Vec2[], margin: number): Frame {
  const b = bounds(points);
  const size = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) + margin * 2;
  return { x: (b.minX + b.maxX - size) / 2, z: (b.minZ + b.maxZ - size) / 2, size };
}

function canvas(px: number, frame: Frame) {
  const el = document.createElement('canvas');
  el.width = el.height = px;
  const ctx = el.getContext('2d')!;
  const k = px / frame.size;
  // Draw in world units from here on.
  ctx.setTransform(k, 0, 0, k, -frame.x * k, -frame.z * k);
  ctx.lineCap = ctx.lineJoin = 'round';
  return { el, ctx };
}

function trace(ctx: CanvasRenderingContext2D, line: readonly Vec2[], closed = false) {
  ctx.beginPath();
  line.forEach(([x, z], i) => (i ? ctx.lineTo(x, z) : ctx.moveTo(x, z)));
  if (closed) ctx.closePath();
}

function stroke(ctx: CanvasRenderingContext2D, color: string, width: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function dab(ctx: CanvasRenderingContext2D, color: string, x: number, z: number, rx: number, rz = rx, turn = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, z, rx, rz, turn, 0, 7);
  ctx.fill();
}

/** Points along a line, one every `gap` units, with the way across it there. */
function along(line: readonly Vec2[], gap: number, fn: (x: number, z: number, nx: number, nz: number) => void) {
  let left = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1];
    const [dx, dz] = [line[i][0] - ax, line[i][1] - az];
    const long = Math.hypot(dx, dz) || 1;
    for (; left < long; left += gap) fn(ax + (dx * left) / long, az + (dz * left) / long, -dz / long, dx / long);
    left -= long;
  }
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** `a` with `t` of `b` in it, seen through at `alpha`. */
const mix = (a: string, b: string, t: number, alpha = 1) => {
  const [p, q] = [rgb(a), rgb(b)];
  return `rgba(${p.map((v, i) => Math.round(v + (q[i] - v) * t)).join(',')},${alpha})`;
};

export function paintLand(world: CountryWorld, coast: readonly Vec2[], frame: Frame, px: number): HTMLCanvasElement {
  const { el, ctx } = canvas(px, frame);
  const { base, patches, rivers, roads } = world.ground;
  const rnd = random(7);
  const spread = (v: number) => (rnd() - 0.5) * 2 * v;
  const anywhere = (): Vec2 => [frame.x + rnd() * frame.size, frame.z + rnd() * frame.size];
  ctx.fillStyle = base;
  ctx.fillRect(frame.x, frame.z, frame.size, frame.size);
  for (const { at, radius, color } of patches) {
    // Lobes around the middle, so no patch is a plain circle.
    for (let i = 0; i < 9; i++) {
      const [a, off] = [(i / 8) * Math.PI * 2 + spread(0.3), i === 8 ? 0 : radius * (0.3 + rnd() * 0.25)];
      const r = i === 8 ? radius : radius * (0.5 + rnd() * 0.25);
      const [x, z] = [at[0] + Math.cos(a) * off, at[1] + Math.sin(a) * off];
      const g = ctx.createRadialGradient(x, z, r * 0.35, x, z, r);
      g.addColorStop(0, `${color}e6`);
      g.addColorStop(1, `${color}00`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, z - r, r * 2, r * 2);
    }
  }
  /** The colour of the land around here. */
  const landAt = ([x, z]: Vec2) => patches.findLast((p) => Math.hypot(p.at[0] - x, p.at[1] - z) < p.radius * 0.72)?.color ?? base;
  // Meadow patches in a second tone: clumps of soft-edged blobs, a sunlit or a deeper shade of the land they're on.
  for (let i = 0; i < 260; i++) {
    const at = anywhere();
    const color = i % 3 ? mix(landAt(at), '#6fbf8b', 0.22, 0.3) : mix(landAt(at), '#fffbe0', 0.6, 0.42);
    const size = 1.2 + rnd() * 2.6;
    // One path, so the blobs of a clump don't darken where they overlap.
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let k = 0; k < 7; k++) {
      const [x, z, r] = [at[0] + spread(size * 1.5), at[1] + spread(size), size * (0.4 + rnd() * 0.6)];
      ctx.moveTo(x + r, z);
      ctx.ellipse(x, z, r, r * 0.8, 0, 0, 7);
    }
    ctx.fill();
  }
  // Specks in little groups: seeds, petals, pebbles.
  for (let i = 0; i < 1500; i++) {
    const at = anywhere();
    const color = i % 2 ? mix(landAt(at), '#ffffff', 0.75, 0.8) : mix(landAt(at), '#5da67c', 0.35, 0.5);
    for (let k = 0; k < 4; k++) dab(ctx, color, at[0] + spread(0.9), at[1] + spread(0.9), 0.05 + rnd() * 0.09);
  }

  for (const r of rivers) {
    const line = smooth(r.points, false);
    // Banks: grass wears into sand, damp at the water.
    along(line, 0.7, (x, z, nx, nz) => {
      for (const s of [-1, 1]) {
        const off = s * (r.width / 2 + 0.7 + spread(0.45));
        dab(ctx, mix(SAND, base, 0.25, 0.8), x + nx * off, z + nz * off, 0.5 + rnd() * 0.5);
      }
    });
    trace(ctx, line);
    stroke(ctx, SAND, r.width + 1.6);
    stroke(ctx, '#e6d6ae', r.width + 0.7);
    stroke(ctx, C.river, r.width);
  }

  // Every road's edge first, so crossings join up.
  const lines = roads.map((r) => ({ line: smooth(r.points, false), width: r.width ?? 3 }));
  for (const { line, width } of lines) {
    // Trodden bare in places beside the road.
    along(line, 0.55, (x, z, nx, nz) => {
      for (const s of [-1, 1]) {
        const off = s * (width / 2 + spread(0.35));
        dab(ctx, mix('#eadcb8', base, 0.2, 0.55), x + nx * off, z + nz * off, 0.3 + rnd() * 0.55, 0.3 + rnd() * 0.3, rnd() * 3);
      }
    });
    trace(ctx, line);
    stroke(ctx, '#ead9b2', width + 0.35);
  }
  for (const { line, width } of lines) {
    trace(ctx, line);
    stroke(ctx, C.road, width);
  }
  for (const { line, width } of lines) {
    // Two faint cart tracks, dust, and small stones towards the sides.
    along(line, 0.5, (x, z, nx, nz) => {
      for (const s of [-1, 1]) dab(ctx, 'rgba(226,207,164,0.2)', x + nx * s * 0.55 + spread(0.06), z + nz * s * 0.55 + spread(0.06), 0.42, 0.17, Math.atan2(-nx, nz));
      if (rnd() < 0.3) dab(ctx, 'rgba(255,255,255,0.6)', x + nx * spread(width * 0.45), z + nz * spread(width * 0.45), 0.2 + rnd() * 0.5, 0.12 + rnd() * 0.2, rnd() * 3);
      if (rnd() < 0.5) {
        const off = (rnd() < 0.5 ? -1 : 1) * width * (0.36 + rnd() * 0.17);
        const [px, pz, r] = [x + nx * off, z + nz * off, 0.07 + rnd() * 0.11];
        dab(ctx, '#cdbd98', px + 0.03, pz + 0.05, r * 1.25, r, 0.4);
        dab(ctx, rnd() < 0.5 ? '#f3ecdc' : '#dcdbe6', px, pz, r * 1.15, r * 0.9, 0.4);
      }
    });
    // Grass creeping back over the edge.
    along(line, 0.9, (x, z, nx, nz) => {
      const s = rnd() < 0.5 ? -1 : 1;
      const off = s * (width / 2 + 0.3 + spread(0.12));
      const at: Vec2 = [x + nx * off, z + nz * off];
      if (rnd() < 0.6 && !lines.some((l) => l.line !== line && nearest(at, l.line, false).d < l.width / 2 + 0.5)) dab(ctx, mix(landAt(at), base, 0.4, 0.85), ...at, 0.18 + rnd() * 0.26);
    });
  }

  // The beach: grass, then dry sand in uneven tongues, then damp sand at the edge.
  along([...coast, coast[0]], 0.8, (x, z, nx, nz) => {
    for (const s of [-1, 1]) dab(ctx, mix(SAND, base, 0.12, 0.5), x + nx * s * (1.7 + spread(0.9)), z + nz * s * (1.7 + spread(0.9)), 0.7 + rnd() * 0.9);
  });
  trace(ctx, coast, true);
  stroke(ctx, SAND, 3.6);
  stroke(ctx, '#f3e2b8', 0.9);
  along([...coast, coast[0]], 1.1, (x, z, nx, nz) => {
    const off = 0.5 + rnd() * 1.6;
    for (const s of [-1, 1]) dab(ctx, ['#ffffff', '#ecd7a4', '#ffcfb0'][Math.floor(rnd() * 3)], x + nx * s * off, z + nz * s * off, 0.06 + rnd() * 0.08);
  });
  return el;
}

/** Fine grain that repeats over the land: the painting alone is too coarse near your feet. Grey, to multiply with. */
export function paintGrain(px: number): HTMLCanvasElement {
  const { el, ctx } = canvas(px, { x: 0, z: 0, size: 1 });
  const rnd = random(3);
  ctx.fillStyle = '#ececec';
  ctx.fillRect(0, 0, 1, 1);
  for (let i = 0; i < 230; i++) {
    const [x, z, r, turn] = [rnd(), rnd(), 0.004 + rnd() * 0.012, rnd() * 3];
    const color = i % 3 ? 'rgba(255,255,255,0.55)' : 'rgba(190,196,200,0.5)';
    // Again past each side, so the edges meet.
    for (const ox of [-1, 0, 1]) for (const oz of [-1, 0, 1]) dab(ctx, color, x + ox, z + oz, r * (i % 4 ? 1 : 2), r * 0.7, turn);
  }
  return el;
}

/** The country's shape cut out of its painting, for the minimap. */
export function paintMap(land: HTMLCanvasElement, coast: readonly Vec2[], frame: Frame, px: number): HTMLCanvasElement {
  const { el, ctx } = canvas(px, frame);
  trace(ctx, coast, true);
  ctx.save();
  ctx.clip();
  ctx.drawImage(land, frame.x, frame.z, frame.size, frame.size);
  ctx.restore();
  stroke(ctx, '#ffffff', frame.size * 0.02);
  return el;
}
