# Name It, Find It, and Flag It

Name, find, or recognize the flags of as many countries as you can, in the world or one region, against the clock. Anyone can play; signed-in players' runs go on the [leaderboard](leaderboard.md).

**Files:** `src/lib/quiz.ts` (quizzes, scoring, validation, auto-enter; shared with the Worker), `src/scripts/quiz-game.ts` (controller), `src/components/QuizGame.astro` (status bar, menu, countdown, CSS), `src/lib/icons.ts` (`regionIcon`)

## Quizzes

Name It (`/name-it/`) keeps the ids below. Find It (`/find-it/`) shares the same regions, countries and limits, with separate scores under `find-` ids. For example, `/find-it/?quiz=europe` plays the `find-europe` board at `/leaderboard/?quiz=find-europe`.

| id              | Name          | Countries | Limit |
| --------------- | ------------- | --------- | ----- |
| `world`         | World         | 195       | 15:00 |
| `europe`        | Europe        | 45        | 6:00  |
| `asia`          | Asia          | 47        | 6:00  |
| `africa`        | Africa        | 54        | 7:00  |
| `north-america` | North America | 23        | 3:00  |
| `south-america` | South America | 12        | 1:30  |
| `oceania`       | Oceania       | 14        | 2:00  |

- Countries are the daily pool (see [countries.md](countries.md)), split by `regionOf`. Each quiz has a fixed camera `view`; World uses a whole-globe overview.
- The menu shows each quiz as its region silhouette (`regionIcon`), with the best score: the account's best when signed in, else (once `/api/me` says guest) the local best. The quiz comes from `?quiz=`, else the last one played, else World.

## A run

1. **Start:** `POST /api/runs` is sent at once (4 s timeout), while the countdown plays. In Name It the input is focused inside the tap, so phones open the keyboard.
2. **Countdown:** three race lights, each with a beep on one note (`sfx.count`), then a higher, longer "Go!" (`sfx.go`). The clock starts on Go.
3. **Play:** type names or tap the requested countries (below). The status bar shows the clock (red with ticks in the last 10 s), score, found/total and combo. World also shows per-region counts.
4. **End:** time runs out, every country is answered, or "End" is tapped twice (the first tap arms it for 2.5 s). Leaving the page mid-run asks for confirmation.
5. **Results:** title by share found, score split (countries, deductions, pace, clear), Find It accuracy and mistakes, found, time, per minute, best combo. Missed countries turn red and are listed; tapping one flies to it. Then the run is submitted (below).

## Find It

- At the start of a run, `FindQueue` shuffles the region’s countries. One name appears at a time. Tap it on the globe to score and advance immediately. The globe stays where the player moved it. Tiny countries use the same enlarged tap areas as Daily and Learn.
- Wrong taps show a floating deduction and update the remaining base points. Retry immediately, or use Skip or Enter to send the target to the back of the queue. Skip is disabled for the last remaining target.
- A wrong country resets the combo. Water, previously found countries and skips are free. Accuracy is hits divided by hits plus all wrong country taps, including on unfinished targets. The minimum answer gap for taps is 200 ms regardless of spelling.

## Flag It

`/flag-it/` has separate `flag-` boards for the same seven complete pools and fixed limits above. The menu and opening globe show the region from a neutral overview. During the countdown the traveller waves, then steps aside on one. The first flag is preloaded and lifted into view on Go, when typing and the timer start. A correct answer turns its country green and sends the flag to that point on the globe. Small 3D flagposts stay for the run. Each staff points along the surface normal and its cloth faces outward along the local tangent. The globe occludes posts in depth. Older posts shrink near newer neighbours according to their distance on the globe, without disappearing during a drag or zoom. The flag moves on to the next country while the previous animation finishes. With reduced motion, the traveller and fabric hold still and the posts appear directly. Only Flag It loads the traveller and cloth modules (`src/scripts/flag-stage.ts` and `flag-model.ts`).

Type an accepted name or alias. An exact name that starts a longer country's name waits briefly if correct and needs Enter if wrong. Enter also settles a correct name immediately. Unknown text costs nothing, and an accepted wrong guess resets the combo and reduces that flag's base by 20, down to zero. Skip moves the flag to the back with its mistakes intact. The game applies the same answer, pace, and clear bonuses as the other timed quizzes. It can be played offline with a locally shuffled deck and a guest best. Ranked play starts its countdown once the server issues the deck.

