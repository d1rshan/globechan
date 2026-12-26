# globechan

A free geography game built with Astro, TypeScript and three.js. A Cloudflare Worker serves the site and API, backed by D1. See [architecture](docs/architecture.md) for the code map.

Read the relevant [feature spec](docs/README.md) before changing a feature, and update it in the same change. When asked to add an Explore country, follow the [country playbook](docs/explore-countries.md) from start to PR, including its subagents.

## Commands

Run `bun run test`, `bun run check` and `bun run build` before calling work done. See the [dev and deploy guide](docs/deploy.md) for setup and releases, and the [build scripts](docs/architecture.md#build-scripts) for regenerating assets.

## Never change (it would break live data)

Don't change these silently, even inside a refactor. They aren't sacred, though: when a rename (the game, a mode, a feature) leaves one of them with a stale name, or a better design needs one changed, **flag it to the author with a migration plan** (e.g. read the old localStorage key, write the new one, delete the old; accept both cookie names for a while; a new D1 migration), and let them decide. With no users yet, a plain rename can be fine.

- `EPOCH`, `ROUNDS`, the tier lists or the shuffle seed in `daily.ts`: every puzzle changes. ([daily.md](docs/daily.md))
- Regenerating `countries.json` / `countries.topo.json`: can change tiers and puzzles. Adding aliases is safe. ([countries.md](docs/countries.md))
- Timed quiz ids, time limits, regions and scoring constants: leaderboard scores stop being comparable. ([quiz.md](docs/quiz.md))
- localStorage keys `globechan:learn`, `globechan:v1`, `globechan:settings`, `globechan:muted`, `globechan:blitz`, `globechan:explore`: players lose progress, streaks and settings. ([architecture.md](docs/architecture.md))
- Applied D1 migrations: add a new numbered file instead.
- The session cookie name `globechan_session`, `BETTER_AUTH_SECRET`, and the snake_case field names in `authOptions`. ([auth.md](docs/auth.md))

## Refactoring

Refactor as needed and preserve behaviour unless the task changes it. Update the [code map](docs/architecture.md#code-map) and any docs that reference moved files or functions.

## Conventions

- **Commits:** for direct commits to `master`, use a short, lowercase subject on one line, like `globe settings`.
- **Pull requests:** keep titles short, lowercase and friendly. Say what changed in plain words so the title makes sense on its own, like `see your best quiz runs on your profile`. The PR title becomes the squash commit subject on `master` and the entry in GitHub's release notes and the site's changelog. Keep the body to a short bullet summary.
- **Merging pull requests:** use **Squash and merge**. When asked to merge a PR, delete its remote source branch after the merge succeeds.
- **UI proof:** test affected layouts and interactions. One representative screenshot usually covers a player-visible change. A brief verification note can cover a small copy edit. Add views or a short recording when they show a meaningful difference. Capture from a local build with local or mocked data. For agents and maintainers preparing proof, push captures to the dedicated, orphan `ui-proof` branch in a folder named after the PR's branch. Contributors can upload screenshots directly in their pull request. Give each screenshot a short, descriptive heading and embed the image directly below it with Markdown image syntax (`![descriptive alt text](image URL)`) so reviewers can see it inline. Never use a plain link instead of an image preview for screenshot proof. Videos may be linked with a descriptive title. Keep `ui-proof` out of merges and retain folders linked by open or merged PRs.
- **PR labels:** give every PR exactly one of `feat`, `impr`, `fix`, `chore` before merging. [Release notes group by label.](docs/deploy.md#ci-and-deploys-ciyml-deployyml)
- **Comments:** explain _why_, briefly.
- **New routes:** give shareable routes their own Open Graph image, title and description. See [social images](docs/design.md#social-image).
