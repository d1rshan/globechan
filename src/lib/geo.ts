import type { Feature, Geometry, Position } from 'geojson';
import { geoContains } from 'd3-geo';

export const EARTH_RADIUS_KM = 6371.0088;
type Vec = [number, number, number];

const toRad = (d: number) => (d * Math.PI) / 180;
function toVec(lng: number, lat: number): Vec {
  const φ = toRad(lat);
  const λ = toRad(lng);
  return [Math.cos(φ) * Math.cos(λ), Math.cos(φ) * Math.sin(λ), Math.sin(φ)];
}
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: Vec) => Math.hypot(a[0], a[1], a[2]);
const angle = (a: Vec, b: Vec) => Math.atan2(len(cross(a, b)), dot(a, b));

/** Great-circle distance in km. */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  return angle(toVec(lng1, lat1), toVec(lng2, lat2)) * EARTH_RADIUS_KM;
}

/** Angular distance (radians) from p to the great-circle arc a→b. */
function pointToArc(p: Vec, a: Vec, b: Vec): number {
  const n = cross(a, b);
  const nl = len(n);
  if (nl < 1e-12) return angle(p, a);
  const nn: Vec = [n[0] / nl, n[1] / nl, n[2] / nl];
  const s = dot(p, nn);
  // Projection of p onto the arc's great circle.
  const c: Vec = [p[0] - s * nn[0], p[1] - s * nn[1], p[2] - s * nn[2]];
  if (dot(cross(a, c), nn) >= 0 && dot(cross(c, b), nn) >= 0) return Math.asin(Math.min(1, Math.abs(s)));
  return Math.min(angle(p, a), angle(p, b));
}

function rings(geom: Geometry): Position[][] {
  if (geom.type === 'Polygon') return geom.coordinates;
  if (geom.type === 'MultiPolygon') return geom.coordinates.flat();
  return [];
}

/** Distance in km from a point to a country: 0 if inside, else to the nearest border segment. */
export function distanceToFeatureKm(feature: Feature, lat: number, lng: number): number {
  if (geoContains(feature, [lng, lat])) return 0;
  const p = toVec(lng, lat);
  let best = Infinity;
  for (const ring of rings(feature.geometry)) {
    let prev = toVec(ring[0][0], ring[0][1]);
    for (let i = 1; i < ring.length; i++) {
      const cur = toVec(ring[i][0], ring[i][1]);
      const d = pointToArc(p, prev, cur);
      if (d < best) best = d;
      prev = cur;
    }
  }
  return best * EARTH_RADIUS_KM;
}

/** Camera altitude (globe radii) that frames a country of the given area without making it trivial. */
export function cameraAltitudeFor(areaKm2: number): number {
  return Math.max(0.9, Math.min(2.4, 0.75 + Math.sqrt(areaKm2) / 1800));
}
