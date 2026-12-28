import { describe, expect, it } from 'vitest';
import { BORDER_GRAPH, difficulty, shortestRoute } from '../src/lib/border-hop';

describe('land borders', () => {
  it('is symmetric and has no self edges', () => {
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
    expect(shortestRoute('THA', 'BRN')).toBeNull();
  });
  it('finds a shortest path without cycling and handles disconnected or unknown nodes', () => {
    const graph = { A: ['B', 'C'], B: ['A', 'C', 'D'], C: ['A', 'B'], D: ['B'], E: [] };
    expect(shortestRoute('A', 'D', graph)).toEqual(['A', 'B', 'D']);
    expect(shortestRoute('A', 'A', graph)).toEqual(['A']);
    expect(shortestRoute('A', 'E', graph)).toBeNull();
    expect(shortestRoute('A', 'Z', graph)).toBeNull();
    expect([2, 3, 4, 5, 6].map(difficulty)).toEqual(['easy', 'easy', 'medium', 'medium', 'hard']);
  });
});
