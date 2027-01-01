# Dev and deploy

A Cloudflare **Worker** with static assets (not Pages): it serves `dist/` and the API together, on D1.

**Files:** `wrangler.jsonc`, `.github/workflows/ci.yml`, `.github/dependabot.yml`, `public/_headers`, `.dev.vars.example`, `astro.config.mjs`

## Local dev

Use Node 22.12+ and [Bun](https://bun.sh/docs/installation) at the version in `package.json`.

1. Run `bun install`.
2. Copy `.dev.vars.example` to `.dev.vars` and fill in the values. See [social sign-in setup](#social-provider-setup) for callback URLs.
3. Run `bun run db:migrate:local` to set up local D1 and again when new migrations are added.
4. Run `bun run dev:api` (Worker on port 8787) and `bun run dev` (Astro on port 4321) in separate terminals. Open `http://localhost:4321`, where Astro proxies `/api` to the Worker.

Or `bun run preview`: builds, then serves everything through the Worker on :4321. Same origin as dev, so social sign-in works in both. Don't run both at once.

## Config (`wrangler.jsonc`)

| Binding / var      | What                                                                 |
| ------------------ | -------------------------------------------------------------------- |
| `ASSETS`           | `dist/`, with `run_worker_first: ["/api/*", "/u/*"]`                  |
| `DB`               | D1 database `globechan`. Scripts use the binding name                 |
| `AUTH_LIMITER`     | 10 requests / 60 s per IP                                             |
| `RUN_LIMITER`      | 30 requests / 60 s per IP                                             |
| `BETTER_AUTH_URL`  | `https://globechan.lol` (overridden in `.dev.vars`)                   |
| `RESEND_API_KEY`   | Optional sending-only Worker secret for signup verification and password resets |
| `AUTH_EMAIL_FROM`  | Optional sender mailbox on the verified Resend domain, e.g. `play@mail.example.com` |
| Cron               | `17 4 * * *` daily cleanup (see [leaderboard.md](leaderboard.md))     |

Generate `BETTER_AUTH_SECRET` with `openssl rand -base64 32`. Keep it and the provider credentials listed in `.dev.vars.example` in `.dev.vars` locally and set them with `bun run wrangler secret put` in production. Worker secrets survive deploys.

## Social provider setup

Use a Google OAuth web client, a Discord OAuth2 app and a GitHub OAuth App. Register these callbacks and use separate GitHub OAuth Apps for local and production.

| Provider | Production | Development |
| --- | --- | --- |
| Google | `https://globechan.lol/api/auth/callback/google` | `http://localhost:4321/api/auth/callback/google` |
| Discord | `https://globechan.lol/api/auth/callback/discord` | `http://localhost:4321/api/auth/callback/discord` |
| GitHub | `https://globechan.lol/api/auth/callback/github` | `http://localhost:4321/api/auth/callback/github` |

After changing sign-in setup, try signing in with two providers that share a verified email. Check that a new account starts with its picture unchecked and that the picture can be changed in `/settings`.

## Account email setup

1. Verify a sending domain in Resend, preferably a dedicated subdomain. Add the requested SPF and DKIM records. [Resend DNS setup for Cloudflare](https://resend.com/docs/guides/dns/cloudflare)
2. Create a sending-only Resend API key restricted to that domain. Store it with `bun run wrangler secret put RESEND_API_KEY`. Set `AUTH_EMAIL_FROM` in `wrangler.jsonc` for production so Wrangler retains the sender on deploy. Override it in `.dev.vars` for local testing. The app supplies the `globechan` display name. [Resend API key permissions](https://resend.com/docs/dashboard/api-keys/permissions)
3. Apply migration 0012 through the normal release workflow before enabling signup. With either value absent, the dialog keeps social sign-in and existing password sign-in available, and disables signup and new email requests. Only use a disposable environment and test addresses for delivery checks.
4. Keep click and open tracking off on this domain. Links should open the site directly with their original fragments. The Worker sends HTML and plain-text versions. Provider errors log a status or a transport failure, without addresses, link tokens or provider response bodies. [Resend tracking configuration](https://resend.com/blog/introducing-custom-tracking-domain), [Resend Send Email API](https://resend.com/docs/api-reference/emails/send-email)

## One-time setup

1. `bun run wrangler d1 create <name>`; put its name and `database_id` in the `DB` entry.
2. `bun run db:migrate` to create the tables.
3. A Cloudflare API token from the "Edit Cloudflare Workers" template plus **D1 → Edit**. Add it and the account id as GitHub secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
4. Set the Worker secrets and register the callbacks above.
5. Point the custom domain at the Worker and set `BETTER_AUTH_URL` to it.

## CI and deploys (`ci.yml`, `deploy.yml`)

- **Every PR and push to `master`** (`ci.yml`): `check`, `test`, `build`, then apply the migrations to a throwaway local D1 (production migrations run unattended, so they're tried first). Nothing deploys.
- **Publishing a GitHub release** (`deploy.yml`): checks out the tag, re-runs `check` and `test`, builds with `SITE_URL=https://globechan.lol`, migrates the production D1, runs `wrangler deploy`. Deploys never cancel each other halfway.
- **Cut a release:** run `bun run release` with `patch`, `minor` or `major` from a clean `master` in sync with origin and with `gh` logged in. The script bumps the latest `vX.Y.Z` tag and creates a GitHub release with generated notes. `--dry` only prints the version. The tag is the release version.
- **Release notes:** `.github/release.yml` groups PRs by label. Unlabelled PRs appear under "Other changes". Dependabot, `dependencies` and `skip-changelog` PRs are excluded.
- **Old notes** can be edited by hand on GitHub in the same `### Features` / `### Improvements` / `### Fixes` / `### Nerd stuff` shape; the next build shows the edit.
- **Rollback / redeploy:** run `deploy` from the Actions tab with an old tag. Migrations are not undone, so keep them backward-compatible.
- Cloudflare's own Workers Builds is not used: it can't wait for CI.
- **Manual:** `bun run deploy` (build, migrate production, deploy).
- **Dependabot:** one grouped PR a week for Bun and one for GitHub Actions, titled `chore: bump …`.

## Changelog

`/changelog` (`src/pages/changelog.astro`, `src/lib/changelog.ts`) lists the published releases, newest first, with their notes.

- **Fetched at build time** from the GitHub API, not in the browser: no loading state, no per-visitor rate limit. A release triggers the deploy that builds it, so each deploy lists itself.
- **Parsing** (`parseNotes`): each `###` heading is a section (icon per label title). Bullets `* <title> by @user in <PR url>` show the title, a `#<n>` link and a link to the contributor's GitHub profile or app page. Bullets before any heading go under "Changes". GitHub's separate "New Contributors" summary is skipped. All change sections are shown, including Nerd stuff.
- **Token:** `ci.yml` and `deploy.yml` pass `GITHUB_TOKEN` to `bun run build`. With a token a failed fetch fails the build (no empty changelog in production); without one (local builds) it warns and the page links to GitHub releases.

## Search and launch checks

`bun run build` runs `scripts/check-seo.mjs` on the generated HTML, robots file and sitemap. Keep private pages and the 404 out of the sitemap and mark them noindex. Static assets also receive browser security headers through `public/_headers`, including a same-origin framing policy.

After deploying, verify the production property in Google Search Console and submit `/sitemap-index.xml`. Inspect the home page, Daily, Name It, Find It and the country guide for indexing and canonical selection. Track impressions, clicks and mobile Core Web Vitals after Google recrawls.

## Caching

- `public/_headers`: content-hashed `/_astro/*` and flag sprites are immutable for a year. Stable `/data/*` URLs, individual flags and Flag It prompts have a one-day TTL and can be served stale for a week while they revalidate.
- API responses are `no-store`.
- `SITE_URL` sets canonical URLs, OG tags, robots.txt and the sitemap; it falls back to `https://globechan.lol`.
