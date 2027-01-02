# globechan docs

The spec for every part of globechan. Each doc says what the feature does, how it is built, and which decisions are locked in. If the code and a doc disagree, one of them is a bug.

| Doc                                  | Covers                                                                  |
| ------------------------------------ | ----------------------------------------------------------------------- |
| [architecture.md](architecture.md)   | How the pieces fit: pages, Worker, code map, build scripts             |
| [learn.md](learn.md)                 | Learn: rounds, hints, confidence maths, picker, passport, sync |
| [daily.md](daily.md)                 | The daily game: rounds, puzzle selection, scoring, streaks, sync      |
| [quiz.md](quiz.md)                 | Name It and Find It: quizzes, auto-enter, scoring, guest runs and claiming |
| [neighbours.md](neighbours.md)     | Casual land-border guesses, hints and map conventions |
| [explore.md](explore.md)             | Explore: country worlds, adding a country, engine, kit     |
| [explore-countries.md](explore-countries.md) | The playbook for "add usa in explore": research, photos, models, checking, the PR |
| [leaderboard.md](leaderboard.md)     | Runs on the server, anti-cheat, the `blitz` and `blitz_best` tables, rankings (global, friends), paging, cleanup |
| [profiles.md](profiles.md)           | Public profiles `/u/<name>`: learn, daily and timed quiz stats, charts, spoilers |
| [friends.md](friends.md)             | Friend requests, the `friends` table, friends page and button          |
| [auth.md](auth.md)                   | Social sign-in, usernames, sessions, auth tables and account settings  |
| [admin.md](admin.md)                 | Admin dashboard: roles, bans, impersonation, stored country            |
| [countries.md](countries.md)         | Country data, tiers, regions, exact-match answer checking              |
| [border-hop.md](border-hop.md) | Border Hop: land borders and routes |
| [globe.md](globe.md)                 | The three.js globe: loading, picking, states, effects, camera, tools   |
| [design.md](design.md)               | Look and feel: colours, fonts, copy, mobile layout, icons, sound       |
| [deploy.md](deploy.md)               | Local dev, Cloudflare and sign-in setup, CI, releases and changelog    |

## Writing these docs

- **Concise.** Tables and bullets, not prose. Aim for under ~150 lines a doc.
- **Current behaviour only.** No history, no plans.
- **Name files and functions**, so readers can jump to the code. Don't paste code.
- **Each fact lives in one place.** Link to the doc that owns it.
- **Update the doc in the same change** that changes the behaviour, refactors included.
- **"Never change"** means "would break live data": changing one needs a migration plan the author agrees to (see AGENTS.md).

Template (every section optional):

```md
# Feature
One or two lines: what it is.

**Files:** …

## How it works
Rules, numbers, flows.

## Decisions
- X, because Y.

## Never change
- X: what it would break.
```
