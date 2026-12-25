# globechan

A free geography game on a 3D globe: a game hub, a Learn feature with a passport of flags, a daily puzzle, and a blitz mode with accounts and a leaderboard. Astro + TypeScript + three.js static site, served by a Cloudflare Worker that also runs a small API (`/api/*`) on D1.

Live repo: github.com/d1rshan/globechan · Author: d1rshan

**The specs are in [docs/](docs/README.md).** Read the doc for the feature you're touching, and update it in the same change.

## Features

- **Learn:** at `/learn/`. Learn every country's name and place, by region, in endless rounds until "Stop for today"; spaced repetition per country and skill, hints, a Passport of flags (unlocked, stamped, gold) shown on profiles. Guests' progress is kept in the browser and merged into the account on sign-in. → [docs/learn.md](docs/learn.md)
- **Daily:** at `/daily/`, five rounds a day, the same for everyone: three "name the orange country", two "find it on the globe". Scored, with streaks and a spoiler-free share. Guests' games are saved in the browser; signed-in players' finished days on the server. → [docs/daily.md](docs/daily.md)
- **Blitz:** name every country of the world or a region against the clock. Names go in by themselves as you type. Guests can play and claim the run later. → [docs/blitz.md](docs/blitz.md)
- **Explore (prototype):** a little 3D world per country to walk and ride around, at `/explore/`. A country is a data folder; the engine and models are shared. → [docs/explore.md](docs/explore.md)
  - **Asked to add a country to explore** ("add usa in explore")? Follow [docs/explore-countries.md](docs/explore-countries.md) from start to PR, subagents included, without stopping to ask.
