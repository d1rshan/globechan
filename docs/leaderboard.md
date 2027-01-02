# Runs and leaderboard

Timed games share the same runs API. Name It keeps the original region ids. Find It and Flag It prefix theirs with `find-` and `flag-`, so scores and ranks stay separate.

Runs are started and finished on the Worker, which re-checks and scores them, then ranks each player's best run of all time per quiz, globally or among friends. There is no daily leaderboard.

**Files:** `worker/index.ts` (routes, cron), `worker/leaderboard.ts` (`blitz_best`, ranking queries, paging), `src/lib/quiz.ts` (`checkRun`, `scoreRun`), `src/lib/api-types.ts`, `src/lib/api.ts`, `src/scripts/leaderboard.ts`, `src/pages/leaderboard.astro`

## API

| Route                          | Body                      | Returns          | Notes                                                    |
| ------------------------------ | ------------------------- | ---------------- | -------------------------------------------------------- |
| `POST /api/runs`               | `{ quiz }`                | `{ runId, order? }` 201  | Guests too. `RUN_LIMITER`: 30/min per IP                 |
| `POST /api/runs/:id/finish`    | `{ answers, durationMs }` | `FinishedRun`    | Name It and Find It send `answers`. Flag It sends `events`. Time is measured from Go. `BURST_LIMITER`: 120/min per IP before the run lookup. |
| `POST /api/runs/:id/claim`     | `{}`                      | `FinishedRun`    | Signed in only. Gives a guest run to the player. `RUN_LIMITER`: 30/min per account before the run lookup. |
| `GET /api/leaderboard?quiz=&scope=global\|friends&cursor=` | – | `Board`       | Defaults: `world`, `global`. `friends`: 401 signed out. Bad `cursor`: 400. `BURST_LIMITER`: 120/min per account or guest IP across quizzes and pages. |

`FinishedRun` = the `RunScore` (found, total, base, pace, clear, score) + `durationMs`, `saved`, `rank` (all-time, or null), `newBest`. `Board` = `{ quiz, scope, entries, me, players, next }`:

- `entries`: global, one page of `BOARD_SIZE` = 50 in leaderboard order; friends, the whole circle. Ranked within the scope.
- `me`: your best wherever it is, `rank` within the scope; in the friends scope also `globalRank`. Sent with every page.
- `players`: players with a run in the scope.
- `next`: global only, the cursor for the next page, or null on the last page (always null among friends).

The global board loads alongside the header's account check. The page waits for both before highlighting your row. The friends view checks sign-in first. Changing accounts clears the displayed board and rank before loading the new viewer's results.

Run ids are 18 random bytes, base64url; they're secret and never shown.

## `blitz` table (migrations/0002, renamed from `runs` in 0003)

| Column        | Meaning                                                    |
| ------------- | ---------------------------------------------------------- |
| `id`          | Random run id (PK)                                         |
| `user_id`     | Player, or NULL for a guest run. Cascades on user delete   |
| `quiz`        | Quiz id                                                    |
| `started_at`  | Server time (ms) the run was created                       |
| `finished_at` | Server time of finish; NULL while unfinished               |
| `total`       | Countries in the quiz                                      |
| `found`, `duration_ms`, `score` | Set on finish, computed by the server    |
| `answers`     | JSON of the validated `[{ id, t, mistakes? }]`                        |
| `flag_order` | Server-shuffled country ids, used only for Flag It (migration 0010) |

Indexes: `blitz_user (user_id, quiz)`, `blitz_started (started_at)`. (`blitz_board` went in 0005: only the old window-function rankings used it.)

## `blitz_best` table (migrations/0005)

Each player's best finished run per quiz, one row per `(user_id, quiz)` (PK). `blitz` stays the source of truth; this is a stored copy so rankings read one row per player instead of every run. 0005 backfilled it from the existing runs.

| Column | Meaning |
| ------ | ------- |
| `user_id`, `quiz` | Player (cascades on user delete) and quiz |
| `run_id` | The `blitz` run it copies |
| `score`, `found`, `total`, `duration_ms`, `finished_at` | Copied from that run |

"Best" is the board's order: highest score, then fastest, then earliest finish. Index `blitz_best_board (quiz, score DESC, duration_ms, finished_at, user_id)` is that order, with `user_id` last so a cursor names one row.

**Kept current:** `saveRun` runs in one D1 batch when a run is finished by a signed-in player, or claimed: read the player's stored best, the finish or claim `UPDATE`, `UPSERT_BEST_SQL` (`INSERT … SELECT FROM blitz … ON CONFLICT DO UPDATE … WHERE` strictly better, ties going to the earlier finish), then the player's rank.

## Finishing a run (anti-cheat, within reason)

1. Refused if already finished (409), or older than the quiz limit + `FINISH_GRACE_MS` (10 min) (410).
2. `checkRun` checks the submitted answers against the stored quiz. Any failure is a 422:
   - `answers` is a list, no longer than the quiz.
   - Each id is in this quiz, appears once, and `t` is a finite number ≥ 0, in order.
   - Find It accepts an optional nonnegative integer `mistakes` per correct answer. The Worker computes the capped penalty from this client-reported count. Omitted counts default to zero.
   - Minimum gap between correct answers is 200 ms for Find It. Name It also requires 45 ms per character of the shortest accepted name.
   - `t` ≤ limit + `CLOCK_SLACK_MS` (2.5 s).
   - `durationMs` is clamped to [last answer, limit] and must be ≤ the server's real elapsed time + 2.5 s.
