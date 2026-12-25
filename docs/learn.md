# Learn

At `/learn/`: learn every country's name and place, at your own pace, and collect them in a **Passport**. Daily and timed games don't count towards it.

**Files:** `src/pages/learn.astro` → `src/components/LearnGame.astro` + `src/scripts/learn-game.ts` (the game), `src/lib/learn.ts` (maths, picker, passport, merge, input checks; shared with the Worker), `src/lib/learn-storage.ts` (`globechan:learn`), `src/data/hints.json`, `src/scripts/passport.ts` (grid, chips, detail dialog), `src/scripts/learn-moments.ts` (big moments), `src/lib/flags.ts`, `worker/learn.ts`, `migrations/0008_learn.sql`, `migrations/0009_learn_merges.sql`.

## Sessions and rounds

- The menu uses a region picker (World or one of the six [quiz regions](quiz.md)) and three practice choices: **Mix** for both skills, **Name** to type countries, and **Find** to tap the globe. Both preferences are remembered (`prefs`). The passport shortcut below **Start learning** opens progress.
- Rounds go on until **Stop for today**, which shows a summary: time, rounds, % right, new countries, unlocks, stamps, gold, level ups and drops.
- **Name:** the country is orange; type its name, exact match through `resolveAnswer` ([countries.md](countries.md)). One try: any other country is a miss. A name the game doesn't know is shaken off and costs nothing.
- **Find:** tap the country on the globe, then **Lock it in** (full width, where a Name round's input is). Tapping another country is a miss.
- Both kinds use a secondary action row under the main control: **I don't know** on the left and **Stop for today** on the right. Stop appears in the same place when meeting a country and after an answer.
- **I don't know** is a miss. **Next** is always pressed by hand (keeps the phone keyboard steady).
- **Meeting a country:** its first round shows a card first: _New country_ badge, flag, name, subregion, hint, the globe flying to it. **Quiz me** starts the round. In Mix, a new country's first skill is random.
- **Hint** (a labelled bulb pill in the round's top row, next to the pair's level so far) shows the hint on any round. An answer after opening it is recorded as a miss (ok = 0) but gets no wrong-answer feedback.
- Countries outside a region session's pool are muted on the globe.
- A session survives a reload: it resumes if the player comes back within 30 minutes (`RESUME_MS`). A guest's session carries on into the account they sign in to.

## Records

One record per (country, skill) in `LearnRecord`: `seenAt`, `lastAt`, `attempts`, `correct`, `streak` (right in a row), `recent` (last 8 answers as bits, newest lowest), `days` (distinct days with a right answer; a miss halves it), `lastDay`, `avgMs` (moving average, 0.3 weight, answers capped at 30 s), `unlockedAt`. One row per local day in `LearnDay`: `rounds`, `correct`, `newCountries`, `activeMs`.

Every answer is a `LearnAnswer` (`id`, `skill`, `ok`, `at`, `day`, `ms`, `activeMs`); `applyAnswers` applies them in time order and skips one no newer than its record's `lastAt`, so applying twice is harmless.

## Confidence and levels

- **Confidence** `C = memory × (0.8·form + 0.2·speed)`, 0 to 1.
- **Form:** the last 8 answers, newest weighted most (0.8^i).
- **Speed:** 1 at 3 s average or faster, 0 at 15 s.
- **Memory:** `2^(−daysSinceLast / S)`, with stability `S = 2^(min(days, 7) − 1)` days, or 0.5 when the last answer was a miss.
- **Levels** (`level`): _Learning_; _Shaky_ at C ≥ 0.4; _Known_ at C ≥ 0.7 and days ≥ 2; _Mastered_ at C ≥ 0.85 and days ≥ 4. The day gates stop one evening of cramming reaching the top.

## Picking the next round (`pickNext`)

- Started pairs score `(1 − C)` + random 0–0.15, plus 0.3 while **unsettled** (fewer than 2 right in a row, or Learning); a met country's untried skill counts as C = 0. Highest score wins.
- Skips a pair asked in the last 3 rounds, and never the same country twice in a row (unless nothing else is left).
- A **new country** comes in (easiest tier first, then largest: `introOrder`) when fewer than 5 pairs are unsettled and 4 of the last 5 answers were right; or when nothing started is below Known; or when nothing else can be asked.

## Passport

| Stamp | When |
| --- | --- |
| none / met | greyed flag (never asked / asked) |
| unlocked | either skill reached Shaky once (`unlockedAt`): permanent |
| stamped | both skills Known now |
| gold | both skills Mastered now |

Sorted strongest first (stamp, then summed confidence). Region chips show a progress ring of unlocked countries; a region with every country unlocked turns gold. Tapping a card opens its detail: flag, region, unlock date, hint, each skill's level bar and record.

**In a session:**

- The result's confidence bar fills from where it was to where it is now; a level up adds a _Level up_ chip and the `levelUp` chime. Three or more right in a row add an _N in a row_ chip, and the right-answer chime (`correct(streak)`) starts a step higher with each one, up to six.
- **Big moments** (unlocked, stamped, gold; just the biggest if one answer brings several) show in the middle of the globe's space, not as a toast: the flag card pops in with `swell`, then at the hit (~0.33 s) an unlocked flag colours in from grey, or a stamp thumps down, with pastel (gold: golden) confetti and `unlock` / `stamp` / `gold`. After 1.7–2.3 s, a tap, or the next round, the card flies into the passport button, which bumps (`collect`). One at a time; the next round drops any waiting (the summary lists them all).
- Drops only show in the summary. The summary's numbers count up and its flags pop in one by one.
- Reduced motion: the moment only fades in and out, no confetti, no flight.

**Passport sheet** (the learn page): unlocked of 195 with a meter, stamped and gold counts, a sign-in note for guests, region chips, the grid.

**Timer:** counts active time only: it pauses when the page is hidden and after 60 s without input. Tapping it hides it (remembered). Active time is sent with each answer, so time after a session's last answer isn't kept on the server.

## Performance

The passport has 195 flags, and once made the whole site lag. Measured at 390 px with 4× CPU throttling (headless Chromium; the learn page's globe on software GL): showing all 195 on a profile took 1.9 s of main thread with a 700 ms frame, and each region chip on the learn page's sheet ~5 s. The causes, and the rules that follow:

- **Small flags come from a sprite sheet** (`flagCell`), never one SVG `<img>` each: Chromium builds a whole SVG document on the main thread per SVG image (~1.3 s for the grid). Greyed flags have their own grey sheet, so no CSS `filter` per card. Big single flags (a new country's card, the detail, a moment) stay SVG.
- **The grid is built once** per opening, every country in it; region chips and Show all only toggle `hidden`. Cards are `content-visibility: auto`.
- **On phones the globe stops drawing while the passport sheet is open** (`GameGlobe.setPaused`; on desktop it shows beside the sheet, so it keeps turning), and passport dialogs have no `backdrop-filter`: a blurred backdrop over a spinning globe is redrawn every frame.
- The page's colour washes are a fixed layer (`body::before`), not `background-attachment: fixed`, which repaints the whole screen on every scrolled frame.
- Level bars fill with a transform, not `width`.

After: showing all 311 ms with one long frame (133 ms); scrolling the grid and switching chips with no frame over 50 ms (avg 16.7–17.6 ms).

## Storage and sync

- `globechan:learn` (`LearnSave`): the guest's state, the signed-in account's cached state with `pending` answers not yet on the server, the current session and prefs. Saved after every answer.
- Signed in: pending answers go to `POST /api/learn` on Stop, when the page is hidden (keepalive, batches of 300 to stay under the 64 KB keepalive limit) and on the next visit. On load the server state is fetched and pending answers re-applied on top.
- **Signing in with guest progress** moves it out of `guest` into `LearnSave.guestMerge` (a snapshot plus a new `mergeId`) and sends that to `POST /api/learn/merge` (`mergeState`: counts summed, the two `recent` histories joined newer-last, a newer all-right record's streak extended by the older's, the newer speed, more `days`, earliest unlock; day rows summed). The snapshot stays until the server answers and a retry sends it unchanged; the server records the id in `learn_merges` in the same transaction and skips one it has seen, so a lost response can't add it twice. Guest play in the meantime stays in `guest` and is merged next under its own id (`nextGuestMerge`). A merge the server rejects (422) is dropped. Before any merge, the account's own `pending` answers are sent: a merge can move a record past them, and they'd then be skipped as old. If they can't be sent, the merge waits too.
- **Nothing is saved as the guest's before the first load** has picked whose progress is in play (`storeProgress`): hiding the page during the account lookup would otherwise save the empty placeholder over the guest's progress.
- **Saving the account's cache** takes only records and days from the progress in play (`withProgress`): `pending` belongs to the cache, since a sync replaces that array.
- Pending answers of a different player are dropped when someone else signs in.

## API

| Route | Does |
| --- | --- |
| `GET /api/learn` | The player's records and days |
| `POST /api/learn` `{answers}` | Applies up to 500 answers (`checkAnswers`: pool ids, real days within 2 days of `at`, `at` within the last 60 days, ms clamped). Rate-limited (`learn`). |
| `POST /api/learn/merge` `{records, days, mergeId}` | Merges a guest state (`checkGuestState`) and returns the result |

All 401 when signed out, 403 while impersonating ([admin.md](admin.md)). The server writes absolute values, guarded so an older record never overwrites a newer one. Two devices syncing at the same instant can lose an update: accepted.

**D1:** `learn` (PK user, country, skill) and `learn_days` (PK user, date), both deleted with the user and by "Delete game data" ([auth.md](auth.md)).

## Profile

The Learn section of [profiles.md](profiles.md); levels are worked out on the server at request time (`profileLearn`), since confidence fades.

## Hints

`src/data/hints.json`: one short line per pool country (≤ 95 characters) about its shape, place or neighbours. A hint never names its own country (tested), since it can show on a Name round.

## Decisions

- Typing only on Name rounds, exact match: the same rules as the daily game.
- Flags from [flag-icons](https://github.com/lipis/flag-icons) (MIT), copied to `public/flags/` by `bun run build:flags`, which also draws the two sprite sheets (file names hashed, so a rebuild never serves a stale sheet). Shown in our card style. Locked flags are grey, not hidden.
- Daily and timed quizzes stay separate: their rounds aren't spaced repetition.

## Never change

- `globechan:learn` and its shape (add fields with defaults): guests lose progress.
- The `learn` / `learn_days` tables: add a migration.
- The record maths can be tuned (levels are computed when read), but `days`, `streak` and `recent` mean what they say above.
