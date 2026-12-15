/// <reference lib="webworker" />
/**
 * Builds the land mesh off the main thread so the loading screen stays smooth.
 * Receives country geometries and returns typed arrays (transferred, not copied).
 */
import type { Geometry } from 'geojson';
import { buildLand } from './globe-mesh';

self.onmessage = (e: MessageEvent<Geometry[]>) => {
  const b = buildLand(e.data);
  (self as unknown as Worker).postMessage(b, [
    b.position.buffer,
    b.normal.buffer,
    b.country.buffer,
    b.index.buffer,
    b.linePosition.buffer,
    b.lineCountry.buffer,
  ]);
};
