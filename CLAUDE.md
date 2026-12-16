# Globie

A free daily geography game on a 3D globe. Five rounds a day, the same for everyone. Static site: Astro + TypeScript + three.js. No backend, no accounts; everything is saved in the browser.

Live repo: github.com/d1rshan/globie · Author: d1rshan

## Commands

Node 22+. (On the author's machine Node is only on the fish shell's PATH: `fish -c 'npm test'`.)

```sh
npm run dev        # http://localhost:4321
npm test           # vitest (tests/game.test.ts)
npm run check      # astro check (TypeScript)
npm run build      # static site in dist/
npm run build:og   # regenerate public/og.png and public/apple-touch-icon.png
npm run build:data # regenerate country data (see "Never change" first)
```

Run `test`, `check` and `build` before calling work done.

## The game

| Round | Mode | Difficulty |
|---|---|---|
| 1–3 | **Name it**: a country glows orange, type its name | easy, medium, hard |
| 4–5 | **Find it**: we name a country, tap it on the globe | medium, hard |

- **Name rounds:** 3 tries. Press Enter to guess. Answers must match exactly (see "Answer checking"). Unknown names never cost a try.
- **Find rounds:** tap, then "Lock it in". Score falls with distance from the country's border.
- **Scoring** (`src/lib/scoring.ts`): up to 1,500 a round, 7,500 a day.
  - Name: 1,000 / 600 / 300 by try.
  - Find: 1,000 inside, else `1000 × e^(−km/1500)`.
  - Speed bonus: up to +500, falling to 0 over 30 s, scaled by the round's accuracy. The clock starts after the camera finishes flying.
- **Results:** score, per-round breakdown, stats (played, streak, best streak, best score), a spoiler-free share text with 🟩🟨🟥 squares, and a countdown to the next puzzle.

## Daily puzzle selection (`src/lib/daily.ts`)

- The pool is the 193 UN members plus Vatican City and Palestine: 195 countries in 3 tiers (easy 50, medium 70, hard 75), from `src/data/countries.json`.
- Each tier is walked through a seeded shuffle, with a new shuffle each full pass, so nothing repeats until the whole tier has been used.
- The puzzle depends only on the player's **local** calendar date. Puzzle #1 is 2026-12-15 (`EPOCH`).

## Answer checking (`src/lib/countries.ts`)

JetPunk/Sporcle style: **exact match only**, against curated accepted names. Case, accents, punctuation and spacing are ignored, and a leading "the" is optional.

- **No fuzzy matching.** No typo correction and no completing partial names. This is deliberate; don't add it back.
- **Accepted names:** `aliases` in countries.json, plus `EXTRA_ALIASES` in countries.ts. Add real alternative names and abbreviations only, never misspellings.
- **Ambiguous names are rejected:** "korea", "congo" and "dr" (the `AMBIGUOUS` set).
- **Places that are never answers** (Greenland, Puerto Rico…) return `kind: 'other'`; like unknown names, the input just shakes.
- **Each alias belongs to one country only.** `buildIndex` throws on a clash, and a test checks it.

## Code map

```
src/pages/index.astro          home = the full-screen game (Base with `app`: no footer)
src/pages/how-to-play.astro    rules
src/pages/about.astro          about, credits, author
src/layouts/Base.astro         <head>/SEO/OG tags, header (logo, nav, settings slot on the game page), footer
src/components/DailyGame.astro game shell markup + ALL game CSS
src/scripts/daily-game.ts      game controller: rounds, scoring, saving, renders the answer card
src/scripts/globe-controls.ts  header settings menu, floating zoom/reset buttons (desktop)
src/lib/globe.ts               the three.js globe (GameGlobe class)
src/lib/globe-mesh.ts          builds land mesh + border lines (runs in globe-worker.ts)
src/lib/globe-coords.ts        lat/lng <-> xyz, globe radius constants
src/lib/countries.ts           country data, answer checking
src/lib/daily.ts               which countries each day
src/lib/scoring.ts             points
src/lib/storage.ts             saved games, streaks, stats
src/lib/settings.ts            globe settings (saved)
src/lib/sound.ts               synthesized sound effects + mute
src/lib/share.ts               share text
src/lib/geo.ts                 distances, camera framing
src/styles/global.css          design tokens, header, buttons, reading pages
scripts/build-data.mjs         builds countries.json + countries.topo.json from Natural Earth
scripts/build-og.mjs           renders the share image from scripts/og/og.svg
```

## The globe (`src/lib/globe.ts`)

Hand-written three.js, not globe.gl (that was replaced because it was laggy).

- **All land is one mesh**, built off the main thread in a Web Worker. Each country's colour and "lift" live in a small data texture, so highlighting is cheap and animates smoothly.
- **Picking** is a ray-sphere hit plus a point-in-polygon test. Taps near a tiny country snap to it, even when its dot is hidden.
- **Frames are drawn only when something changes or animates.**
- **States:** `target` (orange, bobbing), `selected` (periwinkle), `correct` (green), `wrong` (red). Small targets also get pulsing rings.
- **Camera:**
  - `flyTo`, `zoomBy` and `recenter`.
  - `fitAltitude`/`overviewAltitude` make the whole globe fit narrow phone screens.
  - `resize()` keeps the globe clear of the answer card and the HUD.
- **Idle spin:** only between rounds, if the setting is on. Any touch pauses it for 3 s.
- **Settings** (⚙ button in the header, game page only, saved): sound, tiny-country indicators (off by default), borders, idle spin.

## Design

Soft pastel, clean, slightly 3D (chunky white cards and buttons with a thicker bottom edge). Friendly but **not girly**: no pink, no hearts.

- **Colours:**
  - background off-white `#f7f5ef`, ink `#34405a`
  - primary teal `#3fbfae`, periwinkle `#7f93ff`
  - highlighted country tangerine `#ff9a3d`
  - land in soft mint/sage/lavender/sand pastels; the ocean has no shiny glare spot
- **Fonts:** Fredoka (headings), Nunito (body), self-hosted via @fontsource.
- **Copy:** short and friendly. No filler hints.
- **Mobile first.** Most players are on phones.
  - Answer card at the bottom on phones, on the left on desktop.
  - Same elements on every screen size; desktop is just roomier.
  - Inputs ≥16px (stops iOS zooming).
  - No page zoom or long-press selection on the game.
  - Tap targets ≥40px.
  - Phones have no floating globe buttons: pinch to zoom, and reset is in the ⚙ menu.
- **Sounds** are synthesized with Web Audio (`sound.ts`); there are no audio files.

## Never change (it would break live data)

- **`EPOCH`, `ROUNDS`, the tier lists, or the shuffle seed** `geo-game:tier…` in `daily.ts`. Changing them changes every past and future puzzle. The seed keeps the old project name on purpose.
- **Regenerating `countries.json` / `countries.topo.json`** can change tiers, and with them the puzzles. Adding aliases is safe.
- **localStorage keys** `geo-game:v1`, `geo-game:settings` and `geo-game:muted`. Renaming them wipes players' streaks and settings.

## Deploy

Cloudflare, static output in `dist/`.

- **Build command:** `npm run build`.
- **Environment variables:**
  - `SITE_URL` (the real origin) sets canonical URLs, OG tags, robots.txt and the sitemap. Without it they fall back to `https://globie.pages.dev`.
  - `NODE_VERSION=22`.
- **Cache headers** are in `public/_headers`.

## Conventions

- **Commits:** short lowercase one-line subjects (e.g. `globe settings`, `mobile maxx`), straight to `master`.
- **Comments:** explain *why*, briefly.
