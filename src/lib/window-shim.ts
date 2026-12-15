// three-conic-polygon-geometry reads `window.THREE` when it loads, which throws inside a
// Web Worker (and in Node). Give it a `window` so the geometry can be built off the main thread.
const g = globalThis as unknown as { window?: unknown };
g.window ??= globalThis;
export {};
