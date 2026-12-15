/**
 * Pure geometry for the pastel globe: turns country polygons into one merged, slightly
 * extruded land mesh plus border lines, as plain typed arrays. No DOM and no WebGL, so
 * it runs in a Web Worker (src/lib/globe-worker.ts) and keeps the page responsive while
 * the globe is built.
 */
import './window-shim';
import ConicPolygonGeometry from 'three-conic-polygon-geometry';
import type { Geometry, Position } from 'geojson';

import { BORDER_R, LAND_BOTTOM, LAND_TOP, toXYZ, type LandBuffers } from './globe-coords';

export type { LandBuffers };

function polygonsOf(geom: Geometry): Position[][][] {
  if (geom.type === 'Polygon') return [geom.coordinates];
  if (geom.type === 'MultiPolygon') return geom.coordinates;
  return [];
}

export function buildLand(geometries: Geometry[], resolution = 5): LandBuffers {
  const pos: Float32Array[] = [];
  const nor: Float32Array[] = [];
  const cty: Float32Array[] = [];
  const idx: Uint32Array[] = [];
  let vCount = 0;
  let iCount = 0;
  const lines: number[] = [];
  const lineC: number[] = [];

  geometries.forEach((geom, ci) => {
    for (const poly of polygonsOf(geom)) {
      // Sides + top cap; the bottom is hidden inside the sea.
      const g = new ConicPolygonGeometry(poly, LAND_BOTTOM, LAND_TOP, false, true, true, resolution);
      const p = g.getAttribute('position').array as Float32Array;
      const n = g.getAttribute('normal').array as Float32Array;
      const ind = g.getIndex()!.array;
      const vc = p.length / 3;
      pos.push(p instanceof Float32Array ? p : new Float32Array(p));
      nor.push(n instanceof Float32Array ? n : new Float32Array(n));
      cty.push(new Float32Array(vc).fill(ci));
      const shifted = new Uint32Array(ind.length);
      for (let k = 0; k < ind.length; k++) shifted[k] = ind[k] + vCount;
      idx.push(shifted);
      vCount += vc;
      iCount += ind.length;
      g.dispose();

      for (const ring of poly) {
        for (let k = 1; k < ring.length; k++) {
          const [lng0, lat0] = ring[k - 1];
          const [lng1, lat1] = ring[k];
          lines.push(...toXYZ(lat0, lng0, BORDER_R), ...toXYZ(lat1, lng1, BORDER_R));
          lineC.push(ci, ci);
        }
      }
    }
  });

  const cat = (parts: Float32Array[], len: number) => {
    const out = new Float32Array(len);
    let o = 0;
    for (const a of parts) {
      out.set(a, o);
      o += a.length;
    }
    return out;
  };
  const index = new Uint32Array(iCount);
  let o = 0;
  for (const a of idx) {
    index.set(a, o);
    o += a.length;
  }
  return {
    position: cat(pos, vCount * 3),
    normal: cat(nor, vCount * 3),
    country: cat(cty, vCount),
    index,
    linePosition: new Float32Array(lines),
    lineCountry: new Float32Array(lineC),
  };
}
