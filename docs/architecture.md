# Architecture

An Astro + TypeScript static site with a hand-written three.js globe, served by one Cloudflare Worker that also runs a small JSON API on D1 (SQLite). Learn and the daily game work without a backend; the API holds blitz runs, accounts, the leaderboard and signed-in players' learn progress and daily games.

## Request flow

- **Static:** everything outside `/api/*` and `/u/*` is served from `dist/` by Cloudflare's asset handler (`wrangler.jsonc`, `run_worker_first: ["/api/*", "/u/*"]`). The Worker code never runs for it.
- **Profiles:** `/u/<username>` runs the Worker, which serves the one static page `dist/u/index.html` ([profiles.md](profiles.md)). `bun run dev` does the same with a Vite middleware in `astro.config.mjs`.
- **API:** `worker/index.ts` handles `/api/*`. Routes are in [leaderboard.md](leaderboard.md) (runs, board), [learn.md](learn.md) (learn), [daily.md](daily.md) (daily), [friends.md](friends.md) (friends), [profiles.md](profiles.md) (profile), [admin.md](admin.md) (admin) and [auth.md](auth.md) (me, username, `/api/auth/*`). Every response is JSON with `Cache-Control: no-store`. Errors are `{ error }` with an HTTP status.
- **Shared code:** `src/lib/learn.ts`, `blitz.ts`, `daily-check.ts` (with `daily.ts`, `scoring.ts`), `countries.ts` and `api-types.ts` are imported by both the browser and the Worker, so scoring and validation are identical on both sides.

## Pages

