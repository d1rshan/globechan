# Dev and deploy

A Cloudflare **Worker** with static assets (not Pages): it serves `dist/` and the API together, on D1.

**Files:** `wrangler.jsonc`, `.github/workflows/ci.yml`, `.github/dependabot.yml`, `public/_headers`, `.dev.vars.example`, `astro.config.mjs`

## Local dev

Node 22+ (`.nvmrc`).

1. `cp .dev.vars.example .dev.vars` and fill in `BETTER_AUTH_SECRET` (`openssl rand -base64 32`), the client IDs and secrets listed in `.dev.vars.example`. `BETTER_AUTH_URL=http://localhost:4321`.
2. `npm run db:migrate:local` once.
3. `npm run dev:api` (Worker + local D1 on :8787) and `npm run dev` (Astro on :4321, proxies `/api` to :8787).

`npm run dev` serves `/u/<name>` with the profile page through a small Vite middleware (`astro.config.mjs`), as the Worker does.

Or `npm run preview`: builds, then serves everything through the Worker on :4321. Same origin as dev, so social sign-in works in both. Don't run both at once.

Before calling work done: `npm test`, `npm run check`, `npm run build`.

## Config (`wrangler.jsonc`)

| Binding / var      | What                                                                 |
| ------------------ | -------------------------------------------------------------------- |
| `ASSETS`           | `dist/`, with `run_worker_first: ["/api/*", "/u/*"]`                  |
| `DB`               | D1 database `globechan`. Scripts use the binding name                 |
| `AUTH_LIMITER`     | 10 requests / 60 s per IP                                             |
| `RUN_LIMITER`      | 30 requests / 60 s per IP                                             |
| `BETTER_AUTH_URL`  | `https://globechan.lol` (overridden in `.dev.vars`)                   |
| Cron               | `17 4 * * *` daily cleanup (see [leaderboard.md](leaderboard.md))     |

**Secrets** (never in the repo): `BETTER_AUTH_SECRET` (32+ chars), the client IDs and secrets listed in `.dev.vars.example`. `wrangler secret put` in production, `.dev.vars` locally.

## Social provider setup

Set `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` alongside the existing Google credentials before deploying. Use Discord OAuth2 and a GitHub OAuth App. Configure each callback under its corresponding app.

| Provider | Production | Development |
| --- | --- | --- |
| Discord | `https://globechan.lol/api/auth/callback/discord` | `http://localhost:4321/api/auth/callback/discord` |
| GitHub | `https://globechan.lol/api/auth/callback/github` | `http://localhost:4321/api/auth/callback/github` |

Use separate GitHub OAuth Apps for local and production callbacks. Apply migration 0007 before switching the Worker. Smoke-test a new account with its picture unchecked, another provider with the same verified email, and changing the picture on /settings.

## One-time setup

1. `npx wrangler d1 create <name>`; put its name and `database_id` in the `DB` entry.
2. `npm run db:migrate` to create the tables.
3. A Cloudflare API token from the "Edit Cloudflare Workers" template plus **D1 → Edit**. Add it and the account id as GitHub secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
4. Worker secrets via `npx wrangler secret put …`, from the Google Cloud OAuth client "globechan web" (Web application). Authorized redirect URIs: `https://globechan.lol/api/auth/callback/google` and `http://localhost:4321/api/auth/callback/google`. Worker secrets live on Cloudflare and survive deploys.
5. Point the custom domain at the Worker and set `BETTER_AUTH_URL` to it.

## CI and deploys (`ci.yml`, `deploy.yml`)

- **Every PR and push to `master`** (`ci.yml`): `check`, `test`, `build`, then apply the migrations to a throwaway local D1 (production migrations run unattended, so they're tried first). Nothing deploys.
- **Publishing a GitHub release** (`deploy.yml`): checks out the tag, re-runs `check` and `test`, builds with `SITE_URL=https://globechan.lol`, migrates the production D1, runs `wrangler deploy`. Deploys never cancel each other halfway.
- **Cut a release:** `npm run release -- patch|minor|major` (`scripts/release.mjs`). Needs a clean `master` in sync with origin and `gh` logged in. Bumps the latest `vX.Y.Z` tag (the first was `v0.1.0`; with no tags yet, `patch` gives `v0.0.1`), creates the release with generated notes. `--dry` only prints the version. The tag is the version; `package.json` isn't bumped.
- **Release notes** are grouped by PR label: `feat`, `fix`, `impr`, `chore`; unlabelled go to "Other changes". Label the PR before merging (also in CLAUDE.md, so agents do it). Config in `.github/release.yml`; Dependabot and `skip-changelog` PRs are left out.
- **Old notes** can be edited by hand on GitHub in the same `### Features` / `### Improvements` / `### Fixes` / `### Nerd stuff` shape; the next build shows the edit.
- **Rollback / redeploy:** run `deploy` from the Actions tab with an old tag. Migrations are not undone, so keep them backward-compatible.
- Cloudflare's own Workers Builds is not used: it can't wait for CI.
- **Manual:** `npm run deploy` (build, migrate production, deploy).
- **Dependabot:** one grouped PR a week for npm and one for GitHub Actions, titled `chore: bump …`.

## Changelog

`/changelog` (`src/pages/changelog.astro`, `src/lib/changelog.ts`) lists the published releases, newest first, with their notes.

- **Fetched at build time** from the GitHub API, not in the browser: no loading state, no per-visitor rate limit. A release triggers the deploy that builds it, so each deploy lists itself.
- **Parsing** (`parseNotes`): each `###` heading is a section (icon per label title); bullets `* <title> by @user in <PR url>` show as the title and a `#<n>` link. Bullets before any heading go under "Changes"; "New Contributors" is skipped. All sections are shown, Nerd stuff included.
- **Token:** `ci.yml` and `deploy.yml` pass `GITHUB_TOKEN` to `npm run build`. With a token a failed fetch fails the build (no empty changelog in production); without one (local builds) it warns and the page says "No releases yet".
- **One fetch per build:** `buildReleases` caches it for every page that needs it (this page and the what's-new dialog).

### What's new

A dialog on every page (`src/components/WhatsNew.astro`, in `Base`; logic in `src/scripts/whats-new.ts`) that tells players about the newest release with features, once.

- **Content, at build time:** `whatsNew` picks the newest release with a Features section (`feat` PRs) and its PR titles, up to 4 ("and N more" after). Fix-only releases never show a dialog; until a new feature release, the last one stays. No releases with features: no dialog.
- **Shown once, in the browser, no requests:** on page load, if `globechan:seen-release` isn't the built tag, it opens. Closing it ("Got it", ×, Esc, the backdrop) or "See the changelog" (to `/changelog/#<tag>`) saves the tag. Everyone sees it, first visit included.
- **Not shown:** on `/changelog` (visiting marks it seen), when another dialog is already open (it waits for the next page), or when localStorage is blocked (it could never be dismissed).

## Caching

- `public/_headers`: `/_astro/*` immutable for a year; `/data/*` one day, stale-while-revalidate a week.
- API responses are `no-store`.
- `SITE_URL` sets canonical URLs, OG tags, robots.txt and the sitemap; it falls back to `https://globechan.lol`.

## Never change

- Applied D1 migrations: add a new numbered file instead.
- `BETTER_AUTH_SECRET`: rotating it logs everyone out.
