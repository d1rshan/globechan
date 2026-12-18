#!/usr/bin/env node
/**
 * Draws a small silhouette icon for each blitz region from the real country shapes:
 *
 *   npm run build:icons
 *
 * Output: src/data/region-icons.json, { [regionId]: "<svg path d>" } in a 48x48 box.
 * Each region is its countries merged into one outline, seen from straight above its
 * middle (azimuthal equal-area), simplified, with tiny islands dropped so it reads at 24px.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoAzimuthalEqualArea, geoCentroid } from 'd3-geo';
import { merge } from 'topojson-client';
import simplify from 'simplify-js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const topo = JSON.parse(readFileSync(join(root, 'public/data/countries.topo.json'), 'utf8'));
const countries = JSON.parse(readFileSync(join(root, 'src/data/countries.json'), 'utf8'));
const byId = new Map(countries.map((c) => [c.id, c]));
const geoms = Object.values(topo.objects)[0].geometries;

const SIZE = 48;
const PAD = 3;

/**
 * Which countries make up each icon. Russia goes with Asia, where most of it is; Europe
 * keeps only the land inside a box, so the icon is the familiar crop.
 */
const REGIONS = {
  europe: { pick: (c) => c.continent === 'Europe' && c.id !== 'RUS', clip: [-25, 34, 42, 72] },
  asia: { pick: (c) => c.continent === 'Asia' || c.id === 'RUS', minArea: 2.5 },
  africa: { pick: (c) => c.continent === 'Africa' },
  'north-america': { pick: (c) => c.continent === 'North America', minArea: 2.5 },
  'south-america': { pick: (c) => c.continent === 'South America' },
  oceania: { pick: (c) => c.continent === 'Oceania' && c.lng > 100, minArea: 3 },
};

const r1 = (n) => Math.round(n * 10) / 10;

function ringArea(pts) {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j].x + pts[i].x) * (pts[j].y - pts[i].y);
  return Math.abs(a / 2);
}

const out = {};
for (const [id, def] of Object.entries(REGIONS)) {
  const parts = geoms.filter((g) => {
    const c = byId.get(g.id);
    if (!c || !def.pick(c)) return false;
    if (!def.clip) return true;
    const [w, s, e, n] = def.clip;
    return c.lng >= w && c.lng <= e && c.lat >= s && c.lat <= n;
  });
  let shape = merge(topo, parts);
  if (def.clip) {
    // Overseas parts (French Guiana, Réunion…) would shrink Europe to a speck.
    const [w, s, e, n] = def.clip;
    const inBox = (poly) => {
      const [x, y] = geoCentroid({ type: 'Polygon', coordinates: poly });
      return x >= w && x <= e && y >= s && y <= n;
    };
    shape = { type: 'MultiPolygon', coordinates: shape.coordinates.filter(inBox) };
  }
  const [lng, lat] = geoCentroid(shape);
  const proj = geoAzimuthalEqualArea().rotate([-lng, -lat]);
  proj.fitExtent(
    [
      [PAD, PAD],
      [SIZE - PAD, SIZE - PAD],
    ],
    shape
  );

  const polys = shape.type === 'MultiPolygon' ? shape.coordinates : [shape.coordinates];
  let d = '';
  for (const poly of polys) {
    poly.forEach((ring, ri) => {
      const pts = ring.map((p) => {
        const [x, y] = proj(p);
        return { x, y };
      });
      const area = ringArea(pts);
      // Holes and specks too small to see at icon size.
      if (area < (ri === 0 ? (def.minArea ?? 1.2) : 2)) return;
      const s = simplify(pts, 0.28, true).map((p) => ({
        x: Math.min(SIZE, Math.max(0, r1(p.x))),
        y: Math.min(SIZE, Math.max(0, r1(p.y))),
      }));
      if (s.length < 3) return;
      d += 'M' + s.map((p) => `${p.x} ${p.y}`).join('L') + 'Z';
    });
  }
  out[id] = d;
  console.log(id, d.length, 'chars');
}

writeFileSync(join(root, 'src/data/region-icons.json'), JSON.stringify(out, null, 1) + '\n');
