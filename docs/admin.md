# Admin dashboard

`/admin/`: a plain list of every account for owners and admins. Owners can also ban, unban and impersonate players. Built on Better Auth's admin plugin, which checks every permission on the server.

**Files:** `worker/auth.ts` (roles, `protectStaff`, `rememberCountry`, `authRequest`), `worker/admin.ts` (`listUsers`), `worker/index.ts` (`/api/admin/users`, `AUTH_ROUTES`), `src/pages/admin.astro`, `src/scripts/admin.ts`, `src/scripts/account.ts` (Admin menu row, "Viewing as" bar), `migrations/0006_admin.sql`, `tests/admin.test.ts`

## Roles

| Role    | Dashboard | Ban / unban | Impersonate |
| ------- | --------- | ----------- | ----------- |
| `owner` | yes       | yes         | yes         |
| `admin` | yes (view only) | –     | –           |
| `user`  | –         | –           | –           |

- `ROLES` in auth.ts, with `createAccessControl` on the plugin's statements. Owner: `user: list, ban, impersonate`; admin: `user: list`. Nobody has set-role, update, delete, set-password, session actions or impersonate-admins.
- `adminRoles` is `owner` and `admin` (`STAFF_ROLES`). The plugin won't impersonate them; `protectStaff` (a Better Auth `hooks.before`) won't let anyone ban them (403 `CANNOT_BAN_STAFF`). It only checks the target for callers who may ban, so others can't probe who's staff. No one can ban themselves either.
- `users.role` NULL counts as `user`. A comma-separated role string counts its highest role (`staffRole`).
- **Roles are set by hand in D1 only**; no route can change one. To make someone owner (or `admin`, or back to `user`):

```sh
bun run wrangler d1 execute DB --remote --command "UPDATE users SET role = 'owner' WHERE username = 'their_name'"
```

(`--local` for the dev database.) It takes effect on their next request.

## API

| Route | Who | Notes |
| ----- | --- | ----- |
| `GET /api/admin/users?q=&offset=` | owner, admin | `AdminUsers`: 50 a page, newest first, `next` offset, `total`, `viewer` role. `q` with an `@` searches emails, otherwise usernames (contains, any case; a SQL LIKE, so `_` and `%` are wildcards). An unsearched empty list is a 500 (the plugin turns database errors into empty lists). 401 signed out, 403 anyone else. Wraps the plugin's `list-users` (which checks the role again) and trims each user to `AdminUser` |
| `POST /api/auth/admin/ban-user` | owner | `{ userId, banReason? }`. Better Auth. Sets `banned`, deletes all their sessions |
| `POST /api/auth/admin/unban-user` | owner | `{ userId }` |
| `POST /api/auth/admin/impersonate-user` | owner | `{ userId }`. Swaps the session cookie for a 1-hour session as them (`IMPERSONATION_SECONDS`); the owner's own session waits in the signed `globechan.admin_session` cookie |
| `POST /api/auth/admin/stop-impersonating` | the impersonating session | Deletes it and restores the owner's session |

Every other `/api/auth/admin/*` route is a 404 (`AUTH_ROUTES`). The four admin actions use `AUTH_LIMITER` under their own `admin` key (10/min per IP); stop-impersonating, like sign-out, is never limited. The list isn't limited (staff only, one query, like `/api/me`).

`/api/me` adds `role` (`owner`, `admin` or null: the player's own, never anyone else's) and `impersonating`.

## Bans

- The plugin's session-create hook refuses new sessions for banned users, so social sign-in fails: back on the page with `?error=BANNED_USER`, and account.ts says "This account is banned."
- Banning deletes their sessions, so they're signed out at once (no cookie cache: every request checks the `sessions` table). A banned user can't be impersonated (no session can be made).
- The dashboard never sets an expiry (`ban_expires` stays NULL); a ban lasts until unbanned. Default reason: "No reason".

## Impersonation

- **Look, don't touch:** while impersonating, every POST to our own routes (username, runs, daily, friends) is a 403. Players still picking a username get no View as button: that pick is permanent and theirs.
- One hour, not refreshed: the plugin marks it "don't remember", so `getSession` doesn't extend it to 60 days.
- Every page shows a "Viewing as <name> · Stop" bar under the header while `me.impersonating`, and the account menu swaps Sign out for "Stop viewing as". Stop returns to `/admin/`. If the hour ran out (401), Stop signs out instead (sign in again); if another tab already stopped (400), it just goes to `/admin/`.
- The impersonated player's `country` isn't touched (`rememberCountry` skips sessions with `impersonated_by`).

## Country

`users.country`: an ISO 3166-1 alpha-2 code for where the player last signed in, from Cloudflare's `request.cf.country`.

- `authRequest` copies it into the `x-globechan-country` header on every request handed to Better Auth, dropping any copy the browser sent. `XX` (unknown) is ignored; Cloudflare's `T1` (Tor) is kept and shown as "Tor".
- `rememberCountry`, a `session.create.after` database hook, writes it to the user. Existing players have none until they next sign in.
- Shown as the country name (`Intl.DisplayNames`), the code if unknown, "Unknown" if none.
- **Privacy:** this stores country-level location for every signed-in player (IP addresses were already kept on `sessions`). A privacy note on the site should say so. Only owners and admins see it.

## Page

- Not linked from public nav; owners and admins get an "Admin" row in the account menu. Not in the sitemap, `noindex`.
- Card page pieces from global.css: `.box`, `.search`, `.people` rows, `.empty`, `.btn.small`. Rows: avatar, username (profile link) with role/banned chips, provider name and email, sign-up date, country, ban reason. Owner buttons (Ban/Unban, View as) only on plain players' rows; admins see none.
- "Show more" pages by offset and skips rows already shown (offsets shift when someone signs up meanwhile).
- Ban and View as confirm in a dialog styled like sign-in's; ban takes an optional reason.
- Anyone else (guests, players, an owner while impersonating) sees "Not allowed"; the data stays behind the server checks either way.

## Decisions

- **The plugin's own endpoints enforce permissions**, not checks of ours, so the rules live in one access-control table. `protectStaff` only adds what the plugin lacks.
- **No set-role anywhere:** a stolen owner session can't mint more owners.
- **Lean list:** basic account data only, no sessions or game activity.
