import { describe, expect, it } from 'vitest';
import { POOL } from '../src/lib/countries';
import { BORDER_GRAPH } from '../src/lib/border-hop';
import { checkNeighbour, countrySuggestions, neighboursOf, nextNeighbourCountry, NEIGHBOUR_LEVELS, type NeighbourLevel } from '../src/lib/neighbours';
import borders from '../src/data/neighbours-borders.json';

describe('Neighbours borders', () => {
  it('maps every country in the answer pool with unique, two-way borders', () => {
    expect(Object.keys(borders).sort()).toEqual(POOL.map(({ id }) => id).sort());
    for (const [id, nearby] of Object.entries(borders)) {
      expect(nearby).not.toContain(id);
      expect(new Set(nearby).size).toBe(nearby.length);
      for (const other of nearby) expect(neighboursOf(other)).toContain(id);
    }
  });

  it('counts enclaves, short river borders and mainland borders near disputed areas', () => {
    expect(neighboursOf('LSO')).toEqual(['ZAF']);
    expect(neighboursOf('VAT')).toEqual(['ITA']);
    expect(neighboursOf('SMR')).toEqual(['ITA']);
    expect(neighboursOf('ZMB')).toContain('BWA');
    expect(neighboursOf('IND')).toContain('CHN');
    expect(neighboursOf('CHN')).not.toContain('KAS');
    expect(neighboursOf('TZA')).toContain('COD');
  });

  it('counts land borders on any part of a country in the game', () => {
    expect(neighboursOf('MYS')).toEqual(['BRN', 'IDN', 'THA']);
    expect(neighboursOf('BRN')).toEqual(['MYS']);
    expect(neighboursOf('IDN')).toContain('MYS');
    expect(neighboursOf('FRA')).toEqual(['AND', 'BEL', 'BRA', 'CHE', 'DEU', 'ESP', 'ITA', 'LUX', 'MCO', 'SUR']);
    expect(neighboursOf('RUS')).toEqual(expect.arrayContaining(['LTU', 'POL']));
    expect(neighboursOf('TUR')).toContain('AZE');
    expect(neighboursOf('ESP')).toContain('MAR');
    expect(neighboursOf('GBR')).toEqual(['IRL']);
  });

  it('leaves out maritime edges and separately mapped territories outside the country pool', () => {
    expect(neighboursOf('JPN')).toEqual([]);
    expect(neighboursOf('SGP')).toEqual([]);
    expect(neighboursOf('MYS')).not.toContain('PHL');
    expect(neighboursOf('CAN')).toEqual(['USA']);
  });

  it('preserves Border Hop routes while counting nine additional direct edges', () => {
    const edges = (graph: Readonly<Record<string, readonly string[]>>) => new Set(
      Object.entries(graph).flatMap(([a, nearby]) => nearby.filter((b) => a < b).map((b) => a + ':' + b)),
    );
    const routes = edges(BORDER_GRAPH);
    const direct = edges(borders);
    expect(routes.size).toBe(303);
    expect(direct.size).toBe(312);
    expect([...routes].every((edge) => direct.has(edge))).toBe(true);
    expect([...direct].filter((edge) => !routes.has(edge)).sort()).toEqual([
      'AZE:TUR', 'BRA:FRA', 'BRN:MYS', 'BWA:ZMB', 'ESP:MAR', 'FRA:SUR', 'IDN:MYS', 'LTU:RUS', 'POL:RUS',
    ]);
    expect(BORDER_GRAPH.MYS).toEqual(['THA']);
    expect(BORDER_GRAPH.FRA).not.toContain('BRA');
    expect(BORDER_GRAPH.ZMB).not.toContain('BWA');
  });
});

describe('Neighbours difficulty', () => {
  it.each(['easy', 'medium', 'hard'] as const)('samples the %s pool and avoids consecutive repeats', (level: NeighbourLevel) => {
    const { min, max } = NEIGHBOUR_LEVELS[level];
    const eligible = POOL.filter(({ id }) => neighboursOf(id).length >= min && neighboursOf(id).length <= max);
    expect(eligible.length).toBeGreaterThan(40);
    const drawn = eligible.map((_, i) => nextNeighbourCountry(level, undefined, () => (i + .5) / eligible.length));
    expect(new Set(drawn.map(({ id }) => id))).toEqual(new Set(eligible.map(({ id }) => id)));
    expect(nextNeighbourCountry(level, drawn[0].id, () => 0).id).not.toBe(drawn[0].id);
  });
});

describe('Neighbours guesses', () => {
  it('accepts normalized aliases and rejects duplicates, unrelated names and ambiguity', () => {
    const nearby = neighboursOf('CAN');
    expect(checkNeighbour(nearby, new Set(), 'The U.S.')).toMatchObject({ kind: 'correct', country: { id: 'USA' } });
    expect(checkNeighbour(nearby, new Set(['USA']), 'America')).toMatchObject({ kind: 'duplicate', country: { id: 'USA' } });
    expect(checkNeighbour(nearby, new Set(), 'France')).toMatchObject({ kind: 'wrong', country: { id: 'FRA' } });
    expect(checkNeighbour(nearby, new Set(), 'Greenland')).toMatchObject({ kind: 'other' });
    expect(checkNeighbour(nearby, new Set(), 'Congo')).toEqual({ kind: 'none' });
  });

  it('offers partial-name and alias suggestions without filtering by borders', () => {
    expect(countrySuggestions('républic of ire').map(({ id }) => id)).toContain('IRL');
    expect(countrySuggestions('U.S.')[0]?.id).toBe('USA');
    expect(countrySuggestions('')).toEqual([]);
  });
});
