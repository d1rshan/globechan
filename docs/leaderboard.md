# Runs and leaderboard

The server side of blitz: runs are started and finished on the Worker, which re-checks and scores them, then ranks each player's best run of all time per quiz, globally or among friends. There is no daily leaderboard.

**Files:** `worker/index.ts` (routes, cron), `worker/blitz.ts` (ranking queries), `src/lib/blitz.ts` (`checkRun`, `scoreRun`), `src/lib/api-types.ts`, `src/lib/api.ts`, `src/scripts/leaderboard.ts`, `src/pages/leaderboard.astro`

## API

| Route                          | Body                      | Returns          | Notes                                                    |
| ------------------------------ | ------------------------- | ---------------- | -------------------------------------------------------- |
| `POST /api/runs`               | `{ quiz }`                | `{ runId }` 201  | Guests too. `RUN_LIMITER`: 30/min per IP                 |
| `POST /api/runs/:id/finish`    | `{ answers, durationMs }` | `FinishedRun`    | `answers` = `[{ id, t }]`, `t` = ms since Go             |
| `POST /api/runs/:id/claim`     | `{}`                      | `FinishedRun`    | Signed in only. Gives a guest run to the player          |
| `GET /api/leaderboard?quiz=&scope=global\|friends` | –     | `Board`          | Defaults: `world`, `global`. `friends`: 401 signed out   |

`FinishedRun` = the `RunScore` (found, total, base, pace, clear, score) + `durationMs`, `saved`, `rank` (all-time, or null), `newBest`. `Board` = `{ quiz, scope, entries (top 50, ranked within the scope), me (your best even below 50, `rank` within the scope; in the friends scope also `globalRank`), players (in the scope) }`. Run ids are 18 random bytes, base64url; they're secret and never shown.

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
| `answers`     | JSON of the validated `[{ id, t }]`                        |

Indexes: `blitz_board (quiz, finished_at)` for finished player runs, `blitz_user (user_id, quiz)`, `blitz_started (started_at)`.

## Finishing a run (anti-cheat, within reason)

1. Refused if already finished (409), or older than the quiz limit + `FINISH_GRACE_MS` (10 min) (410).
2. `checkRun` accepts only what a human could type. Any failure is a 422:
   - `answers` is a list, no longer than the quiz.
   - Each id is in this quiz, appears once, and `t` is a finite number ≥ 0, in order.
   - Each gap ≥ `minGapMs(id)` = max(200 ms, 45 ms × length of the country's shortest accepted name).
   - `t` ≤ limit + `CLOCK_SLACK_MS` (2.5 s).
   - `durationMs` is clamped to [last answer, limit] and must be ≤ the server's real elapsed time + 2.5 s.
3. The server scores it with `scoreRun` (the client never sends a score), then `UPDATE … WHERE finished_at IS NULL RETURNING *`, so a double submit is harmless.
4. If the run has a player: `newBest` (beats their previous max score for the quiz) and the global `rank` (`rankOf`).

**Claim:** must be signed in, the run finished, and either unowned and finished within `CLAIM_WINDOW_MS` (24 h) or already yours. `UPDATE … WHERE user_id IS NULL`.

## Ranking

Every ranking query (`worker/blitz.ts`) starts from the same `RANKED` CTE, so the board, a run's result and a profile agree:

- `best`: per player, `ROW_NUMBER()` over their finished runs for the quiz, ordered by score desc, duration asc, finished_at asc. Keeps n = 1.
- `ranked`: joins `users` (must have a username), `RANK()` by score desc then duration asc, so ties share a rank, plus `COUNT(*) OVER ()` as `players`.

| Query               | Returns                                                                                   |
| ------------------- | ----------------------------------------------------------------------------------------- |
| `BOARD_SQL`         | Rows with rank ≤ 50 **or** the current player's row, so their own rank comes in the same query |
| `FRIENDS_BOARD_SQL` | You and your accepted friends ([friends.md](friends.md)) with a run, re-ranked among yourselves; `global_rank` keeps your overall rank for the bar |
| `RANK_SQL`          | One player's global rank and the player count (run results, profiles)                     |

`/api/me` gets personal bests from the player's own runs only (`blitz_user`), with no ranking, to keep page loads cheap.

## Leaderboard page

Quiz strip (region icons and colours), Global / Friends, a top-3 podium, the rest as a list (avatar or initial, username, score, found/total, time), and a bar pinned to the bottom with your own global rank (in the friends view too, from `me.globalRank`), or a sign-in prompt. Below the top 50 your own row is appended after a "···" gap, with the scope's rank. Every player, your own bar included, links to their profile (`/u/<username>`, [profiles.md](profiles.md)). Friends signed out shows a sign-in prompt; the friends footer links to `/friends/`. `?quiz=` and `?scope=friends` deep-link; an old `?period=` is ignored.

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
- **Anti-cheat is "within reason":** it stops scripts and impossible runs, not a determined human.

## Never change

- Quiz ids, limits and scoring constants (see [blitz.md](blitz.md)): stored scores stop being comparable.
- Applied migrations: add a new numbered file instead.
