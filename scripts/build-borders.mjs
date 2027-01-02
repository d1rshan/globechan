#!/usr/bin/env node
// Extract shared *arcs*, not touching vertices, from the committed Natural Earth topology.
// Only the game's answer-pool features are included; excluded territories do not become
// shortcuts between their neighbours. See docs/border-hop.md for the conventions.
import { readFileSync, writeFileSync } from 'node:fs';
import { neighbors } from 'topojson-client';

const topology = JSON.parse(readFileSync('public/data/countries.topo.json', 'utf8'));
const pool = new Set(JSON.parse(readFileSync('src/data/countries.json', 'utf8')).filter(c => c.inPool).map(c => c.id));
const geometries = topology.objects.in.geometries;
const adjacent = neighbors(geometries);
// Country-level nodes cannot distinguish metropolitan France from French Guiana.
// Exclude edges on disconnected territory to avoid teleporting between landmasses:
// French Guiana, Malaysian Borneo, Kaliningrad and Nakhchivan.
const overseas = new Set(['BRA:FRA', 'FRA:SUR', 'BRN:MYS', 'IDN:MYS', 'LTU:RUS', 'POL:RUS', 'AZE:TUR']);
const graph = Object.fromEntries(geometries.filter(g => pool.has(g.id)).map(g => [g.id, []]));
for (const [i, feature] of geometries.entries()) {
  if (!graph[feature.id]) continue;
  graph[feature.id] = adjacent[i].map(j => geometries[j].id).filter(id => id in graph && !overseas.has([id, feature.id].sort().join(':'))).sort();
}
// Natural Earth separates Kashmir; India and China also share mainland borders outside it.
for (const [a, b] of [['IND', 'CHN']]) { if (!graph[a].includes(b)) graph[a].push(b); if (!graph[b].includes(a)) graph[b].push(a); graph[a].sort(); graph[b].sort(); }
writeFileSync('src/data/borders.json', JSON.stringify(graph, null, 2) + '\n');
