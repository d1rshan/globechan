# Profiles

Every player has a public page, `/u/<username>`, the same for everyone: learn stats with their passport, daily stats with a score chart, and quiz bests with a run chart.

**Files:** `src/pages/u.astro`, `worker/og.ts` (link previews), `tests/og.test.ts`, `src/scripts/profile.ts`, `src/scripts/charts.ts` (SVG charts), `src/scripts/passport.ts` (passport grid and detail), `src/lib/profile.ts` (stats, chart data, spoiler window; browser and Worker), `src/lib/stats.ts` (`computeStats`), `worker/profile.ts`, `worker/learn.ts` (`profileLearn`), `tests/profile.test.ts`, `tests/learn-sync.test.ts`

## Serving

- One static page, `dist/u/index.html`. `/u/*` is in `run_worker_first` (`wrangler.jsonc`) and the Worker answers it with that page (`profilePage`); the script reads the name from the address and fixes its capitals.
- `bun run dev`: a Vite middleware in `astro.config.mjs` (`profilePages`) does the same rewrite.
- Profiles and `/friends/` are `noindex` (no canonical URL) and left out of the sitemap.

## API

| Route                                   | Returns            | Notes                                               |
| --------------------------------------- | ------------------ | --------------------------------------------------- |
| `GET /api/profile/:username`            | `Profile`          | Public. 404 for no such player. `RUN_LIMITER` 30/min per account or guest IP |
| `GET /api/profile/:username/day/:date`  | `ProfileDayDetail` | One daily game's rounds. Spoilers held back (below) |

`Profile` = `username`, `avatar`, `since` (`users.created_at`), `relation` (`self`, a `FriendState`, or null signed out), `learn` (`days`, `countries`: every met country's `PassportEntry` with levels worked out at request time, `tiles`, `skill`), `daily` (`days`: date, number, total; `skill`), `quizzes` (per played quiz: `best`, global `rank` of `players`, `runs` — the latest `PROFILE_RUNS` = 500 — `pbBefore`, the best score among older runs left out (null when none were), and `runCount`). `best` and its rank come from `blitz_best` through the leaderboard's own query (`rankStatement` in `worker/leaderboard.ts`), one batch for every quiz; `runs` and `runCount` from `blitz`.

## Sections

The header has no Games / Daily / Learn / Explore / Leaderboard tabs here (`tabs={false}`), just the logo and account button.

1. **Header:** avatar (built-in fallback), username, "Playing since Mon YYYY", the friend button for signed-in visitors ([friends.md](friends.md)), Share (`navigator.share`, else copy the link).
2. **Learn** (the `learn` and `learn_days` tables: signed-in progress, merged from the guest's on sign-in; [learn.md](learn.md)):
   - Tiles: unlocked of 195, stamped (gold included), gold, learning streak with best, total active time (`learnTiles`).
   - Chart: a bar per day for minutes learned, and a line for the unlocked count climbing on its own scale, its latest value labelled (`learnSlots`, `learnChart`; unlock days are UTC dates). 30 days / 90 days / All. Tapping a bar shows that day: rounds right, new countries, unlocked by then.
   - Skill line (`learnSkill`): accuracy and mean seconds for Name and Find.
   - **Passport:** region chips with a ring of unlocked progress (gold when every country is unlocked); the grid of flags, strongest first, never-met countries greyed; the first 12, then "Show all". The grid is built once with every country; a chip or Show all only hides and shows cards ([learn.md](learn.md#performance)). Tapping a flag opens its detail.
3. **Daily** (the `daily` table: signed-in games only):
   - Tiles: played, streak, best streak, best, average (`dailyTiles`).
   - Chart: a bar per day coloured like the share squares (`scoreBucket`: ≥ 65% green, ≥ 40% yellow), gaps for missed days, the 7-day average line (`chartSlots`). 30 days / 90 days / All (from the first game, at least 30 days).
   - Tapping a bar (snaps to the nearest game) opens that day below: score, squares, each round with country, tries or km off, seconds and points. Arrows (and ← →) step through games.
   - Skill line (`dailySkill`, server side): first-try rate on name rounds, median km off on find rounds, mean seconds per round.
4. **Games** (finished runs): Name It / Find It switch, then region chips, played first; unplayed ones are faded links to that quiz. Tiles: best score, found, time, global rank, runs. Chart: each run's score as a line (x = run 1…N, not time, so bursts of runs don't bunch up) with a soft fill in the region colour, the best so far as a dashed line (`runSeries`, starting from `pbBefore`), filled dots on new bests. The y-axis fits the scores with some room (`niceRange`) rather than starting at 0, so improvement shows. Tapping (snaps to the nearest run) shows the run's number, date, score, found and time.
5. **Empty states:** your own profile invites you to play (or start learning); visitors see "Hasn't played yet" ("Hasn't started learning yet"). Unknown name: a friendly not-found card.

## Link previews (`profileMeta`, `withMeta` in `worker/og.ts`)

The static page's title and description are generic, so `profilePage` rewrites them (with `HTMLRewriter`) for the player before sending it: `<title>`, `description`, `og:` and `twitter:` title and description, plus an `og:url` (the layout leaves it out on `noindex` pages). The image is the generic profile card (`og-profile.png`, [design.md](design.md#social-image)).

- **Title:** `<username> | globechan`.
- **Description:** `<username> on globechan.`, then daily puzzles played with the current streak (or the best one, once it's over), then one quiz best with its global rank: World if played, else the quiz they got furthest through. With no games: `<username> plays globechan, a geography game on a 3D globe.`
- The page uses generic metadata for a missing player, a failed query or an exhausted `BURST_LIMITER` allowance (120 previews/min per IP). Named profiles always send `Cache-Control: no-store` and drop template validators. The Worker strips conditional and range headers before fetching the full template.
- `bun run dev` doesn't rewrite (the Vite middleware serves the static page); `bun run preview` does.

## Spoilers (`puzzleMayBeLive`, enforced in `profileDay`)

A date may still be someone's today until it ends at UTC−12: noon UTC the next day. Until then `profileDay` sends `countryId` and `guessId` as null (`hidden: true`) unless the viewer is signed in and has a `daily` row for that date (the owner always has). Rounds show as "Round 1 · Name it" instead.

`profile.ts` fetches the summary alongside the account check and waits for both before showing the friend controls. It shares pending day lookups within the same view and refetches settled ones when a day is reopened. Changing accounts clears the open day and discards its pending results.

## Streak on a profile (`streakToday`)

Dates are the owner's local dates and the server doesn't know their time zone. The streak is alive while its last day could still be the owner's today or yesterday somewhere: on or after the day before the UTC date 12 hours ago. It's counted back from that last day.

## Decisions

- **Public, one page for all:** nothing private is on it, so no per-viewer variants beyond the friend button and spoilers.
- **Hand-written SVG charts:** no chart library; drawn at the real pixel width, details in a card under the chart rather than tooltips, taps snap to the nearest bar or dot (≥ 40 px targets in effect).
- **A day's rounds load on tap:** the summary stays small (dates and totals only).
- **Not on profiles:** friends, heatmaps, comparisons, per-player OG images (previews get the player's text on the generic profile card).
