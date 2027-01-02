import { describe, expect, it } from 'vitest';
import { BORDER_GRAPH, difficulty, shortestRoutesFrom } from '../src/lib/border-hop';

describe('land borders', () => {
  it('keeps the 303-edge route graph symmetric and free of self edges', () => {
    expect(Object.values(BORDER_GRAPH).reduce((sum, neighbours) => sum + neighbours.length, 0) / 2).toBe(303);
    for (const [id, neighbours] of Object.entries(BORDER_GRAPH)) {
      expect(neighbours).not.toContain(id);
      for (const neighbour of neighbours) expect(BORDER_GRAPH[neighbour]).toContain(id);
    }
  });
  it('keeps land borders and enclaves but not seas', () => {
    expect(BORDER_GRAPH.FRA).toContain('DEU');
    expect(BORDER_GRAPH.IND).toContain('CHN');
    expect(BORDER_GRAPH.ZAF).toContain('LSO');
    expect(BORDER_GRAPH.ITA).toContain('VAT');
    expect(BORDER_GRAPH.GBR).not.toContain('FRA');
    expect(BORDER_GRAPH.USA).not.toContain('RUS');
    expect(BORDER_GRAPH.FRA).not.toContain('BRA');
    expect(BORDER_GRAPH.FRA).not.toContain('SUR');
    expect(BORDER_GRAPH.MYS).not.toContain('BRN');
    expect(BORDER_GRAPH.MYS).not.toContain('IDN');
    expect(BORDER_GRAPH.RUS).not.toContain('POL');
    expect(BORDER_GRAPH.AZE).not.toContain('TUR');
    expect(shortestRoutesFrom('THA')('BRN')).toBeNull();
  });
  it('finds a shortest path without cycling and handles disconnected or unknown nodes', () => {
    const graph = { A: ['B', 'C'], B: ['A', 'C', 'D'], C: ['A', 'B'], D: ['B'], E: [] };
    const pathTo = shortestRoutesFrom('A', graph);
    expect(pathTo('D')).toEqual(['A', 'B', 'D']);
    expect(pathTo('C')).toEqual(['A', 'C']);
    expect(pathTo('A')).toEqual(['A']);
    expect(pathTo('E')).toBeNull();
    expect(pathTo('Z')).toBeNull();
    expect(shortestRoutesFrom('Z', graph)('A')).toBeNull();
    expect([2, 3, 4, 5, 6].map(difficulty)).toEqual(['easy', 'easy', 'medium', 'medium', 'hard']);
  });
});
