import { describe, expect, it } from 'vitest';
import { POOL } from '../src/lib/countries';
import { checkNeighbour, countrySuggestions, neighboursOf, nextNeighbourCountry } from '../src/lib/neighbours';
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

  it('picks a different country with land neighbours for the next round', () => {
    const country = nextNeighbourCountry('AFG', () => 0);
    expect(country.id).not.toBe('AFG');
    expect(neighboursOf(country.id).length).toBeGreaterThan(0);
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
