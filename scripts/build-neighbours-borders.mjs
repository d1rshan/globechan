// Extract shared arcs from the committed Natural Earth topology. See docs/neighbours.md.
import { readFileSync, writeFileSync } from 'node:fs';
import { neighbors } from 'topojson-client';

const topology = JSON.parse(readFileSync('public/data/countries.topo.json', 'utf8'));
const countries = JSON.parse(readFileSync('src/data/countries.json', 'utf8'));
const pool = new Set(countries.filter((country) => country.inPool).map((country) => country.id));
const { geometries } = Object.values(topology.objects)[0];
const adjacent = neighbors(geometries);
const graph = Object.fromEntries([...pool].sort().map((id) => [id, new Set()]));

function connect(a, b) {
  graph[a].add(b);
  graph[b].add(a);
}

for (const [i, { id: a }] of geometries.entries()) {
  if (!pool.has(a)) continue;
  for (const j of adjacent[i]) {
    const { id: b } = geometries[j];
    if (pool.has(b) && a < b) connect(a, b);
  }
}

// Keep the mainland border outside Kashmir even where the separate disputed feature obscures it.
connect('IND', 'CHN');
// Simplification drops the short Botswana–Zambia boundary in the Zambezi.
connect('BWA', 'ZMB');
// The overview map omits Spain’s small land boundaries with Morocco in North Africa.
connect('ESP', 'MAR');

const entries = Object.entries(graph).map(([id, ids]) => `  "${id}": ${JSON.stringify([...ids].sort())}`);
writeFileSync('src/data/neighbours-borders.json', `{\n${entries.join(',\n')}\n}\n`);
