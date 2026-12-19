# Daily game

Five rounds a day, the same for everyone. No account and no server: the puzzle is computed in the browser and the result is saved in localStorage.

**Files:** `src/lib/daily.ts` (which countries), `src/lib/scoring.ts` (points), `src/lib/storage.ts` (saves, stats), `src/lib/share.ts` (share text), `src/scripts/daily-game.ts` (controller), `src/components/DailyGame.astro`

## Rounds

| Round | Mode                                                 | Tier   |
| ----- | ---------------------------------------------------- | ------ |
| 1     | **Name it**: a country glows orange, type its name   | easy   |
| 2     | Name it                                              | medium |
| 3     | Name it                                              | hard   |
| 4     | **Find it**: we name a country, tap it on the globe  | medium |
| 5     | Find it                                              | hard   |

- **Name it:** the target is `target` state (orange, bobbing), with pulsing rings if it's small. The camera flies to it, framed by area (`cameraAltitudeFor`). 3 tries; Enter submits.
  - Answers are checked with `checkAnswer` (exact match, see [countries.md](countries.md)). An unknown name, a never-an-answer place, or a country already guessed just shakes the input and costs nothing.
  - A wrong country costs a try and turns red on the globe. "Reveal" gives up the round.
  - The input is focused inside the tap that starts the round, so the phone keyboard opens at once.
- **Find it:** the camera pulls back to a whole-globe overview. Tap to place a pin (the country turns `selected`), then "Lock it in". The card never names the tapped country, so players can't hunt by tapping around. Tapping the sea says "That's open sea".
  - Distance is from the tap to the target's nearest border (`distanceToFeatureKm`, great-circle), 0 if inside. The result shows the target, the pick in red, and an arc between them.
- **Clock:** starts after the camera finishes flying (`FLY_MS` = 1100 ms).
- **Progress** is saved after each round (`inProgress`), so a reload resumes the day where it left off.

## Scoring (`scoring.ts`)

Up to 1,500 a round, 7,500 a day.

| Part        | Rule                                                                           |
| ----------- | ------------------------------------------------------------------------------ |
| Name base   | 1,000 / 600 / 300 for try 1 / 2 / 3, 0 if missed                               |
| Find base   | 1,000 inside, else `round(1000 × e^(−km/1500))`                                |
| Speed bonus | `round(500 × max(0, 1 − s/30) × base/1000)`: falls to 0 over 30 s, scaled by accuracy |

Share squares (`roundEmoji`): name 🟩 first try, 🟨 later try, 🟥 missed. Find 🟩 base ≥ 900, 🟨 ≥ 400, 🟥 below.

## Puzzle selection (`daily.ts`)

- **Pool:** the 195 countries (193 UN members + Vatican City + Palestine), in 3 tiers: easy 50, medium 70, hard 75 (tiers come from the data, see [countries.md](countries.md)).
- **Date:** the player's **local** calendar date (`localDateKey`). Puzzle #1 is `EPOCH` = 2026-12-15; puzzle number = days since + 1.
- **Picking:** each tier is sorted by id, then walked through a seeded shuffle (`mulberry32` seeded by an FNV hash of `globechan:tier{tier}:pass{pass}`), a new shuffle each full pass. Day `d` uses slots `d × perDay + k` of its tier, where `perDay` is how many rounds use that tier (easy 1, medium 2, hard 2). Nothing repeats within a tier until the whole tier has been used.

## Results

- Title by share of max (≥85% "Geography genius!", ≥65%, ≥40%, else "Every explorer starts somewhere!"), the score counting up, a per-round breakdown, and the globe coloured by each round's square.
- **Stats** (`computeStats`): played, current streak, best streak, best score. A streak is consecutive calendar days with a finished puzzle, ending today **or yesterday**, so it isn't shown as broken before today's game.
- **Share** (`shareText`): copied to the clipboard, spoiler-free:
  ```
  globechan #5 🌍 5,230/7,500
  🟩🟨🟥🟩🟨
  📍 bullseye · 📍 1,234 km
  🔥 3-day streak        (only if > 1)
  https://globechan.lol/
  ```
- **Countdown** to local midnight. When the date rolls over, it becomes a "New puzzle ready" link.
- Opening the page after finishing shows the results again.

## Storage (`globechan:v1`)

`{ version: 1, days: { [YYYY-MM-DD]: DayRecord }, inProgress?: { date, rounds } }`. A `DayRecord` is `{ date, number, total, rounds: RoundResult[], finishedAt }`. Unreadable data starts fresh; blocked storage still lets the game run, it just doesn't remember.

## Decisions

- **Local date, not UTC:** everyone gets a new puzzle at their own midnight.
- **Exact names only, unknown names are free:** see [countries.md](countries.md).
- **No country name on a find tap:** it would turn the round into tap-and-read.
- **Speed bonus scaled by accuracy:** a fast wrong answer earns no bonus.

## Never change

- `EPOCH`, `ROUNDS`, the tier lists, or the shuffle seed `globechan:tier…`: every past and future puzzle would change. A test pins puzzle #1.
- The storage key `globechan:v1` and the `DayRecord` shape: players would lose their streaks.
