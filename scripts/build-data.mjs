#!/usr/bin/env node
/**
 * Builds the game's country data from Natural Earth 1:50m admin-0 countries.
 *
 *   node scripts/build-data.mjs [path/to/ne_50m_admin_0_countries.geojson]
 *
 * Without a path it downloads the GeoJSON into .cache/. Outputs:
 *   public/data/countries.topo.json   simplified borders (TopoJSON, ~200 KB)
 *   src/data/countries.json           metadata: names, aliases, tiers, label points
 *
 * Both outputs are committed so that `npm run build` never needs the network.
 * IMPORTANT: the daily puzzle is derived from the order and tiers in
 * src/data/countries.json. Regenerating it can change past and future puzzles,
 * so only regenerate deliberately (see README).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoArea, geoCentroid } from 'd3-geo';
import mapshaper from 'mapshaper';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_URL =
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson';
const EARTH_R_KM = 6371.0088;

// ---------------------------------------------------------------------------
// Which features can be puzzle answers: the 193 UN member states plus the two
// UN observer states (Vatican City and Palestine). Everything else (Taiwan,
// Kosovo, Western Sahara, dependencies, Antarctica...) is drawn and clickable
// but never asked for.
const EXCLUDE_SOVEREIGN = new Set(['SOL', 'CYN', 'TWN']); // Somaliland, N. Cyprus, Taiwan
const INCLUDE_EXTRA = new Set(['USA', 'GBR', 'NZL', 'NLD', 'FRA', 'FIN', 'DNK', 'CHN', 'AUS', 'KAZ', 'CUB', 'ISR', 'PSX']);

// Display names where Natural Earth's NAME_LONG is not what players expect.
const DISPLAY_NAME = {
  SWZ: 'Eswatini',
  CPV: 'Cabo Verde',
  CZE: 'Czechia',
  TLS: 'Timor-Leste',
  VAT: 'Vatican City',
  PSX: 'Palestine',
  KOR: 'South Korea',
  PRK: 'North Korea',
  LAO: 'Laos',
  RUS: 'Russia',
  GMB: 'The Gambia',
  BHS: 'The Bahamas',
  FSM: 'Micronesia',
  MKD: 'North Macedonia',
  BRN: 'Brunei',
  STP: 'São Tomé and Príncipe',
  CIV: "Côte d'Ivoire",
  COG: 'Republic of the Congo',
  COD: 'DR Congo',
  USA: 'United States',
  SYR: 'Syria',
  IRN: 'Iran',
  VNM: 'Vietnam',
  BOL: 'Bolivia',
  VEN: 'Venezuela',
  TZA: 'Tanzania',
  MDA: 'Moldova',
};

// Extra accepted answers (lower-case, accents stripped at match time).
const EXTRA_ALIASES = {
  USA: ['usa', 'us', 'america', 'united states of america', 'the us', 'the usa'],
  GBR: ['uk', 'britain', 'great britain', 'england', 'united kingdom'],
  ARE: ['uae', 'emirates'],
  COD: ['drc', 'congo kinshasa', 'democratic republic of the congo', 'congo-kinshasa', 'zaire'],
  COG: ['congo', 'congo brazzaville', 'congo-brazzaville', 'republic of congo'],
  CIV: ['ivory coast', 'cote divoire'],
  CZE: ['czech republic'],
  SWZ: ['swaziland'],
  MMR: ['burma'],
  MKD: ['macedonia'],
  TLS: ['east timor'],
  CPV: ['cape verde'],
  KOR: ['korea', 'republic of korea', 's korea'],
  PRK: ['dprk', 'n korea'],
  NLD: ['holland', 'the netherlands'],
  VAT: ['holy see', 'vatican'],
  TUR: ['turkiye', 'türkiye'],
  BIH: ['bosnia'],
  CAF: ['car'],
  PNG: ['png'],
  DOM: ['dr', 'dominican rep'],
  BHS: ['bahamas'],
  GMB: ['gambia'],
  FSM: ['federated states of micronesia'],
  PSX: ['state of palestine', 'palestinian territories'],
  RUS: ['russian federation'],
  LAO: ['lao pdr'],
  KNA: ['st kitts and nevis', 'saint kitts', 'st kitts'],
  VCT: ['st vincent and the grenadines', 'st vincent', 'saint vincent'],
  LCA: ['st lucia'],
  ATG: ['antigua'],
  TTO: ['trinidad'],
  STP: ['sao tome', 'sao tome and principe'],
  GNQ: ['equatorial guinea'],
  NZL: ['nz', 'aotearoa'],
};

// Familiarity nudges on top of the computed score (+ = easier).
const FAMILIARITY = {
  JPN: 3, GBR: 3, ITA: 3, FRA: 3, DEU: 2, ESP: 2, USA: 3, CAN: 2, MEX: 2, BRA: 2, AUS: 3, CHN: 2, IND: 2, RUS: 2,
  EGY: 2, ZAF: 2, ARG: 2, GRC: 2, IRL: 2.5, ISL: 4, NZL: 2.5, CUB: 2.5, KOR: 2, PRT: 2, CHE: 1.5, NLD: 1.5, AUT: 1.5, BEL: 1.5, DNK: 1.5,
  ISR: 1.5, NOR: 1.5, SWE: 1.5, FIN: 1, GRL: 0, MDG: 2, CHL: 2, TUR: 1.5, SAU: 1, IDN: 1, PHL: 1.5, LKA: 1.5,
  JAM: 1.5, POL: 1, UKR: 1.5, PER: 1, COL: 1, NGA: 0.5, KEN: 0.5, MAR: 1, THA: 1, VNM: 1, MNG: 1, IRN: 0.5,
  // big but rarely named correctly
  TCD: -1.5, NER: -1.5, MLI: -1, MRT: -1.5, AGO: -1, COD: -0.5, KAZ: -0.5, SDN: -0.5, LBY: -0.5, CAF: -1.5,
  TKM: -1.5, UZB: -1, ZMB: -1, BWA: -1, NAM: -0.5, SSD: -1, ETH: -0.5, TZA: -0.5, MOZ: -0.5, PNG: 0,
};

// ---------------------------------------------------------------------------
async function loadSource() {
  const arg = process.argv[2];
  if (arg) return JSON.parse(fs.readFileSync(arg, 'utf8'));
  const cached = path.join(root, '.cache', 'ne_50m_admin_0_countries.geojson');
  if (!fs.existsSync(cached)) {
    console.log(`Downloading ${SOURCE_URL}`);
    const res = await fetch(SOURCE_URL);
    if (!res.ok) throw new Error(`Download failed: ${res.status}`);
    fs.mkdirSync(path.dirname(cached), { recursive: true });
    fs.writeFileSync(cached, await res.text());
  }
  return JSON.parse(fs.readFileSync(cached, 'utf8'));
}

const norm = (s) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[.'’]/g, '')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const round = (n, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

const src = await loadSource();
const seen = new Set();
const meta = [];

for (const f of src.features) {
  const p = f.properties;
  const id = p.ADM0_A3;
  if (seen.has(id)) throw new Error(`Duplicate ADM0_A3 ${id}`);
  seen.add(id);

  const inPool =
    (p.TYPE === 'Sovereign country' && !EXCLUDE_SOVEREIGN.has(id)) || INCLUDE_EXTRA.has(id);
  const name = DISPLAY_NAME[id] ?? p.NAME_LONG ?? p.NAME_EN;
  const areaKm2 = geoArea(f) * EARTH_R_KM ** 2;
  const [cx, cy] = geoCentroid(f);
  const lng = Number.isFinite(p.LABEL_X) ? p.LABEL_X : cx;
  const lat = Number.isFinite(p.LABEL_Y) ? p.LABEL_Y : cy;

  const aliases = new Set(
    [name, p.NAME, p.NAME_EN, p.NAME_LONG, p.NAME_ALT, p.ADMIN, p.FORMAL_EN, p.NAME_SORT, ...(EXTRA_ALIASES[id] ?? [])]
      .filter(Boolean)
      .map(norm)
      .filter((a) => a.length > 1)
  );

  const pop = Math.max(p.POP_EST || 1, 1);
  const gdp = Math.max(p.GDP_MD || 1, 1);
  const familiarity =
    0.9 * Math.log10(pop) + 0.8 * Math.log10(Math.max(areaKm2, 1)) + 0.6 * Math.log10(gdp) + (FAMILIARITY[id] ?? 0);

  meta.push({
    id,
    iso2: p.ISO_A2_EH !== '-99' ? p.ISO_A2_EH : null,
    name,
    aliases: [...aliases],
    continent: p.CONTINENT,
    subregion: p.SUBREGION,
    lat: round(lat),
    lng: round(lng),
    areaKm2: Math.round(areaKm2),
    small: areaKm2 < 12000, // gets an enlarged tap target on the globe
    inPool,
    familiarity: round(familiarity, 2),
  });
}

// Tiers among puzzle-eligible countries, by familiarity.
const pool = meta.filter((m) => m.inPool).sort((a, b) => b.familiarity - a.familiarity);
if (pool.length !== 195) console.warn(`Warning: expected 195 pool countries, got ${pool.length}`);
pool.forEach((m, i) => {
  m.tier = i < 50 ? 1 : i < 120 ? 2 : 3;
});
for (const m of meta) {
  if (!m.inPool) m.tier = 0;
  delete m.familiarity;
}
meta.sort((a, b) => a.id.localeCompare(b.id));

// Simplify geometry and write TopoJSON with only the id kept.
const input = {
  type: 'FeatureCollection',
  features: src.features.map((f) => ({ type: 'Feature', properties: { id: f.properties.ADM0_A3 }, geometry: f.geometry })),
};
const out = await mapshaper.applyCommands(
  '-i in.json -simplify 30% weighted keep-shapes -clean -o out.json format=topojson quantization=1e5 id-field=id',
  { 'in.json': input }
);
const topo = out['out.json'];
fs.writeFileSync(path.join(root, 'public/data/countries.topo.json'), topo);
fs.writeFileSync(path.join(root, 'src/data/countries.json'), JSON.stringify(meta, null, 1) + '\n');

console.log(`countries: ${meta.length}, pool: ${pool.length}, topojson: ${(topo.length / 1024).toFixed(0)} KB`);
for (const t of [1, 2, 3]) {
  console.log(`tier ${t}:`, pool.filter((m) => m.tier === t).map((m) => m.name).join(', '));
}