3. The server scores it with `scoreRun` (the client never sends a score), then `UPDATE … WHERE finished_at IS NULL RETURNING *`, so a double submit is harmless.
4. If the run has a player, `saveRun` (above) in the same batch: `newBest` (a higher score than their stored best, or no best yet) and the global `rank`.

**Flag It:** at start the server stores the shuffled order and returns it with the run id. Finish accepts `{ events, durationMs }`. Each event is `{ t, guess }` for a recognized typed name or `{ t, skip: true }`. The Worker replays against the stored order. Wrong names count against the current flag and skipping puts it last. Only a correct answer removes a flag and earns points. The Worker bounds event counts and guess lengths and checks eligibility, gaps between events, end time, and wall time after the countdown. The run can finish only once. An existing account's run can be finished only by that account. A client can read the deck it receives, so this is a check against impossible timelines and arbitrary scores. A guest still claims a finished run through the standard claim route.

**Claim:** must be signed in, the run finished, and either unowned and finished within `CLAIM_WINDOW_MS` (24 h) or already yours. `UPDATE … WHERE user_id IS NULL`, through `saveRun` (claiming your current best again still says `newBest`).

## Ranking

Everything reads `blitz_best` (`worker/leaderboard.ts`), so the board, a run's result, a profile and `/api/me` agree. Ties (same score **and** time) share a rank, as `RANK()` would; players need a username to be shown.

| Query | Returns |
| ----- | ------- |
| `PAGE_SQL` | One global page straight off the index, after the cursor (keyset, never `OFFSET`, so page N costs what page 1 does), joined to `users`. Fetches 51 to know if there's a next page |
| `RANK_ONLY_SQL` | One player's global rank = 1 + bests with a higher score + bests with the same score and less time (friends `me.globalRank` and run results) |
| `RANKED_BEST_SQL` | The global board's `me`: one player's best and global rank |
| `RANK_OF_SQL` (`rankStatement`) | One player's best, global rank and quiz player count (profiles and link previews) |
| `FRIENDS_SQL` | You and your accepted friends' bests ([friends.md](friends.md)), at most 1 + `FRIEND_CAP` = 201, ranked among yourselves in code |

`players` (global) is `COUNT(*)` of the quiz's bests. Ranks on a page are counted in code (`rankRows`) from the sorted rows, carrying on from the cursor.

**Cursor:** opaque to the client: base64url JSON of the previous page's last row, `{ s: score, d: duration_ms, f: finished_at, u: user_id, r: its rank, p: its position }`, so a tie that spans pages keeps its rank. `parseCursor` checks it (integers ≥ 0, `1 ≤ r ≤ p`, a short `u`); anything else is a 400.

`/api/me` reads the player's `blitz_best` rows (by primary key), with no ranking, to keep page loads cheap.

## Leaderboard page

Scrollable game cards populated from the home catalogue, with swipe, keyboard and native horizontal scrolling when they overflow, quiz strip (region icons and colours) beside Global / Friends, a top-3 podium (which fits its card to the podium when there are exactly three players and no rows), the rest as a list (avatar, username, score, found/total, time), and a bar pinned to the bottom with your own global rank (in the friends view too, from `me.globalRank`), or a sign-in prompt. Global shows 50 at a time; "Show more" (`loadMore`) appends the next page (a retry if it fails) and goes away on the last page. Switching quiz or scope starts over; the page isn't in the URL. While you're below everything loaded, your own row is appended after a "···" gap, with the scope's rank; once the list reaches you, your row in it is highlighted instead. The friends view has the whole circle and no "Show more". Every player, your own bar included, links to their profile (`/u/<username>`, [profiles.md](profiles.md)). Friends signed out shows a sign-in prompt; the friends view links to `/friends/`. `?quiz=` and `?scope=friends` deep-link; an old `?period=` is ignored.

## Cleanup cron

Daily at 04:17 UTC (`wrangler.jsonc`), `scheduled()` deletes in one batch:

- expired `sessions` and `verifications`
- users with no username created over 2 days ago (their sessions and accounts cascade; they can't have runs)
- unfinished runs older than the longest limit + grace + 1 day
- guest runs older than 2 days (the claim window + 1 day)

Players' finished runs are never deleted.

## Decisions

- **Runs start on the server:** the server knows how long a run really took, so a client can't stretch time.
- **The server computes the score** from timestamped answers using the same code as the browser.
- **Players' finished runs are kept forever:** profiles chart every run; the board shows only each player's best.
- **All time only:** no weekly board. Friends give a smaller board to climb instead.
- **A stored best per player (`blitz_best`):** rankings read one row per player in index order instead of ranking every run on each request; that makes paging cheap.
- **Keyset paging, not `OFFSET`:** every page costs the same. No jump to your own page yet.
- **Anti-cheat is "within reason":** it stops scripts and impossible runs, not a determined human.

## Never change

- Quiz ids, limits and scoring constants (see [quiz.md](quiz.md)): stored scores stop being comparable.
- Applied migrations: add a new numbered file instead.
