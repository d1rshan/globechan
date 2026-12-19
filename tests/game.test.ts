import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { feature as topoFeature } from 'topojson-client';
import type { Feature, FeatureCollection } from 'geojson';
import { addDays, getPuzzle, puzzleNumber } from '../src/lib/daily';
import { ALIAS_INDEX, POOL, buildIndex, checkAnswer, normalizeName, resolveAnswer } from '../src/lib/countries';
import { findBase, scoreFind, scoreName, MAX_ROUND_POINTS } from '../src/lib/scoring';
import { distanceToFeatureKm, haversineKm } from '../src/lib/geo';
import { recordDay, type SaveData } from '../src/lib/storage';
import { computeStats } from '../src/lib/stats';
import { shareText } from '../src/lib/share';

const topo = JSON.parse(fs.readFileSync('public/data/countries.topo.json', 'utf8'));
const fc = topoFeature(topo, Object.values(topo.objects)[0] as any) as unknown as FeatureCollection;
const byId = new Map(fc.features.map((f) => [String(f.properties?.id), f as Feature]));

describe('daily puzzle', () => {
  it('numbers puzzles from launch day', () => {
    expect(puzzleNumber('2026-12-15')).toBe(1);
    expect(puzzleNumber('2027-01-01')).toBe(18);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('is deterministic and has 5 distinct rounds in the right order', () => {
    for (let d = 0; d < 400; d++) {
      const date = addDays('2026-12-15', d);
      const a = getPuzzle(date);
      const b = getPuzzle(date);
      expect(a.rounds.map((r) => r.country.id)).toEqual(b.rounds.map((r) => r.country.id));
      expect(new Set(a.rounds.map((r) => r.country.id)).size).toBe(5);
      expect(a.rounds.map((r) => r.mode)).toEqual(['name', 'name', 'name', 'find', 'find']);
      expect(a.rounds.map((r) => r.country.tier)).toEqual([1, 2, 3, 2, 3]);
    }
  });

  it('keeps the same puzzles (EPOCH, tiers and the globechan seed are fixed)', () => {
    const ids = (date: string) => getPuzzle(date).rounds.map((r) => r.country.id);
    expect(ids('2026-12-15')).toEqual(['NZL', 'PRK', 'MDV', 'AGO', 'GMB']);
    expect(ids('2027-06-01')).toEqual(['PRT', 'GTM', 'SMR', 'SVK', 'TLS']);
  });

  it('does not repeat the easy-round country within a full pass', () => {
    const tier1 = POOL.filter((c) => c.tier === 1).length;
    const seen = new Set<string>();
    for (let d = 0; d < tier1; d++) seen.add(getPuzzle(addDays('2026-12-15', d)).rounds[0].country.id);
    expect(seen.size).toBe(tier1);
  });

  it('every pool country has a drawn border', () => {
    for (const c of POOL) expect(byId.has(c.id), c.name).toBe(true);
    expect(POOL.length).toBe(195);
  });
});

describe('answers', () => {
  it('accepts names and common aliases', () => {
    expect(resolveAnswer('France')?.id).toBe('FRA');
    expect(resolveAnswer('uk')?.id).toBe('GBR');
    expect(resolveAnswer('Ivory Coast')?.id).toBe('CIV');
    expect(resolveAnswer("cote d'ivoire")?.id).toBe('CIV');
    expect(resolveAnswer('Czech Republic')?.id).toBe('CZE');
    expect(resolveAnswer('the gambia')?.id).toBe('GMB');
    expect(resolveAnswer('gambia')?.id).toBe('GMB');
    expect(resolveAnswer('DRC')?.id).toBe('COD');
    expect(resolveAnswer('Congo')).toBeNull(); // could be either Congo
    expect(resolveAnswer('Republic of the Congo')?.id).toBe('COG');
    expect(resolveAnswer('Congo-Brazzaville')?.id).toBe('COG');
    expect(resolveAnswer('Congo-Kinshasa')?.id).toBe('COD');
    expect(resolveAnswer('usa')?.id).toBe('USA');
    expect(resolveAnswer('Atlantis')).toBeNull();
  });

  const id = (s: string) => {
    const r = checkAnswer(s);
    return r.kind === 'none' ? 'none' : r.kind === 'other' ? `other:${r.country.id}` : r.country.id;
  };

  it('accepts exact names and curated aliases', () => {
    const cases: [string, string][] = [
      ['France', 'FRA'],
      ['uk', 'GBR'],
      ['usa', 'USA'],
      ['us', 'USA'],
      ['ivory coast', 'CIV'],
      ["cote d'ivoire", 'CIV'],
      ['czech republic', 'CZE'],
      ['czech', 'CZE'],
      ['burma', 'MMR'],
      ['holland', 'NLD'],
      ['the netherlands', 'NLD'],
      ['the gambia', 'GMB'],
      ['gambia', 'GMB'],
      ['drc', 'COD'],
      ['dr congo', 'COD'],
      ['uae', 'ARE'],
      ['st lucia', 'LCA'],
      ['St. Kitts', 'KNA'],
      ['saudi', 'SAU'],
      ['guinea', 'GIN'],
      ['niger', 'NER'],
      ['dominica', 'DMA'],
    ];
    for (const [typed, want] of cases) expect(id(typed), typed).toBe(want);
  });

  it('ignores capitals, accents, punctuation and spacing', () => {
    expect(id('CÔTE D’IVOIRE')).toBe('CIV');
    expect(id('  united   states  ')).toBe('USA');
    expect(id('São Tomé & Príncipe')).toBe('STP');
    expect(id('Guinea-Bissau')).toBe('GNB');
  });

  it('never fixes typos or finishes names', () => {
    for (const s of ['frnace', 'fin', 'switz', 'germn', 'kazakstan', 'austrlia', 'qwertyuiop', 'x', '']) {
      expect(id(s), s).toBe('none');
    }
  });

  it('does not accept short forms that could mean two countries', () => {
    expect(id('korea')).toBe('none');
    expect(id('congo')).toBe('none');
    expect(id('the congo')).toBe('none');
    expect(id('dr')).toBe('none');
    expect(id('south korea')).toBe('KOR');
    expect(id('north korea')).toBe('PRK');
  });

  it('recognises places that are never the answer', () => {
    expect(id('greenland')).toBe('other:GRL');
    expect(id('Puerto Rico')).toBe('other:PRI');
  });

  it('maps every alias to exactly one pool country', () => {
    // Building the index throws on a clash, so importing it already checks this; double-check here.
    const owners = new Map<string, Set<string>>();
    for (const c of POOL) {
      for (const a of [c.name, ...c.aliases].map(normalizeName)) {
        if (!ALIAS_INDEX.has(a)) continue; // dropped as ambiguous
        owners.set(a, (owners.get(a) ?? new Set()).add(c.id));
      }
    }
    for (const [a, ids] of owners) expect([...ids], a).toHaveLength(1);
    for (const [a, c] of ALIAS_INDEX) expect(c.inPool, a).toBe(true);
    // A clash between two countries throws.
    const [a, b] = POOL;
    expect(() => buildIndex([a, b], { [b.id]: [a.name] })).toThrow(/alias of both/);
    // Every pool country can be answered by its own display name.
    for (const c of POOL) expect(resolveAnswer(c.name)?.id, c.name).toBe(c.id);
  });
});

describe('scoring', () => {
  it('scores name rounds by attempt and speed', () => {
    expect(scoreName(1, 0).points).toBe(MAX_ROUND_POINTS);
    expect(scoreName(1, 30).points).toBe(1000);
    expect(scoreName(2, 15)).toEqual({ base: 600, speedBonus: 150, points: 750 });
    expect(scoreName(0, 1).points).toBe(0);
  });
  it('scores find rounds by distance', () => {
    expect(findBase(0)).toBe(1000);
    expect(findBase(500)).toBeGreaterThan(700);
    expect(findBase(500)).toBeLessThan(730);
    expect(findBase(5000)).toBeLessThan(40);
    expect(scoreFind(0, 0).points).toBe(1500);
  });
});

describe('geo', () => {
  it('haversine is sane', () => {
    // Paris to London is ~344 km
    expect(haversineKm(48.8566, 2.3522, 51.5074, -0.1278)).toBeGreaterThan(330);
    expect(haversineKm(48.8566, 2.3522, 51.5074, -0.1278)).toBeLessThan(360);
  });
  it('is 0 inside a country (checks ring winding for d3)', () => {
    expect(distanceToFeatureKm(byId.get('FRA')!, 46.6, 2.4)).toBe(0); // central France
    expect(distanceToFeatureKm(byId.get('BRA')!, -10, -50)).toBe(0);
    // Tiny countries are simplified to a few points; St Peter's is within a couple of km.
    expect(distanceToFeatureKm(byId.get('VAT')!, 41.9029, 12.4534)).toBeLessThan(3);
  });
  it('measures to the nearest border, including along long straight edges', () => {
    // Paris is ~260 km from Belgium's border
    const d = distanceToFeatureKm(byId.get('BEL')!, 48.8566, 2.3522);
    expect(d).toBeGreaterThan(150);
    expect(d).toBeLessThan(300);
    // A point in North Dakota, 50 km south of the 49th parallel, is ~55 km from Canada
    const dc = distanceToFeatureKm(byId.get('CAN')!, 48.55, -100);
    expect(dc).toBeGreaterThan(30);
    expect(dc).toBeLessThan(80);
  });
});

describe('streaks', () => {
  const day = (date: string, total = 5000) => ({ date, number: 1, total, rounds: [], finishedAt: 0 });
  it('counts consecutive days ending today or yesterday', () => {
    let data: SaveData = { version: 1, days: {} };
    for (const d of ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-05', '2027-01-06']) data = recordDay(data, day(d));
    expect(computeStats(data.days, '2027-01-06')).toMatchObject({ played: 5, currentStreak: 2, maxStreak: 3 });
    expect(computeStats(data.days, '2027-01-07').currentStreak).toBe(2); // not broken until today ends
    expect(computeStats(data.days, '2027-01-08').currentStreak).toBe(0);
  });
  it('clears in-progress state when the day is recorded', () => {
    const data: SaveData = { version: 1, days: {}, inProgress: { date: '2027-01-01', rounds: [] } };
    expect(recordDay(data, day('2027-01-01')).inProgress).toBeUndefined();
  });
});

describe('share', () => {
  it('builds a spoiler-free share text', () => {
    const t = shareText({
      number: 7,
      total: 6123,
      streak: 3,
      url: 'https://example.com/',
      rounds: [
        { mode: 'name', countryId: 'FRA', attempt: 1, points: 1400, base: 1000, speedBonus: 400, seconds: 6 },
        { mode: 'name', countryId: 'PER', attempt: 2, points: 700, base: 600, speedBonus: 100, seconds: 20 },
        { mode: 'name', countryId: 'VAT', attempt: 0, points: 0, base: 0, speedBonus: 0, seconds: 30 },
        { mode: 'find', countryId: 'LAO', distanceKm: 0, points: 1300, base: 1000, speedBonus: 300, seconds: 9 },
        { mode: 'find', countryId: 'TGO', distanceKm: 412.3, points: 800, base: 760, speedBonus: 40, seconds: 25 },
      ],
    });
    expect(t).toBe('globechan #7 🌍 6,123/7,500\n🟩🟨🟥🟩🟨\n📍 bullseye · 📍 412 km\n🔥 3-day streak\nhttps://example.com/');
  });
});
