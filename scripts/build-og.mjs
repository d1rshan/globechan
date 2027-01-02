#!/usr/bin/env node
/**
 * Renders the social share images and the home-screen icon:
 *
 *   bun run build:og
 *
 * Outputs:
 *   public/og-home.png           1200x630, homepage: scripts/og/og-brand.svg
 *   public/og.png                1200x630, daily game: scripts/og/og.svg
 *   public/og-{name,find}-it.png 1200x630, games: scripts/og/og-quiz.svg
 *   public/og-neighbours.png     1200x630, Neighbours: scripts/og/og.svg
 *   public/og-flag-it.png         1200x630, Flag It: scripts/og/og-brand.svg
 *   public/og-leaderboard.png    1200x630, leaderboard: scripts/og/og-leaderboard.svg
 *   public/og-explore.png        1200x630, Explore catalogue: scripts/og/og-brand.svg
 *   public/og-explore-*.png      1200x630, country worlds: scripts/og/og-explore-country.svg
 *   public/og-profile.png        1200x630, profiles: scripts/og/og-profile.svg
 *   public/apple-touch-icon.png  180x180, public/favicon.svg on the off-white background
 *
 * A card with a globe has it drawn from public/data/countries.topo.json (d3-geo orthographic)
 * into its SVG's <circle id="globe-ocean"> and the GLOBE_LAND / GLOBE_TARGET markers.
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
import exploreCards from '../src/lib/explore-og.json' with { type: 'json' };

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
// On macOS, text drawing skips fontconfig (and our fonts) for the system's unless told otherwise.
process.env.PANGOCAIRO_BACKEND = 'fc';

const { default: sharp } = await import('sharp');
const { geoOrthographic, geoPath } = await import('d3-geo');
const { feature, neighbors } = await import('topojson-client');

// Same values as PALETTE in src/lib/globe.ts.
const LAND = ['#cdeed5', '#e2edc8', '#e4e2f6', '#f1ebdc', '#d3ece9'];
const TARGET = '#ff9a3d';
const TARGET_DEEP = '#e57f22';
const CORRECT = '#3fcf8e';

/**
 * The cards. `view` is the globe's centre (cards without one have no globe); `target` is raised in tangerine, as in a daily
 * round; `found` paints a run in progress: these countries in the correct green. `art` is a drawing from the repository,
 * put where the ART marker is.
 */
const CARDS = [
  {
    svg: 'og-brand.svg', out: 'og-home.png', mascot: 'mascot.png', logo: 'favicon.svg',
    labels: { tagline: 'Geography, made playful.', shadowX: '933', shadowY: '522', shadowWidth: '139' },
  },
  {
    svg: 'og.svg', out: 'og.png', view: { lng: 18, lat: 22 }, target: 'EGY',
    labels: { headline: 'A daily geography game', status: '5 countries a day', action: 'Play today’s puzzle' },
  },
  {
    svg: 'og.svg', out: 'og-learn.png', view: { lng: 18, lat: 22 }, target: 'EGY',
    labels: { headline: 'Learn every country', status: 'At your own pace', action: 'Start practising' },
  },
  ...['Name', 'Find'].map((verb) => ({
    verb,
    svg: 'og-quiz.svg',
    out: `og-${verb.toLowerCase()}-it.png`,
    view: { lng: 14, lat: 30 },
    // A run well under way: most of Europe and North Africa, some of the Middle East.
    found: new Set(
      'PRT ESP FRA ITA DEU AUT CHE BEL NLD LUX GBR IRL ISL NOR SWE FIN DNK POL CZE SVK HUN SVN HRV BIH SRB MNE ALB MKD GRC BGR ROU UKR BLR LTU LVA EST MDA TUR MAR DZA TUN LBY EGY SDN NGA NER MLI MRT TCD SAU IRN IRQ SYR ISR JOR'.split(' ')
    ),
  })),
  {
    svg: 'og-brand.svg', out: 'og-flag-it.png', mascot: 'flag-it.png', logo: 'favicon.svg',
    labels: { tagline: 'Flag It: name the country.', shadowX: '895', shadowY: '523', shadowWidth: '122' },
  },
  { svg: 'og.svg', out: 'og-border-hop.png', view: { lng: 14, lat: 45 }, target: 'DEU', labels: { headline: 'Hop across borders', status: 'Find your own route', action: 'Play Border Hop' } },
  {
    svg: 'og.svg', out: 'og-neighbours.png', view: { lng: 11, lat: 41 }, target: 'FRA', found: new Set(['ESP', 'ITA']),
    labels: { headline: 'Guess the neighbours', action: 'Play Neighbours' },
    subtitle: 'Easy, Medium or Hard',
    preview: 'neighbours.webp',
    colors: { target: '#42b7a6', edge: '#268b7e', found: '#82d6a8' },
  },
  { svg: 'og-leaderboard.svg', out: 'og-leaderboard.png' },
  {
    svg: 'og-brand.svg', out: 'og-explore.png', mascot: 'traveller.png', logo: 'favicon.svg',
    labels: { tagline: 'Explore tiny worlds.', shadowX: '896', shadowY: '539', shadowWidth: '112' },
  },
  ...Object.entries(exploreCards).map(([slug, { label }]) => ({
    svg: 'og-explore-country.svg', out: `og-explore-${slug}.png`, labels: { country: label },
    art: slug === 'india' ? 'public/explore-india.webp' : `scripts/og/countries/${slug}.webp`,
  })),
  { svg: 'og-profile.svg', out: 'og-profile.png' },
];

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

