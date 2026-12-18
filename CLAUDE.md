# globechan

A free daily geography game on a 3D globe. Five rounds a day, the same for everyone, plus a **blitz** mode (name every country you can against the clock) with accounts and a leaderboard.

Astro + TypeScript + three.js static site, served by a **Cloudflare Worker** that also runs a small API (`/api/*`) on **D1** (SQLite). The daily game needs no backend and is saved in the browser; only blitz uses the API.

Live repo: github.com/d1rshan/globechan · Author: d1rshan

## Commands

Node 22+. (On the author's machine Node is only on the fish shell's PATH: `fish -c 'npm test'`.)

```sh
npm run dev        # http://localhost:4321 (proxies /api to :8787)
npm run dev:api    # the Worker + local D1 on :8787 (run db:migrate:local once first; needs .dev.vars)
npm run preview    # build, then serve everything through the Worker on :4321 (same origin as dev, so Google sign-in works in both; not at the same time as dev)
npm test           # vitest (tests/*.test.ts)
npm run check      # astro check + tsc for the Worker
npm run build      # static site in dist/
npm run db:migrate:local / db:migrate   # apply migrations/ to the local / production D1
npm run deploy     # build, migrate production D1, wrangler deploy
npm run build:og   # regenerate public/og.png and public/apple-touch-icon.png
npm run build:icons # regenerate the blitz region silhouettes (src/data/region-icons.json)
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
- **Countdown:** three race lights with beeps on one note, then a higher, longer "Go!" (`sfx.count` / `sfx.go`).
- **Region icons:** each quiz is drawn as its region's silhouette (`regionIcon` in `src/lib/icons.ts`), made from the real map by `scripts/build-icons.mjs`; World is the land on one face of the globe (orthographic, clipped to a disc, with the sea drawn behind by `regionIcon`).
- **Globe:** countries outside the region are `muted`. Each answer: `correct` state, `pop()`, a `burst()` ripple, a floating `+points` (`floatText`), and a gentle ease-out glide toward it if it's off-centre. Sound climbs a scale as the combo grows. At the end, missed countries turn red, and tapping one flies to it.
- **Guests** play the same game. Their run is started on the server too, so they can sign in from the results card and claim it (`/claim`, within 24 h). Sign-in leaves the page for Google, so the run id waits in sessionStorage `globechan:claim` (written on the `globechan-before-auth` event) and `resumeClaim` saves it when the blitz page loads again, after the username step for a new player.
- Local bests per quiz are kept in localStorage `globechan:blitz`.

## Backend (`worker/`, `wrangler.jsonc`, `migrations/`)

- `worker/index.ts`: routes `/api/*`, everything else is static assets (`run_worker_first: ["/api/*"]`). The API: `me`, `username`, `runs` (start), `runs/:id/finish`, `runs/:id/claim`, `leaderboard?quiz=&period=all|week`, plus Better Auth under `/api/auth/*`. Response shapes are in `src/lib/api-types.ts`; the browser client is `src/lib/api.ts`.
- **Auth** (`worker/auth.ts`): **Google sign-in only, through Better Auth** on D1 (passed straight in as `database`). No passwords, no email sending.
  - Only three Better Auth routes are reachable (`AUTH_ROUTES` in index.ts): `POST sign-in/social`, `GET callback/google`, `POST sign-out`. Everything else (update-user, delete-user…) is a 404, so names and avatars can't be changed through it.
  - **Username is compulsory.** A first Google sign-in makes a user with `username` NULL; `/api/me` then returns `username: null` and the browser shows the picker (`POST /api/username`). Rules: 3–20 `[A-Za-z0-9_]`, unique ignoring case (`COLLATE NOCASE`), permanent. Until then `currentUser` is null: no saved runs, no leaderboard.
  - **Public data:** only the username and the Google picture (`users.image`, shown as the avatar in the header and on leaderboard rows, with the initial as a fallback). Google name and email are stored but never sent to the browser. OAuth access/refresh/id tokens are dropped before they are stored.
  - **Schema** (migrations/0002): Better Auth's core `users`, `sessions`, `accounts`, `verifications`, renamed to snake_case in `authOptions`. A user can have several `accounts` rows, so Apple/Discord/passkeys can be added later. `tests/auth.test.ts` checks the migrations against what Better Auth expects: run it after upgrading `better-auth`.
  - **Session:** cookie `globechan_session` (`__Secure-globechan_session` on https), HttpOnly, SameSite=Lax, 60 days; its value is the token plus an HMAC under `BETTER_AUTH_SECRET`, so the `sessions` table alone can't log anyone in.
  - **CSRF:** POSTs must be JSON, and `Sec-Fetch-Site: cross-site` is refused; Better Auth also checks Origin and callback URLs against `BETTER_AUTH_URL`. Sign-in and username picks are rate-limited per IP (`AUTH_LIMITER`); Better Auth's own in-memory limiter is off.
  - **Secrets** (never in the repo): `BETTER_AUTH_SECRET` (32+ chars), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, via `wrangler secret put` in production and `.dev.vars` locally (copy `.dev.vars.example`). `BETTER_AUTH_URL` is a var in wrangler.jsonc (`https://globechan.lol`), overridden in `.dev.vars`; Google's redirect URI is `<BETTER_AUTH_URL>/api/auth/callback/google`.
- **Anti-cheat, within reason:** runs are started on the server; on finish the Worker re-validates the timestamped answers with `checkRun` (known, unique, in order, ≥120 ms apart, within the limit, not longer than the run has really existed on the server) and computes the score itself.
- **Leaderboard:** each player's best run per quiz (score, then faster time), all time or last 7 days, top 50 plus your own rank.
- A daily cron deletes expired sessions and OAuth state, sign-ups that never picked a username (after 2 days), abandoned runs and unclaimed guest runs.
- Header account button: signed out (or no username yet) it opens the sign-in dialog straight away ("Continue with Google", then the username picker); signed in it opens a small menu with just the player and Sign out. `src/scripts/account.ts` (on every page; fires `globechan-account` on change and `globechan-before-auth` just before leaving for Google). Back from Google, it strips `?error=` and reopens the dialog: the picker for a new player, or the Google button with a message if sign-in failed. Keep the dialog copy minimal: no explanations.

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
src/layouts/Base.astro         <head>/SEO/OG tags, header (logo, Daily/Blitz/Leaderboard tabs, account button; `tabs={false}` on reading pages drops the tabs and keeps the full wordmark on phones), footer (How to play, About, GitHub)
src/components/GameShell.astro full-screen game shell (globe, globe tools, card with status-bar slot, confetti) + the shared game CSS
src/components/DailyGame.astro daily status bar + first card on the shell
src/components/BlitzGame.astro blitz status bar + quiz menu, race-light countdown + blitz CSS
src/scripts/daily-game.ts      daily controller: rounds, scoring, saving, renders the answer card
src/scripts/blitz-game.ts   blitz controller
src/scripts/first-cards.ts     HTML of each mode's first card (daily intro, blitz menu): rendered into the page at build time, redrawn by the controllers
src/scripts/ui.ts              shared card helpers (render, shake, confetti, countUp…)
src/scripts/globe-boot.ts      starts the globe; measures header + card so the globe fits the free space; phone keyboard handling; card fold
src/scripts/account.ts         header account menu + sign-in dialog + username picker
src/scripts/globe-controls.ts  globe tools: settings popover (sound on <900px), sound + zoom/reset buttons (desktop); work before the globe loads
src/lib/globe.ts               the three.js globe (GameGlobe class)
src/lib/globe-data.ts          loads the map data + land mesh (worker, cached); small, started before the globe chunk
src/lib/globe-mesh.ts          builds land mesh + border lines (runs in globe-worker.ts)
src/lib/globe-coords.ts        lat/lng <-> xyz, globe radius constants
src/lib/icons.ts               line icons + region silhouettes as SVG strings (use these, not emoji)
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
scripts/build-icons.mjs        draws the region silhouettes into src/data/region-icons.json
worker/                        the Cloudflare Worker (API; auth.ts = Better Auth setup); own tsconfig
migrations/                    D1 schema migrations
```

## The globe (`src/lib/globe.ts`)

Hand-written three.js, not globe.gl (that was replaced because it was laggy).

- **All land is one mesh**, built off the main thread in a Web Worker. Each country's colour and "lift" live in a small data texture, so highlighting is cheap and animates smoothly.
- **Loading fast:** building the mesh is the slow step (~0.7 s on a laptop, more on phones). `globe-boot.ts` starts `loadLand()` (globe-data.ts, no three.js) before importing the globe chunk, so the map download and mesh build overlap three.js loading; game pages preload `/data/countries.topo.json` (Base.astro, `app`). The built mesh is kept in Cache Storage (`globechan-globe`, ~5 MB), keyed by a hash of the map file + the worker's hashed URL, so repeat visits skip the build.
- **Picking** is a ray-sphere hit plus a point-in-polygon test. Taps near a tiny country snap to it, even when its dot is hidden.
- **Frames are drawn only when something changes or animates.**
- **States:** `target` (orange, bobbing), `selected` (periwinkle), `correct` (green), `wrong` (red), `muted` (grey, outside a blitz region). Small targets also get pulsing rings.
- **Effects:** `pop(id)` (flash + jump), `burst(lat, lng)` (one-off ripple), `floatText(lat, lng, html)` (rising label).
- **Camera:**
  - `flyTo`, `zoomBy` and `recenter`.
  - `fitAltitude`/`overviewAltitude` make the whole globe fit narrow phone screens.
  - `setInsets()` gets the space the header and card take (measured by globe-boot.ts); the globe centres itself in what is left and glides there when it changes (new card, keyboard). Overviews refit to the new space.
- **First card:** each mode's first card (daily intro, blitz menu) is server-rendered from `first-cards.ts`, with tiny inline scripts that fill in today's number / greeting / last quiz before the first paint and measure the card, so the loader is centred in the globe's free space from the start and never jumps.
- **Idle spin:** only between rounds, if the setting is on. Any touch pauses it for 3 s.
- **Globe tools** (GameShell.astro, in the page from the first paint so they never pop in): a settings button (plain gear) whose popover holds borders, tiny-country dots (off by default), idle spin and, below 900px, sound and reset view. Desktop (≥900px) has its own sound button plus zoom in/out/reset. They sit by the globe (right side on desktop, top-right under the header on phones), not in the header.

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
  - Answer card at the bottom on phones, on the left on desktop. Its status bar (round pips / blitz clock, score) is the card's top row.
  - The whole globe always fits above the card when zoomed out. Phones can fold the card to its status bar with the handle.
  - Keyboard: the game page follows `visualViewport` (works on iOS too); while typing, the header slides away and the globe tools hide. Name rounds focus the input inside the tap that starts them, so the keyboard opens at once.
  - Same elements on every screen size; desktop is just roomier.
  - Inputs ≥16px (stops iOS zooming).
  - No page zoom or long-press selection on the game.
  - Tap targets ≥40px.
  - Phones have no zoom buttons: pinch to zoom; reset and sound are in the settings popover.
  - Phone header: logo only, icon tabs truly centred, account on the right.
- **Icons, not emoji,** in the UI (`src/lib/icons.ts`). Emoji only where they are the content (the share text's squares).
- **Sounds** are synthesized with Web Audio (`sound.ts`); there are no audio files.

## Never change (it would break live data)

- **`EPOCH`, `ROUNDS`, the tier lists, or the shuffle seed** `globechan:tier…` in `daily.ts`. Changing them changes every past and future puzzle (a test pins puzzle #1).
- **Regenerating `countries.json` / `countries.topo.json`** can change tiers, and with them the puzzles. Adding aliases is safe.
- **The `globechan` names:** localStorage keys `globechan:v1`, `globechan:settings`, `globechan:muted` and `globechan:blitz` (renamed from `speedrun` before launch). Renaming them wipes players' streaks and settings.
- **Blitz quiz ids, time limits, regions and scoring constants** in `blitz.ts`. Leaderboard scores are only comparable while these stay the same.
- **Applied D1 migrations.** Add a new numbered file instead of editing one.
- **The session cookie name** `globechan_session`. Renaming it logs everyone out.
- **`BETTER_AUTH_SECRET`.** Rotating it logs everyone out (session cookies are signed with it).
- **The snake_case field names in `authOptions`** (worker/auth.ts). They must match the D1 columns.

## Deploy

A Cloudflare **Worker** with static assets (not Pages: the Worker serves `dist/` and the API together).

- **One-time setup:**
  1. `npx wrangler d1 create <name>`, then put its name and `database_id` into the `DB` entry in `wrangler.jsonc` (the live one is `globechan`). Scripts refer to it by the binding `DB`.
  2. `npm run db:migrate` to create the tables.
  3. Create a Cloudflare API token from the "Edit Cloudflare Workers" template, plus **D1 → Edit** (for migrations). Add it and the account id as GitHub repo secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
  4. Worker secrets: `npx wrangler secret put BETTER_AUTH_SECRET` (e.g. `openssl rand -base64 32`), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, from the Google Cloud OAuth client "globechan web" (Web application) whose authorized redirect URIs include `https://globechan.lol/api/auth/callback/google` (and `http://localhost:4321/api/auth/callback/google` for dev and preview). Worker secrets live on Cloudflare, not in GitHub, and survive deploys.
  5. Point any custom domain at the Worker, and set `BETTER_AUTH_URL` in wrangler.jsonc to it.
- **CI** (`.github/workflows/ci.yml`): every PR and push to `master` runs `check`, `test`, `build`, and applies the migrations to a throwaway local D1.
- **Automatic deploys:** a push to `master` that passes CI runs the `deploy` job: build with `SITE_URL`, migrate the production D1, `wrangler deploy`. Cloudflare's own Workers Builds is not used (it can't wait for CI).
- **Manual deploy:** `npm run deploy`.
- **`SITE_URL`** (the real origin, set in the deploy job) sets canonical URLs, OG tags, robots.txt and the sitemap. Without it they fall back to `https://globechan.lol`.
- **Cache headers** for static files are in `public/_headers`; API responses are `no-store`.

## Conventions

- **Commits:** short lowercase one-line subjects (e.g. `globe settings`, `mobile maxx`), straight to `master`.
- **Pull requests:** squash-merged, so the PR title becomes the commit message on `master`: write it in the same style as a commit subject (short, lowercase, one line). The body is a short bullet summary.
- **Dependabot** opens one grouped PR a week for npm and one for GitHub Actions, titled `chore: bump …`, from `.github/dependabot.yml`. Squash-merge them like any PR.
- **Comments:** explain *why*, briefly.
