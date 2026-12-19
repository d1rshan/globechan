/**
 * The globe's map data and land mesh, loaded as early as possible and kept small (no
 * three.js), so it starts the moment a game page's script runs, while the big globe chunk
 * is still downloading.
 *
 * Building the mesh is the slow part of loading (most of a second on a laptop, a few on a
 * phone), so the result is kept in Cache Storage: from the second visit on, the globe
 * appears as soon as three.js is ready. The cache key is a hash of the map file plus the
 * worker's (content-hashed) URL, so new map data or new mesh code rebuilds it.
 */
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { feature as topoFeature, neighbors } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { LandBuffers } from './globe-coords';
// The worker's bundled, content-hashed URL: it changes whenever the mesh code does.
import workerUrl from './globe-worker.ts?worker&url';

export type CountryFeature = Feature<Geometry, { id: string }>;

export interface LandData {
  features: CountryFeature[];
  /** Each feature's neighbours (by index), for the map colouring. */
  neighbors: number[][];
  land: LandBuffers;
}

/** Must match the preload in Base.astro (same URL, mode and credentials) so it is reused. */
export const TOPO_URL = '/data/countries.topo.json';
const CACHE = 'globechan-globe';

let landPromise: Promise<LandData> | null = null;

export function loadLand(): Promise<LandData> {
  landPromise ??= (async () => {
    // Warm the HTTP cache with the worker's code while the map downloads, so a cache miss
    // can start it at once. The worker itself only starts on a miss: a repeat visit
    // shouldn't spin up a thread and compile ~200 KB of code just to throw it away.
    void fetch(workerUrl).catch(() => {});
    const r = await fetch(TOPO_URL);
    if (!r.ok) throw new Error(`Could not load map data (${r.status})`);
    const text = await r.text();
    const key = new Request(`/__globe-mesh/${hash(text + workerUrl)}`);
    const cached = readCache(key);
    const topo = JSON.parse(text) as Topology;
    const obj = Object.values(topo.objects)[0] as GeometryCollection;
    const fc = topoFeature(topo, obj) as unknown as FeatureCollection<Geometry, { id: string }>;
    const features = fc.features.map((f) => ({ ...f, properties: { id: String(f.properties?.id ?? f.id) } }));
    let land = await cached;
    if (!land) {
      const mesher = startMesher();
      try {
        land = await mesher.build(features.map((f) => f.geometry));
      } finally {
        mesher.stop();
      }
      void writeCache(key, land);
    }
    return { features, neighbors: neighbors(obj.geometries), land };
  })();
  // Let a failed load be retried on the next call.
  landPromise.catch(() => (landPromise = null));
  return landPromise;
}

/** Builds the mesh in a Web Worker, or on the main thread if workers fail. */
function startMesher(): { build(geoms: Geometry[]): Promise<LandBuffers>; stop(): void } {
  const local = (geoms: Geometry[]) => import('./globe-mesh').then((m) => m.buildLand(geoms));
  let worker: Worker | null = null;
  let failed = false;
  let pending: ((r: Promise<LandBuffers> | LandBuffers) => void) | null = null;
  let geomsSent: Geometry[] = [];
  try {
    worker = new Worker(workerUrl, { type: 'module' });
    worker.onmessage = (e: MessageEvent<LandBuffers>) => pending?.(e.data);
    worker.onerror = (e) => {
      e.preventDefault();
      failed = true;
      pending?.(local(geomsSent));
    };
  } catch {
    failed = true;
  }
  return {
    build(geoms) {
      if (failed || !worker) return local(geoms);
      geomsSent = geoms;
      return new Promise((resolve) => {
        pending = resolve;
        worker!.postMessage(geoms);
      });
    },
    stop() {
      worker?.terminate();
    },
  };
}

// --- the mesh cache ---------------------------------------------------------------------

const PARTS = ['position', 'normal', 'country', 'index', 'linePosition', 'lineCountry'] as const;

/** FNV-1a: only needs to tell versions of the map apart. */
function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

async function readCache(key: Request): Promise<LandBuffers | null> {
  try {
    if (typeof caches === 'undefined') return null;
    const res = await (await caches.open(CACHE)).match(key);
    if (!res) return null;
    // Layout: six uint32 lengths (in elements), then each array's bytes in PARTS order.
    const buf = await res.arrayBuffer();
    const lens = new Uint32Array(buf, 0, PARTS.length);
    let o = PARTS.length * 4;
    const out = {} as Record<(typeof PARTS)[number], Float32Array | Uint32Array>;
    PARTS.forEach((p, i) => {
      out[p] = p === 'index' ? new Uint32Array(buf, o, lens[i]) : new Float32Array(buf, o, lens[i]);
      o += lens[i] * 4;
    });
    if (o !== buf.byteLength) return null;
    return out as unknown as LandBuffers;
  } catch {
    return null;
  }
}

async function writeCache(key: Request, land: LandBuffers): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const lens = new Uint32Array(PARTS.map((p) => land[p].length));
    const body = new Blob([lens, ...PARTS.map((p) => land[p] as Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer>)]);
    const cache = await caches.open(CACHE);
    // Only the current mesh is worth keeping.
    for (const old of await cache.keys()) await cache.delete(old);
    await cache.put(key, new Response(body, { headers: { 'Content-Type': 'application/octet-stream' } }));
  } catch {
    /* storage full or blocked: it just rebuilds next time */
  }
}