function globeSvg(cx, cy, r, { view, target: targetId, found, colors: palette = { target: TARGET, edge: TARGET_DEEP, found: CORRECT } }) {
  const topo = JSON.parse(readFileSync(join(root, 'public/data/countries.topo.json'), 'utf8'));
  const obj = Object.values(topo.objects)[0];
  const features = feature(topo, obj).features;
  const colors = colorMap(neighbors(obj.geometries), LAND.length);
  const projection = geoOrthographic()
    .rotate([-view.lng, -view.lat])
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
    if (id === targetId) {
      // The highlighted country sits a little raised, with its own soft shadow, like in the game.
      target =
        `<path d="${round(d)}" transform="translate(2 6)" fill="#3c5a84" opacity="0.28" filter="url(#lift-shadow)"/>` +
        `<path d="${round(d)}" transform="translate(0 3)" fill="${palette.edge}" stroke="${palette.edge}" stroke-width="2" stroke-linejoin="round"/>` +
        `<path d="${round(d)}" fill="${palette.target}" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/>`;
    }
    land += `<path d="${round(d)}" fill="${found?.has(id) ? palette.found : LAND[colors[i]]}"/>`;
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

async function buildCard(card) {
  let svg = readFileSync(join(ogDir, card.svg), 'utf8');
  if (card.logo) {
    const logo = readFileSync(join(root, 'public', card.logo), 'utf8').replace(/^\s*<svg[^>]*>|<\/svg>\s*$/g, '');
    svg = svg.replace('<!--LOGO-->', logo);
  }
  if (card.mascot) {
    const mascot = readFileSync(join(ogDir, card.mascot)).toString('base64');
    svg = svg.replace('{{mascot}}', `data:image/png;base64,${mascot}`);
  }
  if (card.verb) svg = svg.replaceAll('{{verb}}', card.verb);
  for (const [key, label] of Object.entries(card.labels ?? {})) svg = svg.replace('{{' + key + '}}', label);
  if (card.art) {
    // Render the page artwork to an embeddable PNG for librsvg.
    const art = await sharp(join(root, card.art)).png().toBuffer();
    svg = svg.replace('{{art}}', `data:image/png;base64,${art.toString('base64')}`);
  }
  if (card.view) {
    const disc = svg.match(/<circle id="globe-ocean" cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/);
    if (!disc) throw new Error(`${card.svg}: missing <circle id="globe-ocean" cx cy r>`);
    const { land, target } = globeSvg(+disc[1], +disc[2], +disc[3], card);
    svg = svg.replace('<!--GLOBE_LAND-->', land).replace('<!--GLOBE_TARGET-->', target);
  }
  if (card.preview) {
    const defs = svg.match(/<defs>[\s\S]*?<\/defs>/)?.[0];
    const globe = svg.match(/<!--GLOBE_ART_START-->([\s\S]*?)<!--GLOBE_ART_END-->/)?.[1];
    if (!defs || !globe) throw new Error(`${card.svg}: missing globe artwork`);
    await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="340" height="210" viewBox="605 35 600 530">${defs}${globe}</svg>`))
      .webp({ quality: 92 })
      .toFile(join(root, 'public', card.preview));
  }
  if (card.subtitle) {
    svg = svg.replace(/<!--STATUS_START-->[\s\S]*?<!--STATUS_END-->/,
      `<text x="4" y="416" font-family="Nunito" font-weight="800" font-size="30" fill="#7b8499">${card.subtitle}</text>`);
    svg = svg.replace(/<!--ANSWER_CARD_START-->[\s\S]*?<!--ANSWER_CARD_END-->/, '');
  }
  const out = join(root, 'public', card.out);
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

for (const card of CARDS) await buildCard(card);
await buildTouchIcon();
