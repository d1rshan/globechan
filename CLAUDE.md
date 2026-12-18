# globechan

A free daily geography game on a 3D globe. Five rounds a day, the same for everyone, plus a **blitz** mode (name every country you can against the clock) with accounts and a leaderboard.

Astro + TypeScript + three.js static site, served by a **Cloudflare Worker** that also runs a small API (`/api/*`) on **D1** (SQLite). The daily game needs no backend and is saved in the browser; only blitz uses the API.

Live repo: github.com/d1rshan/globechan · Author: d1rshan

## Commands

Node 22+. (On the author's machine Node is only on the fish shell's PATH: `fish -c 'npm test'`.)

```sh
npm run dev        # http://localhost:4321 (proxies /api to :8787)
npm run dev:api    # the Worker + local D1 on :8787 (run db:migrate:local once first)
npm run preview    # build, then serve everything through the Worker on :8787
npm test           # vitest (tests/*.test.ts)
npm run check      # astro check + tsc for the Worker
npm run build      # static site in dist/
npm run db:migrate:local / db:migrate   # apply migrations/ to the local / production D1
npm run deploy     # build, migrate production D1, wrangler deploy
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

## Blitz (`src/lib/blitz.ts`, `src/scripts/blitz-game.ts`)

- **Quizzes:** World (195, 15:00) and six regions: Europe 45, Asia 47, Africa 54, North America 23, South America 12, Oceania 14. Regions come from Natural Earth's continents via `regionOf`, with fixes: the "Seven seas" islands go by subregion (Seychelles, Mauritius → Africa; Maldives → Asia) and Cyprus is in Europe.
- **Auto-enter, no Enter key.** Uses the same exact-match answer checking as the daily game. `matchTyped` returns `wait: true` when the text also starts another *unnamed* quiz country's name ("niger"/"nigeria", "uk"/"ukraine", "guinea", "dominica"); the game then waits 650 ms for more typing (Enter settles it at once). After a name goes in, `continuesName` swallows a longer form of it being typed ("united states of america"), and gives the letters back if they turn out to start another country (`startsAnyName`).
- **End anytime.** Two taps on "End run". Time-up and clearing the quiz end it too.
- **Scoring** (shared by browser and Worker): 100 per country + pace bonus `50 × e^(−gap/8 s)` per answer (gap = time since the previous answer) + clear bonus `n × 50 × (0.5 + 0.5 × time left)` for naming all. The score never goes down during a run, so stopping early costs nothing and short runs still score fairly.
- **Globe:** countries outside the region are `muted`. Each answer: `correct` state, `pop()`, a `burst()` ripple, a floating `+points` (`floatText`), and a gentle ease-out glide toward it if it's off-centre. Sound climbs a scale as the combo grows. At the end, missed countries turn red, and tapping one flies to it.
- **Guests** play the same game. Their run is started on the server too, so they can make an account on the results card and claim it (`/claim`, within 24 h).
- Local bests per quiz are kept in localStorage `globechan:blitz`.

## Backend (`worker/`, `wrangler.jsonc`, `migrations/`)

- `worker/index.ts`: routes `/api/*`, everything else is static assets (`run_worker_first: ["/api/*"]`). The API: `me`, `signup`, `login`, `logout`, `runs` (start), `runs/:id/finish`, `runs/:id/claim`, `leaderboard?quiz=&period=all|week`. Response shapes are in `src/lib/api-types.ts`; the browser client is `src/lib/api.ts`.
- **Auth** (`worker/auth.ts`), no library: username (3–20 `[A-Za-z0-9_]`, unique ignoring case) + password (8+). PBKDF2-SHA256, 100k iterations (the Workers maximum). Session = random token in an HttpOnly Secure SameSite=Lax cookie `globechan_session`; D1 stores only its SHA-256. CSRF: POSTs must be JSON, and `Sec-Fetch-Site: cross-site` is refused. Login/signup are rate-limited per IP (`AUTH_LIMITER`).
- **Anti-cheat, within reason:** runs are started on the server; on finish the Worker re-validates the timestamped answers with `checkRun` (known, unique, in order, ≥120 ms apart, within the limit, not longer than the run has really existed on the server) and computes the score itself.
- **Leaderboard:** each player's best run per quiz (score, then faster time), all time or last 7 days, top 50 plus your own rank.
- A daily cron deletes expired sessions, abandoned runs and unclaimed guest runs.
- Header account button + login/signup dialog: `src/scripts/account.ts` (on every page; fires `globechan-account` on change).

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
src/pages/index.astro          home = the full-screen daily game (Base with `app`: no footer)
src/pages/blitz.astro       blitz mode (full-screen)
src/pages/leaderboard.astro    leaderboard (src/scripts/leaderboard.ts)
src/pages/how-to-play.astro    rules
src/pages/about.astro          about, credits, author
src/layouts/Base.astro         <head>/SEO/OG tags, header (logo, nav, account button, settings slot on game pages), footer
src/components/GameShell.astro full-screen game shell (globe, HUD slot, card, confetti) + the shared game CSS
src/components/DailyGame.astro daily HUD on the shell
src/components/BlitzGame.astro blitz HUD, countdown + blitz CSS
src/scripts/daily-game.ts      daily controller: rounds, scoring, saving, renders the answer card
src/scripts/blitz-game.ts   blitz controller
src/scripts/ui.ts              shared card helpers (render, shake, confetti, countUp…)
src/scripts/globe-boot.ts      starts the globe on a game page
src/scripts/account.ts         header account menu + login/signup dialog
src/scripts/globe-controls.ts  header settings menu, floating zoom/reset buttons (desktop)
src/lib/globe.ts               the three.js globe (GameGlobe class)
src/lib/globe-mesh.ts          builds land mesh + border lines (runs in globe-worker.ts)
src/lib/globe-coords.ts        lat/lng <-> xyz, globe radius constants
src/lib/countries.ts           country data, answer checking
src/lib/daily.ts               which countries each day
src/lib/scoring.ts             daily points
src/lib/blitz.ts            blitz quizzes, scoring, run validation, auto-enter (browser AND Worker)
src/lib/api.ts, api-types.ts   API client and response types
src/lib/storage.ts             saved games, streaks, stats
src/lib/settings.ts            globe settings (saved)
src/lib/sound.ts               synthesized sound effects + mute
src/lib/share.ts               share text
src/lib/geo.ts                 distances, camera framing
src/styles/global.css          design tokens, header, buttons, reading pages
scripts/build-data.mjs         builds countries.json + countries.topo.json from Natural Earth
scripts/build-og.mjs           renders the share image from scripts/og/og.svg
worker/                        the Cloudflare Worker (API); own tsconfig
migrations/                    D1 schema migrations
```

## The globe (`src/lib/globe.ts`)

Hand-written three.js, not globe.gl (that was replaced because it was laggy).

- **All land is one mesh**, built off the main thread in a Web Worker. Each country's colour and "lift" live in a small data texture, so highlighting is cheap and animates smoothly.
- **Picking** is a ray-sphere hit plus a point-in-polygon test. Taps near a tiny country snap to it, even when its dot is hidden.
- **Frames are drawn only when something changes or animates.**
- **States:** `target` (orange, bobbing), `selected` (periwinkle), `correct` (green), `wrong` (red), `muted` (grey, outside a blitz region). Small targets also get pulsing rings.
- **Effects:** `pop(id)` (flash + jump), `burst(lat, lng)` (one-off ripple), `floatText(lat, lng, html)` (rising label).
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

- **`EPOCH`, `ROUNDS`, the tier lists, or the shuffle seed** `globechan:tier…` in `daily.ts`. Changing them changes every past and future puzzle (a test pins puzzle #1).
- **Regenerating `countries.json` / `countries.topo.json`** can change tiers, and with them the puzzles. Adding aliases is safe.
- **The `globechan` names:** localStorage keys `globechan:v1`, `globechan:settings`, `globechan:muted` and `globechan:blitz` (renamed from `speedrun` before launch). Renaming them wipes players' streaks and settings.
- **Blitz quiz ids, time limits, regions and scoring constants** in `blitz.ts`. Leaderboard scores are only comparable while these stay the same.
- **Applied D1 migrations.** Add a new numbered file instead of editing one.
- **The session cookie name** `globechan_session`. Renaming it logs everyone out.

## Deploy

A Cloudflare **Worker** with static assets (not Pages: the Worker serves `dist/` and the API together).

- **One-time setup:**
  1. `npx wrangler d1 create <name>`, then put its name and `database_id` into the `DB` entry in `wrangler.jsonc` (the live one is `globechan`). Scripts refer to it by the binding `DB`.
  2. `npm run db:migrate` to create the tables.
  3. Create a Cloudflare API token from the "Edit Cloudflare Workers" template, plus **D1 → Edit** (for migrations). Add it and the account id as GitHub repo secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
  4. Point any custom domain at the Worker.
- **CI** (`.github/workflows/ci.yml`): every PR and push to `master` runs `check`, `test`, `build`, and applies the migrations to a throwaway local D1.
- **Automatic deploys:** a push to `master` that passes CI runs the `deploy` job: build with `SITE_URL`, migrate the production D1, `wrangler deploy`. Cloudflare's own Workers Builds is not used (it can't wait for CI).
- **Manual deploy:** `npm run deploy`.
- **`SITE_URL`** (the real origin, set in the deploy job) sets canonical URLs, OG tags, robots.txt and the sitemap. Without it they fall back to `https://globechan.lol`.
- **Cache headers** for static files are in `public/_headers`; API responses are `no-store`.

## Conventions

- **Commits:** short lowercase one-line subjects (e.g. `globe settings`, `mobile maxx`), straight to `master`.
- **Pull requests:** squash-merged, so the PR title becomes the commit message on `master`: write it in the same style as a commit subject (short, lowercase, one line). The body is a short bullet summary.
- **Dependabot** opens one grouped PR a week for npm (`[deps] bump …`) and one for GitHub Actions (`[ci] bump …`), from `.github/dependabot.yml`. Squash-merge them like any PR.
- **Comments:** explain *why*, briefly.
