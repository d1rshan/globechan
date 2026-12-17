#!/usr/bin/env node
/**
 * Renders the social share image and the home-screen icon:
 *
 *   npm run build:og
 *
 * Outputs:
 *   public/og.png                1200x630, from scripts/og/og.svg plus a pastel globe drawn
 *                                from public/data/countries.topo.json (d3-geo orthographic)
 *   public/apple-touch-icon.png  180x180, public/favicon.svg on the off-white background
 *
 * Rendering uses sharp (installed with Astro; librsvg inside). librsvg finds fonts through
 * fontconfig, so this script points fontconfig at scripts/og/fonts only: the Fredoka and
 * Nunito variable fonts as TTF (converted once from the @fontsource-variable woff2 files,
 * because sharp's bundled FreeType cannot read woff2). Nothing falls back to system fonts.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ogDir = join(root, 'scripts/og');

// fontconfig must be configured before sharp (and so libvips/librsvg) loads.
const fcDir = join(tmpdir(), 'globechan-og-fontconfig');
mkdirSync(fcDir, { recursive: true });
const fontsConf = join(fcDir, 'fonts.conf');
// The fontsource subsets carry odd family names ("Fredoka Light", "Nunito ExtraLight") but
// keep the full weight axis; alias the plain names so the SVG can say font-family="Fredoka".
writeFileSync(
  fontsConf,
  `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <dir>${join(ogDir, 'fonts')}</dir>
  <cachedir>${join(fcDir, 'cache')}</cachedir>
  <alias binding="same"><family>Fredoka</family><prefer><family>Fredoka Light</family></prefer></alias>
  <alias binding="same"><family>Nunito</family><prefer><family>Nunito ExtraLight</family></prefer></alias>
</fontconfig>
`
);
process.env.FONTCONFIG_FILE = fontsConf;

const { default: sharp } = await import('sharp');
const { geoOrthographic, geoPath } = await import('d3-geo');
const { feature, neighbors } = await import('topojson-client');

// Same values as PALETTE in src/lib/globe.ts.
const LAND = ['#cdeed5', '#e2edc8', '#e4e2f6', '#f1ebdc', '#d3ece9'];
const TARGET = '#ff9a3d';
const TARGET_DEEP = '#e57f22';
const TARGET_ID = 'EGY';
/** Globe view: centre longitude and latitude (Europe, Africa and the Middle East). */
const VIEW = { lng: 18, lat: 22 };

/** Greedy map colouring, as in src/lib/globe.ts: neighbours differ, colours used evenly. */
function colorMap(nb, k) {
  const out = new Array(nb.length).fill(-1);
  const used = new Array(k).fill(0);
  const order = nb.map((_, i) => i).sort((a, b) => nb[b].length - nb[a].length);
  for (const i of order) {
    const taken = new Set(nb[i].map((j) => out[j]));
    let best = -1;
    for (let c = 0; c < k; c++) if (!taken.has(c) && (best < 0 || used[c] < used[best])) best = c;
    if (best < 0) best = i % k;
    out[i] = best;
    used[best]++;
  }
  return out;
}

function globeSvg(cx, cy, r) {
  const topo = JSON.parse(readFileSync(join(root, 'public/data/countries.topo.json'), 'utf8'));
  const obj = Object.values(topo.objects)[0];
  const features = feature(topo, obj).features;
  const colors = colorMap(neighbors(obj.geometries), LAND.length);
  const projection = geoOrthographic()
    .rotate([-VIEW.lng, -VIEW.lat])
    .translate([cx, cy])
    .scale(r)
    .clipAngle(90)
    .precision(0.2);
  const path = geoPath(projection);
  const round = (d) => d.replace(/(\d+\.\d{2})\d+/g, '$1');

  let land = '';
  let target = '';
  features.forEach((f, i) => {
    const d = path(f);
    if (!d) return;
    const id = String(f.properties?.id ?? f.id);
    if (id === TARGET_ID) {
      // The highlighted country sits a little raised, with its own soft shadow, like in the game.
      target =
        `<path d="${round(d)}" transform="translate(2 6)" fill="#3c5a84" opacity="0.28" filter="url(#lift-shadow)"/>` +
        `<path d="${round(d)}" transform="translate(0 3)" fill="${TARGET_DEEP}" stroke="${TARGET_DEEP}" stroke-width="2" stroke-linejoin="round"/>` +
        `<path d="${round(d)}" fill="${TARGET}" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/>`;
    }
    land += `<path d="${round(d)}" fill="${LAND[colors[i]]}"/>`;
  });
  // One stroke pass for all borders keeps them even and thin.
  const borders = features
    .map((f) => path(f))
    .filter(Boolean)
    .map(round)
    .join('');
  land += `<path d="${borders}" fill="none" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/>`;
  return { land, target };
}

async function buildOg() {
  let svg = readFileSync(join(ogDir, 'og.svg'), 'utf8');
  const disc = svg.match(/<circle id="globe-ocean" cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/);
  if (!disc) throw new Error('og.svg: missing <circle id="globe-ocean" cx cy r>');
  const { land, target } = globeSvg(+disc[1], +disc[2], +disc[3]);
  svg = svg.replace('<!--GLOBE_LAND-->', land).replace('<!--GLOBE_TARGET-->', target);
  const out = join(root, 'public/og.png');
  await sharp(Buffer.from(svg)).flatten({ background: '#f7f5ef' }).png({ compressionLevel: 9 }).toFile(out);
  console.log('wrote', out);
}

async function buildTouchIcon() {
  const size = 180;
  const inner = 136;
  const icon = await sharp(join(root, 'public/favicon.svg'), { density: (72 * inner) / 64 })
    .resize(inner, inner)
    .png()
    .toBuffer();
  const out = join(root, 'public/apple-touch-icon.png');
  await sharp({ create: { width: size, height: size, channels: 4, background: '#f7f5ef' } })
    .composite([{ input: icon, top: (size - inner) / 2, left: (size - inner) / 2 }])
    .flatten({ background: '#f7f5ef' })
    .png({ compressionLevel: 9 })
    .toFile(out);
  console.log('wrote', out);
}

await buildOg();
await buildTouchIcon();
