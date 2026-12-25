# Accounts and sign-in

Google, Discord and GitHub sign-in, through Better Auth on D1, plus a compulsory, permanent username. No passwords and no emails sent. Accounts exist so timed runs can go on the leaderboard, daily games follow the player across devices, and players get a profile and friends.

**Files:** `worker/auth.ts` (Better Auth setup, sessions, admin plugin), `worker/index.ts` (`/api/me`, `/api/username`, `/api/delete-data`, `AUTH_ROUTES`, CSRF, rate limits), `worker/game-data.ts`, `src/scripts/account.ts` (header button, dialog, picker), `src/scripts/settings.ts`, `src/lib/provider-logos.ts`, `tests/delete-data.test.ts`, `migrations/0002_google_auth.sql`, `0006_admin.sql`, `tests/auth.test.ts`

Roles, bans, impersonation and the stored country are in [admin.md](admin.md).

## Flow

1. Choose Google, Discord or GitHub. The client fires `globechan-before-auth` before leaving for the provider and returns to the same page.
2. Better Auth validates verified email on registration, linking and returning sign-in. New provider identities link by matching verified email only. A different email starts a separate profile. Existing identities stay bound to their original player ID. No manual linking or unlinking endpoints are exposed.
3. A new player has a null username and public image. Until they pick a permanent username, `currentUser` returns null. The optional picture checkbox starts unchecked.
4. [/settings](#settings) lets players publish an available provider picture or return to their initial. Signing in refreshes the private candidate only. An external URL can still serve different image bytes.
5. On OAuth failure the client removes the error parameters and reopens sign-in.

Signed in, the button opens a small menu: the player, "Your profile" (`/u/<username>`), "Friends" (with a count of waiting requests, and a small dot on the button; see [friends.md](friends.md)), "Settings" (not while impersonating), "Admin" for owners and admins ([admin.md](admin.md)) and "Sign out" (`POST /api/auth/sign-out`). account.ts fires `globechan-account` whenever the player changes. Other scripts read `account.me` (a player with a username) and `account.ready`.

## API

| Route                          | Notes                                                                              |
| ------------------------------ | ---------------------------------------------------------------------------------- |
| `GET /api/me`                  | `null` signed out; `{ username, avatar, bests, requests, role, impersonating }` (username null until picked; `requests` = waiting friend requests; `role` = your own `owner`/`admin` or null). Passes on session-refresh cookies |
| `GET /api/avatar-options` | Private linked provider IDs, their available pictures and the selected provider |
| `POST /api/avatar` | Publish a linked picture by `avatarProvider` or reset with null |
| `POST /api/delete-data` | `{ confirm }` = the player's exact username, else 400. Deletes their game data in one batch (see [Settings](#settings)). 401 signed out, 403 while impersonating. Uses `AUTH_LIMITER` |
| `POST /api/username`           | `{ username, avatarProvider? }`. 401 not signed in, 400 bad name, 409 taken or already set          |
| `POST /api/auth/sign-in/social`| Better Auth                                                                        |
| `GET /api/auth/callback/google`| Better Auth. Also `/discord` and `/github` under the same callback prefix  |
| `POST /api/auth/sign-out`      | Better Auth                                                                        |
| `POST /api/auth/admin/*`       | ban-user, unban-user, impersonate-user, stop-impersonating: Better Auth's admin plugin, owners only ([admin.md](admin.md)) |

Every other `/api/auth/*` path is a 404 (`AUTH_ROUTES`), so update-user, delete-user, set-role and the rest can't be reached. Deleting game data is our own `/api/delete-data`, not Better Auth's delete-user.

## Settings

`/settings` (account menu → Settings), three cards:

- **Profile:** username (permanent), and picture tiles (initial, then each linked provider's picture with its logo). Choosing one shows Save; a selected provider whose picture changed since it was published offers "Use new picture".
- **Sign-in methods:** Google, Discord, GitHub with their logos, Linked or Not linked. Read-only: signing in with the same verified email links one.
- **Delete game data:** permanently deletes the player's learn progress (passport included), daily games, timed runs and bests (so their leaderboard spots and profile stats). The account, username, picture, sign-in methods and friends stay. A dialog lists what goes, says it can't be undone and enables "Delete forever" only once the username is typed; the server checks it again. Afterwards the browser drops `globechan:learn`, `globechan:v1`, `globechan:blitz` and `globechan:claim` (`clearLocalGameData` in storage.ts) so nothing re-syncs; globe settings and mute stay.

## Usernames

- 3–20 characters of `[A-Za-z0-9_]` (`USERNAME_RE`), trimmed.
- Unique ignoring case: the `UNIQUE COLLATE NOCASE` column is the real guard. A pre-check gives a friendlier 409, and a UNIQUE error is caught too.
- Set once: `UPDATE … WHERE id = ? AND username IS NULL`. No rows changed (a second tab won) is a 409. There is no way to change it.
- It's Better Auth `additionalFields.username` with `input: false`, so sign-in can't set it.

## Tables (migrations 0002, 0006 and 0007)

Better Auth's core schema plus the admin plugin's fields, renamed to snake_case in `authOptions` (the plugin's in its `schema` option). Dates are ISO 8601 text, booleans 0/1.

| Table           | Holds                                                                                   |
| --------------- | --------------------------------------------------------------------------------------- |
| `users`         | `id`, `name`, `email` (unique), `email_verified`, `image`, `username` (unique NOCASE, nullable), timestamps. Index `users_pending` on users still picking a name. 0006 adds `role`, `banned`, `ban_reason`, `ban_expires`, `country` ([admin.md](admin.md)) |
| `sessions`      | `token` (unique), `user_id`, `expires_at`, `ip_address`, `user_agent`, timestamps; 0006 adds `impersonated_by` |
| `accounts`      | One row per sign-in method: `provider_id`, `account_id` (unique together), `user_id`. Token columns stay empty |
| `verifications` | Short-lived OAuth state                                                                  |

All child rows cascade on user delete. `tests/auth.test.ts` checks the migrations against what Better Auth expects: run it after upgrading `better-auth`.

## Sessions and security

- **Cookie:** `globechan_session` (`__Secure-globechan_session` on https), HttpOnly, SameSite=Lax, path `/`, 60 days, refreshed daily (`updateAge`). The value is the token plus an HMAC under `BETTER_AUTH_SECRET`, so the `sessions` table alone can't log anyone in.
- **No cookie, no Better Auth:** guest requests skip it entirely, so a broken secret can't break timed games for guests.
- **Secret:** `createAuth` throws if `BETTER_AUTH_SECRET` is missing or under 32 characters (Better Auth would otherwise use a public default).
- **CSRF:** every POST must be `application/json` (415 otherwise), and `Sec-Fetch-Site: cross-site` is refused (403). Better Auth also checks Origin and callback URLs against `BETTER_AUTH_URL`.
- **Rate limits:** `AUTH_LIMITER`, 10/min per IP (`CF-Connecting-IP`), on sign-in, the callback and username picks (the owner actions count under their own key). Better Auth's own in-memory limiter is off (it's per isolate).
- **Tokens dropped:** a database hook nulls the OAuth access, refresh and id tokens before they're stored. We only need who someone is.
- Migration 0007 seeds private `accounts.avatar` and preserves completed profiles’ `users.image` and Google selection in `users.avatar_provider`.

## Public data

The username, the chosen picture (`users.image`, shown as the avatar, with the initial as fallback), and the public profile built from them: when the account was made, finished daily games and timed runs ([profiles.md](profiles.md)). Friends are never public. Avatars are sent only if they're plain `https://` URLs (`safeAvatar`). Provider name and email are stored but never sent to the browser, except to owners and admins on the admin dashboard, who also see the country of each player's last sign-in ([admin.md](admin.md)).

## Never change

- The cookie name `globechan_session`: renaming it logs everyone out.
- `BETTER_AUTH_SECRET`: rotating it logs everyone out.
- The snake_case field names in `authOptions`: they must match the D1 columns.
- Applied migrations: add a new numbered file instead.
