/** Shared globe constants and lat/lng <-> xyz conversion (main thread and worker). */

/** Globe radius in world units. Camera altitude is measured in these radii. */
export const R = 100;
/** Land tiles start just under the sea and rise a little above it, like clay tiles. */
export const LAND_BOTTOM = R * 0.994;
export const LAND_TOP = R * 1.009;
export const BORDER_R = LAND_TOP + 0.05;

/** Same convention as three-conic-polygon-geometry (y is up, lng 0 faces +z). */
export function toXYZ(lat: number, lng: number, r: number): [number, number, number] {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((90 - lng) * Math.PI) / 180;
  return [r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta)];
}

export function toLatLng(x: number, y: number, z: number): { lat: number; lng: number } {
  const r = Math.hypot(x, y, z) || 1;
  const lat = 90 - (Math.acos(Math.max(-1, Math.min(1, y / r))) * 180) / Math.PI;
  let lng = 90 - (Math.atan2(z, x) * 180) / Math.PI;
  if (lng > 180) lng -= 360;
  if (lng < -180) lng += 360;
  return { lat, lng };
}

export interface LandBuffers {
  position: Float32Array;
  normal: Float32Array;
  /** Index of the feature each vertex belongs to (looks up colour and lift on the GPU). */
  country: Float32Array;
  index: Uint32Array;
  linePosition: Float32Array;
  lineCountry: Float32Array;
}