- **Leaderboard:** each player's best blitz run per quiz, of all time, globally or among friends. Runs are started, checked and scored on the server. → [docs/leaderboard.md](docs/leaderboard.md)
- **Profiles:** a public page per player, `/u/<username>`: learn stats and passport, daily stats with a score chart, blitz bests with a run chart. → [docs/profiles.md](docs/profiles.md)
- **Friends:** mutual friends with requests, found by username; a friends leaderboard. → [docs/friends.md](docs/friends.md)
- **Accounts:** Google sign-in through Better Auth, with a compulsory, permanent username. → [docs/auth.md](docs/auth.md)
- **Admin:** `/admin/`, a list of every account for owners and admins (roles set by hand in D1); owners can ban and impersonate. Stores each player's country at last sign-in. → [docs/admin.md](docs/admin.md)
- **Answer checking:** exact match against curated names, no fuzzy matching. → [docs/countries.md](docs/countries.md)
- **Globe:** hand-written three.js, one land mesh built in a worker and cached. → [docs/globe.md](docs/globe.md)
- **Changelog:** `/changelog`, built from the GitHub release notes at deploy time. → [docs/deploy.md](docs/deploy.md#changelog)
- **Design:** soft pastel, mobile first, icons not emoji, synthesized sounds. → [docs/design.md](docs/design.md)
- How it fits together: [docs/architecture.md](docs/architecture.md). Dev setup and deploys: [docs/deploy.md](docs/deploy.md).

## Commands

Node 22.12+ and [Bun 1.5.0](https://bun.sh/docs/installation). (On the author's machine Node is only on the fish shell's PATH: `fish -c 'bun run test'`.)

```sh
bun run dev        # http://localhost:4321 (proxies /api to :8787)
bun run dev:api    # the Worker + local D1 on :8787 (run db:migrate:local once first; needs .dev.vars)
bun run preview    # build, then serve everything through the Worker on :4321 (not at the same time as dev)
bun run test           # vitest (tests/*.test.ts)
bun run check      # astro check + tsc for the Worker
bun run build      # static site in dist/
bun run db:migrate:local / db:migrate   # apply migrations/ to the local / production D1
bun run deploy     # build, migrate production D1, wrangler deploy (by hand; normally a release deploys)
bun run release patch|minor|major   # cut a GitHub release; publishing it deploys to production
bun run build:og / build:icons / build:data / build:flags   # regenerate generated files (see docs/architecture.md)
```

Run `test`, `check` and `build` before calling work done.

## Never change (it would break live data)

Don't change these silently, even inside a refactor. They aren't sacred, though: when a rename (the game, a mode, a feature) leaves one of them with a stale name, or a better design needs one changed, **flag it to the author with a migration plan** (e.g. read the old localStorage key, write the new one, delete the old; accept both cookie names for a while; a new D1 migration), and let them decide. With no users yet, a plain rename can be fine.

- `EPOCH`, `ROUNDS`, the tier lists or the shuffle seed in `daily.ts`: every puzzle changes. ([daily.md](docs/daily.md))
- Regenerating `countries.json` / `countries.topo.json`: can change tiers and puzzles. Adding aliases is safe. ([countries.md](docs/countries.md))
- Blitz quiz ids, time limits, regions and scoring constants: leaderboard scores stop being comparable. ([blitz.md](docs/blitz.md))
- localStorage keys `globechan:learn`, `globechan:v1`, `globechan:settings`, `globechan:muted`, `globechan:blitz`, `globechan:explore`: players lose progress, streaks and settings. ([architecture.md](docs/architecture.md))
- Applied D1 migrations: add a new numbered file instead.
- The session cookie name `globechan_session`, `BETTER_AUTH_SECRET`, and the snake_case field names in `authOptions`. ([auth.md](docs/auth.md))

## Refactoring

The structure isn't fixed. When a feature is added or removed, or the code would be cleaner, more reusable or less repetitive, refactor: move, rename, split, merge or delete files and modules as needed. Don't bolt new code onto a shape that no longer fits.

- Respect "Never change": a refactor that would touch one of those is flagged with a migration plan, not done quietly.
- Keep behaviour the same unless the change is meant to alter it; `test`, `check` and `build` must pass.
- Update the docs in the same change: the code map in [docs/architecture.md](docs/architecture.md) and any doc that names a moved file or function.

## Conventions

- **Commits:** short lowercase informal/casual one-line subjects (e.g. `globe settings`, `mobile maxx`), straight to `master`.
- **Pull requests:** keep titles short, lowercase and friendly. Say what changed in plain words so the title makes sense on its own, like `see your best blitz runs on your profile`. The PR title becomes the squash commit subject on `master` and the entry in GitHub's release notes and the site's changelog. Keep the body to a short bullet summary.
- **Merging pull requests:** use **Squash and merge**. When asked to merge a PR, delete its remote source branch after the merge succeeds.
- **UI proof:** use judgment to include the smallest amount of evidence a reviewer needs for a player-visible change. One representative screenshot usually suffices. For a trivial copy change, a brief verification note can be enough. Add a before view, another viewport or another state only when it shows a meaningful difference. Use a short recording only when motion or timing matters and a still cannot explain it. Skip redundant captures. Still test affected layouts and interactions. Capture from a local build with local or mocked data, never production. Push the files to the shared `ui-proof` branch (orphan, no code, never merged) in a folder named after the PR's branch, and link them from the body: images as `https://raw.githubusercontent.com/d1rshan/globechan/ui-proof/<branch>/<file>`, videos as a link to the file on GitHub. Don't delete `ui-proof` or a folder an open or merged PR links to. The [PR template](.github/pull_request_template.md) includes examples.
- **PR labels:** give every PR exactly one of `feat`, `impr`, `fix`, `chore` before merging; release notes group by it ([docs/deploy.md](docs/deploy.md)). Dependabot and `skip-changelog` PRs are left out.
- **Dependabot** PRs (`chore: bump …`) are squash-merged like any PR.
- **Comments:** explain _why_, briefly.
- **Docs:** concise specs, one fact in one place (see [docs/README.md](docs/README.md)).