The prompt and flagposts preserve each flag's proportions and transparency, including Switzerland's square and Nepal's double pennant. `scripts/build-flag-prompts.mjs` bakes the [country-flags reference SVGs](https://github.com/hampusborgos/country-flags/tree/c09927e63705529bbf59ca6684cd9b23225dddad) into lossless local WebP assets. See [design.md](design.md#social-image) for the mascot and share art builder.

## Name It auto-enter (`matchTyped`)

There is no Enter key: a name is accepted the moment it matches, using the same exact-match check as the daily game.

- **Prefix wait:** if the text is a full name that also starts another **unnamed** quiz country's name ("niger"/"nigeria", "uk"/"ukraine", "guinea", "dominica"), `wait` is true. The game shows "Niger?" and waits `WAIT_MS` = 650 ms for more typing. Enter settles it at once. Once Nigeria is named, "niger" goes in instantly.
- **Swallowing:** after a name goes in, a longer form of it being typed is swallowed for `SWALLOW_MS` = 1.5 s (`continuesName`: "usa"… "united states of america"). If the swallowed letters turn out to start another country (`startsAnyName`), they're given back.
- **Other results:** already named → badge "got it already", the country pops. Real country outside the quiz → "Not in Europe" and a shake. Neither costs anything.
- Each accepted answer is stamped `t` = ms since Go, pushed at least `minGapMs` after the previous one (so a paste can't produce a run the server rejects).

## Scoring (`scoreRun`; browser and Worker)

| Part        | Rule                                                                          |
| ----------- | ----------------------------------------------------------------------------- |
| Base        | 100 per country                                                               |
| Find It and Flag It penalty | Deduct 20 per wrong country from the target’s base when found, up to 100. Skipping keeps that target’s mistakes. |
| Pace        | `round(50 × e^(−gap/8 s))` per answer; gap = time since the previous answer (or since Go) |
| Clear       | Only for completing the quiz: `round(n × 50 × (0.5 + 0.5 × timeLeft))`, `timeLeft` as a 0–1 fraction at the last answer |

The score only goes up during a run, so stopping early never costs points.

**Combo** (display and sound only, not scored): +1 for each answer within 5 s of the previous.

## Globe and sound

- Countries outside the quiz are `muted`. Each answer: `correct` state, `pop()`, a `burst()` ripple (bigger for small countries), a floating `+points` (`floatText`, "hot" at combo ≥ 2), and (in Name It) a gentle ease-out glide toward it if it's off-centre.
- `sfx.ding(combo)` climbs a scale as the combo grows.

## Submitting and guests

- **Finish:** if anything was found, the browser waits up to 4 s for the run id, then `POST /api/runs/:id/finish`. The server re-scores it (see [leaderboard.md](leaderboard.md)). No run id (offline at start) means it can't be saved.
- **Signed in:** saved straight away and kept forever (each run shows on the player's [profile](profiles.md)); the card shows the rank and "New best!" (confetti for a new best in the top 3).
- **Guest:** the card offers "Save score" (claim). Signing in leaves for the provider, so on `globechan-before-auth` the run is stashed in sessionStorage `globechan:claim` as `{ id, quiz, at }`. When the same game page loads again, `resumeClaim` takes it (if under 1 h old), waits for `account.ready`, and calls `POST /api/runs/:id/claim`. A new player picks a username first; the claim follows on the `globechan-account` event.
- Signing in from the header during or after a run also claims it.

## Local bests (`globechan:blitz`)

`{ bests: { [quizId]: { score, found } }, last: regionId }`. `bests` are for guests only: they see them on the menu and get "New personal best!". Signed-in players never read or write them, so a shared browser can't show someone else's best. `last` is kept for everyone and shared across timed modes.

## Decisions

- **No Enter key:** auto-enter is faster; the prefix wait handles names inside names.
- **The score never goes down:** stopping early costs nothing, and short runs score fairly.
- **Guests play the same game:** the run is started on the server anyway, so it can be claimed after signing in.
- **End takes two taps:** a stray tap can't end a good run.

## Never change

- Quiz ids, time limits, regions (`regionOf`) and the scoring constants (`MISS_COST`, `POINTS_PER_COUNTRY`, `PACE_MAX`, `PACE_TAU_S`, `CLEAR_PER_COUNTRY`): leaderboard scores stop being comparable.
- The storage key `globechan:blitz` (renamed from `speedrun` before launch).