| Page                     | What it is                                                   |
| ------------------------ | ------------------------------------------------------------ |
| `index.astro`            | Home with Daily and Learn shortcuts and a game grid from `src/lib/games.ts` |
| `learn.astro` | Learn, full-screen ([learn.md](learn.md))             |
| `daily.astro`            | The daily game, full-screen, at `/daily/`                    |
| `blitz.astro`            | Blitz, full-screen                                           |
| `explore/index.astro`, `explore/[country].astro` | Explore (prototype): what's there and what's coming, and a country's world ([explore.md](explore.md)) |
| `leaderboard.astro`      | Leaderboard (`src/scripts/leaderboard.ts`)                   |
| `u.astro`                | Profile, served for every `/u/<username>` (`src/scripts/profile.ts`) |
| `friends.astro`          | Friends (`src/scripts/friends.ts`)                           |
| `settings.astro`         | Settings: picture, sign-in methods, delete game data (`src/scripts/settings.ts`, [auth.md](auth.md#settings)) |
| `admin.astro`            | Admin dashboard, owners and admins only (`src/scripts/admin.ts`, [admin.md](admin.md)) |
| `how-to-play.astro`      | Rules                                                        |
| `about.astro`            | About, credits, author                                       |
| `changelog.astro`        | Changelog from GitHub releases, fetched at build ([deploy.md](deploy.md#changelog)) |
| `404.astro`, `robots.txt.ts` | Not found page, robots (uses `SITE_URL`)                 |

- `layouts/Base.astro`: `<head>`, SEO/OG tags, the header (logo, Games/Daily/Learn/Explore/Leaderboard tabs, account button) and the footer (How to play, About, Changelog, GitHub). With `app`, the page is a full-screen game with no footer, and it preloads `/data/countries.topo.json` (not with `globe={false}`: explore). With `tabs={false}` (reading pages, profile, friends, admin), the tabs are dropped and phones keep the full wordmark. With `noindex` (profile, friends, admin), no canonical URL and a robots `noindex`.
- `components/GameShell.astro`: the shell shared by the game modes: globe, globe tools, the card with a status-bar slot, confetti, and the shared game CSS (region tiles included).
- `components/LearnGame.astro`, `DailyGame.astro`, `BlitzGame.astro`: each mode's status bar and first card. LearnGame also has the layer for big moments and the learn CSS; BlitzGame the race-light countdown and the blitz CSS.

## Code map

| Path                             | Role                                                                     |
| -------------------------------- | ------------------------------------------------------------------------ |
| `src/scripts/learn-game.ts`      | Learn controller: sessions, rounds, timer, passport sheet, sync ([learn.md](learn.md)) |
| `src/scripts/learn-moments.ts`   | Learn's big moments: unlocked / stamped / gold flag cards over the globe ([learn.md](learn.md#passport)) |
| `src/scripts/passport.ts`        | Passport grid, region chips with rings, country detail dialog (learn and profiles) |
| `src/scripts/daily-game.ts`      | Daily controller: rounds, scoring, saving, cards                         |
| `src/scripts/blitz-game.ts`      | Blitz controller                                                         |
| `src/explore/`, `src/scripts/explore-game.ts`, `exhibit-card.ts`, `src/lib/explore-storage.ts` | Explore: engine, kit, countries; its page, cards and `globechan:explore` ([explore.md](explore.md)) |
| `src/scripts/first-cards.ts`     | HTML of each mode's first card, rendered at build time, redrawn by controllers |
| `src/scripts/ui.ts`              | Card helpers: render, shake, confetti, countUp, copyText, gameButtons…   |
| `src/scripts/skeleton.ts`        | Loading skeletons for the card pages, shaped like each page              |
| `src/scripts/globe-boot.ts`      | Starts the globe, measures insets, phone keyboard, card fold             |
| `src/scripts/globe-controls.ts`  | Globe tools: settings popover, sound, zoom/reset                         |
| `src/scripts/account.ts`         | Header account button and menu, sign-in dialog, username picker, "Viewing as" bar (every page) |
| `src/scripts/settings.ts`        | Settings page and the delete-game-data dialog ([auth.md](auth.md#settings)) |
| `src/scripts/admin.ts`           | Admin dashboard ([admin.md](admin.md))                                   |
| `src/scripts/leaderboard.ts`     | Leaderboard page                                                         |
| `src/scripts/profile.ts`, `charts.ts` | Profile page and its SVG charts ([profiles.md](profiles.md))        |
| `src/scripts/friends.ts`, `friend-ui.ts` | Friends page; the friend button shared with profiles ([friends.md](friends.md)) |
| `src/lib/globe*.ts`              | The globe ([globe.md](globe.md))                                         |
| `src/lib/countries.ts`           | Country data, answer checking ([countries.md](countries.md))             |
| `src/lib/daily.ts`, `scoring.ts`, `storage.ts`, `stats.ts`, `share.ts`, `daily-check.ts` | Daily game ([daily.md](daily.md)) |
| `src/lib/profile.ts`             | Profile stats, chart data, spoiler window (browser and Worker)           |
| `src/lib/learn.ts`, `learn-storage.ts` | Learn maths, picker, passport, merge and validation (browser and Worker); `globechan:learn` |
| `src/lib/flags.ts`               | Flags: one SVG (`flagImg`) or a sprite-sheet cell (`flagCell`) ([learn.md](learn.md#performance)) |
| `src/lib/blitz.ts`               | Blitz quizzes, scoring, validation, auto-enter (browser and Worker)      |
| `src/lib/api.ts`, `api-types.ts` | API client and response types                                            |
| `src/lib/settings.ts`            | Globe settings (`globechan:settings`)                                    |
| `src/lib/sound.ts`               | Synthesized sound effects, mute                                          |
| `src/lib/icons.ts`               | Line icons and region silhouettes as SVG strings                         |
| `src/lib/provider-logos.ts`      | Google, Discord and GitHub marks for the sign-in dialog and settings     |
| `src/lib/geo.ts`                 | Distances, camera framing                                                |
| `src/lib/og.ts`                  | Link preview cards (`og:image`) a page can pick ([design.md](design.md#social-image)) |
| `src/lib/changelog.ts`           | Fetches GitHub releases and parses their notes (build time only)         |
| `src/styles/global.css`          | Design tokens, header, buttons, reading pages, shared card-page pieces (`.page`, `.box`, `.seg`, `.search`, quiz chips, tiles, people rows, empty states, skeletons) |
| `worker/index.ts`                | The Worker: routing, auth checks, runs, cron (own `tsconfig`)            |
| `worker/og.ts`                   | Profile link previews: per-player title and description ([profiles.md](profiles.md#link-previews)) |
| `worker/http.ts`                 | `HttpError`, `json`, `body`, `limit`                                     |
| `worker/auth.ts`, `learn.ts`, `daily.ts`, `blitz.ts`, `friends.ts`, `profile.ts`, `admin.ts`, `game-data.ts` | Better Auth setup (with the admin plugin and roles); learn, daily, blitz bests and ranking, friends and profile queries; the admin user list; deleting a player's game data |
| `migrations/`                    | D1 schema migrations                                                     |
| `tests/`                         | Vitest: `game`, `learn`, `learn-sync`, `flags`, `blitz`, `leaderboard`, `auth`, `daily-sync`, `friends`, `profile`, `og`, `admin`, `social`, `delete-data`, `changelog`, `explore`; `helpers/d1.ts` runs Worker queries on node:sqlite |

## Build scripts

| Command               | Script                    | Output                                                              |
| --------------------- | ------------------------- | ------------------------------------------------------------------- |
| `bun run build:data`  | `scripts/build-data.mjs`  | `src/data/countries.json`, `public/data/countries.topo.json` (see [countries.md](countries.md)) |
| `bun run build:icons` | `scripts/build-icons.mjs` | `src/data/region-icons.json`: blitz region silhouettes              |
| `bun run build:og`    | `scripts/build-og.mjs`    | `public/og*.png` (link preview cards), `apple-touch-icon.png`, from `scripts/og/*.svg` |
| `bun run build:flags` | `scripts/build-flags.mjs` | `public/flags/*.svg`: the pool's flags from the `flag-icons` package (MIT); `public/flags/sprite-*.webp` (colour and grey sheets) and `src/data/flag-sprite.json` |

All outputs are committed, so `bun run build` never needs the network.

`scripts/release.mjs` (`bun run release`) isn't a build step: it cuts a GitHub release, which deploys ([deploy.md](deploy.md)).

## Browser storage

| Key                    | Where           | Holds                                               | Owner                  |
| ---------------------- | --------------- | --------------------------------------------------- | ---------------------- |
| `globechan:learn`      | localStorage    | Guest progress, account cache and unsent answers, session, prefs | [learn.md](learn.md)   |
| `globechan:v1`         | localStorage    | Guests' daily games; in-progress game (everyone)     | [daily.md](daily.md)   |
| `globechan:blitz`      | localStorage    | Guests' blitz bests; last quiz (everyone)            | [blitz.md](blitz.md)   |
| `globechan:explore`    | localStorage    | Exhibits found, per country                          | [explore.md](explore.md) |
| `globechan:settings`   | localStorage    | Globe settings                                       | [globe.md](globe.md)   |
| `globechan:muted`      | localStorage    | Sound mute                                           | [design.md](design.md) |
| `globechan:claim`      | sessionStorage  | A guest run waiting to be claimed after sign-in      | [blitz.md](blitz.md)   |
| `globechan:auth-return`| sessionStorage  | Set before the Google redirect                       | [auth.md](auth.md)     |
| `globechan-globe`      | Cache Storage   | Built land mesh                                      | [globe.md](globe.md)   |

## D1 tables

| Table                                         | Holds                                   | Owner                              |
| --------------------------------------------- | --------------------------------------- | ---------------------------------- |
| `users`, `sessions`, `accounts`, `verifications` | Accounts and sign-in; roles, bans, country | [auth.md](auth.md), [admin.md](admin.md) |
| `blitz`                                       | Blitz runs                              | [leaderboard.md](leaderboard.md)   |
| `blitz_best`                                  | Each player's best run per quiz         | [leaderboard.md](leaderboard.md)   |
| `learn`, `learn_days`, `learn_merges`         | Learn records per country and skill; per-day activity; guest merges applied | [learn.md](learn.md)  |
| `daily`                                       | Signed-in players' finished daily games | [daily.md](daily.md)               |
| `friends`                                     | Friend requests and friendships         | [friends.md](friends.md)           |

## Decisions

- **Worker with static assets, not Pages:** one deploy serves the site and the API from the same origin.
- **Static first:** learn and the daily game work with no server at all; guests' progress is saved in the browser.

## Never change

- **The localStorage key names** above. Renaming them wipes players' streaks, bests and settings.
