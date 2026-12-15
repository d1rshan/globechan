# geo-game

A daily geography game played on a 3D globe. Static site built with Astro and TypeScript, globe by [globe.gl](https://globe.gl), borders from [Natural Earth](https://www.naturalearthdata.com/) 1:50m.

## The daily puzzle

Five rounds, the same for everyone on a given calendar date (the player's local date):

| Round | Mode | Difficulty |
| --- | --- | --- |
| 1 | Name the highlighted country | easy (tier 1) |
| 2 | Name the highlighted country | medium (tier 2) |
| 3 | Name the highlighted country | hard (tier 3) |
| 4 | Find the named country | medium |
| 5 | Find the named country | hard |

**Scoring** (`src/lib/scoring.ts`): up to 1,500 per round, 7,500 per game.

- Name rounds: 3 tries, worth 1,000 / 600 / 300 points.
- Find rounds: 1,000 for a tap inside the country, otherwise `1000 × e^(−km / 1500)` by distance to the nearest border.
- Speed bonus: up to 500, falling linearly to 0 over 30 s and scaled by the round's accuracy. The clock starts once the camera has finished moving.

**Picking countries** (`src/lib/daily.ts`): the answer pool is the 193 UN member states plus Vatican City and Palestine, split into three tiers by a familiarity score (population, area, GDP and manual nudges in `scripts/build-data.mjs`). Each tier is walked through a seeded shuffle, with a new shuffle each full pass, so a country does not repeat in its tier until all the others have come up. Puzzle #1 is 2026-12-15 (`EPOCH`).

**Saved in the browser** (`src/lib/storage.ts`, key `geo-game:v1`): finished days, today's progress (so a reload resumes), and stats: played, current and best streak, best score. A streak counts consecutive calendar days and isn't shown as broken until a day has been missed completely.

**Sharing**: spoiler-free text with the score, one emoji per round and the find distances. Uses the native share sheet on touch devices and the clipboard elsewhere.

## The globe

`src/lib/globe.ts` wraps globe.gl:

- Spin, zoom, auto-rotate until first touch.
- Highlight states (target, selected, correct, wrong), pulsing rings around small targets, an arc from a wrong guess to the answer.
- Click detection: polygon hit, then a `d3-geo` point-in-polygon fallback.
- **Small countries are easy to tap**: every country under 12,000 km² has a dot that stays the same size on screen at any zoom, and a tap within 22 px of one selects it, even when the tap lands on the sea or a larger neighbour.
- In find rounds the selected country's name is deliberately hidden, so players can't hunt for the answer by tapping around.

To keep the bundle small, `astro.config.mjs` swaps globe.gl's WebGPU and H3 imports for stubs (`src/stubs/`). They are only used by its heatmap and hexbin layers, which this game doesn't use. That takes the globe chunk from 563 KB to about 300 KB gzipped.

## Develop

```sh
npm install
npm run dev        # http://localhost:4321
npm test           # unit tests (vitest)
npm run check      # astro check (TypeScript)
npm run build      # static site in dist/
npm run preview
```

Requires Node 22.12 or newer.

### Country data

`public/data/countries.topo.json` (borders) and `src/data/countries.json` (names, aliases, tiers, label points) are generated and committed, so builds need no network:

```sh
npm run build:data                      # downloads Natural Earth into .cache/
npm run build:data -- path/to/ne_50m_admin_0_countries.geojson
```

⚠️ The daily puzzles are derived from the tier lists in `src/data/countries.json`. Regenerating the data or changing tiers, the pool, `ROUNDS` or `EPOCH` will change past and future puzzles. Do it before launch or not at all; adding aliases or display names is safe.

## Deploy

The output is a plain static site in `dist/`. Set `SITE_URL` to the production origin (for example `https://geo-game.example.com`) so canonical URLs, Open Graph tags, `robots.txt` and the sitemap point to it.

**Cloudflare Pages**: framework preset *Astro*, build command `npm run build`, output directory `dist`, environment variables `SITE_URL=https://…` and `NODE_VERSION=22`. Cache headers are in `public/_headers`.

**Vercel**: import the repo; `vercel.json` sets the build and cache headers. If `SITE_URL` isn't set, the production domain is detected automatically.

## SEO

Static HTML pages (`/`, `/how-to-play/`, `/about/`, `404`) with titles, descriptions, canonical links, Open Graph and Twitter cards (`public/og.png`), WebApplication JSON-LD, `sitemap-index.xml` and `robots.txt`. The home page has crawlable text about the game under the globe.

## Not in v1

Learn mode, accounts, leaderboards, speedrun.
