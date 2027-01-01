# Accounts and sign-in

Email and password, Google, Discord and GitHub sign-in through Better Auth on D1. All players choose a permanent username. Accounts keep leaderboard runs, daily games and Learn progress, and give players a profile and friends.

**Files:** `worker/auth.ts` (Better Auth, sessions, admin), `worker/credentials.ts` (password routes), `worker/auth-mail.ts` (Resend and templates), `worker/index.ts` (auth route allowlist, player API), `src/scripts/account.ts` (header, menu, social username picker), `src/scripts/password-dialog.ts` (password forms and email links), `src/scripts/settings.ts`, `tests/auth.test.ts`, `tests/social.test.ts`, `tests/password-auth.test.ts`

Roles, bans, impersonation and the stored country are in [admin.md](admin.md).

## Flow

### Password accounts

1. Enter a username, email and password (15–128 characters) and choose a built-in avatar. Classic is selected by default. The username is reserved privately. Better Auth stores a password hash and sends a verification link through Resend. There is no session yet.
2. Follow the link within an hour and enter the signup password. Better Auth consumes the one-time code, verifies the email, publishes the reserved username and starts a session. Requiring the signup password protects players who receive a link for an account somebody else tried to create.
3. Sign in with email or the case-insensitive username and password. A correct password on an unverified account opens the resend option. Resending replaces the previous link.
4. Forgot password sends a 30-minute, single-use link to verified password accounts. A reset revokes existing sessions. Social-only accounts continue to use their existing providers.
5. Without Resend configuration, signup and requesting account emails are unavailable. Existing passwords and already-issued links continue to work. See [Resend setup](deploy.md#account-email-setup).

### Social accounts

1. Choose Google, Discord or GitHub. The client fires `globechan-before-auth` before leaving for the provider and returns to the same page.
2. Better Auth validates verified email on registration, linking and returning sign-in. New provider identities link by matching verified email only. A different email starts a separate profile. Existing identities stay bound to their original player ID. No manual linking or unlinking endpoints are exposed.
3. A new player has a null username and public image. Until they pick a permanent username, `currentUser` returns null. Username setup offers built-in avatars with Classic selected by default, plus available pictures from the linked providers. The picture is saved with the username.
4. [/settings](#settings) lets players choose a built-in avatar or publish an available provider picture. Signing in refreshes the private candidate only. An external URL can still serve different image bytes.
5. On OAuth failure the client removes the error parameters and reopens sign-in.

Signed in, the button opens a small menu: the player, "Your profile" (`/u/<username>`), "Friends" (with a count of waiting requests, and a small dot on the button; see [friends.md](friends.md)), "Settings" (not while impersonating), "Admin" for owners and admins ([admin.md](admin.md)) and "Sign out" (`POST /api/auth/sign-out`). account.ts fires `globechan-account` whenever the player changes. Other scripts read `account.me` (a player with a username) and `account.ready`.

## API

| Route                          | Notes                                                                              |
| ------------------------------ | ---------------------------------------------------------------------------------- |
| `GET /api/me`                  | `null` signed out; `{ username, avatar, bests, requests, role, impersonating }` (username null until picked; `requests` = waiting friend requests; `role` = your own `owner`/`admin` or null). Passes on session-refresh cookies |
| `GET /api/avatar-options` | Private linked provider IDs, their available pictures, the selected provider and whether a password is linked |
| `POST /api/avatar` | Publish `{ avatarId }` or `{ avatarProvider }` from a linked account. `{ avatarProvider: null }` restores the default |
| `POST /api/delete-data` | `{ confirm }` = the player's exact username, else 400. Deletes their game data in one batch (see [Settings](#settings)). 401 signed out, 403 while impersonating. Uses `AUTH_LIMITER` |
| `POST /api/username`           | `{ username, avatarId? }` or `{ username, avatarProvider? }`. 401 not signed in, 400 bad name, 409 taken or already set          |
| `POST /api/auth/sign-in/social`| Better Auth                                                                        |
| `GET /api/auth/callback/google`| Better Auth. Also `/discord` and `/github` under the same callback prefix  |
| `POST /api/auth/sign-out`      | Better Auth                                                                        |
| `GET /api/auth/password/status` | `{ mail }`, whether account email is configured |
| `POST /api/auth/password/sign-up`, `sign-in`, `verify` | Signup accepts an optional `avatarId`. Password sign-in and verification are separate. Verification requires the signup password and a one-time code. Only sign-in and verification can set a session cookie |
| `POST /api/auth/password/resend`, `forgot`, `reset` | Request verification or reset emails, or set a new password with a reset token |
| `POST /api/auth/admin/*`       | ban-user, unban-user, impersonate-user, stop-impersonating: Better Auth's admin plugin, owners only ([admin.md](admin.md)) |

Every other `/api/auth/*` path is a 404 (`AUTH_ROUTES`), so update-user, delete-user, set-role and the rest can't be reached. Deleting game data is our own `/api/delete-data`, not Better Auth's delete-user.

## Settings

`/settings` (account menu → Settings), three cards:

- **Profile:** username (permanent), and picture tiles (seven image-only Globe Faces, then available linked pictures with their logos). Broken provider pictures are disabled. Choosing one shows Save; a selected provider whose picture changed since it was published offers "Use new picture".
- **Sign-in methods:** Linked password, if present, and Google, Discord and GitHub with their logos. Signing in with the same verified email can link another social provider.
- **Delete game data:** permanently deletes the player's learn progress (passport included), daily games, timed runs and bests (so their leaderboard spots and profile stats). The account, username, picture, sign-in methods and friends stay. A dialog lists what goes, says it can't be undone and enables "Delete forever" only once the username is typed; the server checks it again. Afterwards the browser drops `globechan:learn`, `globechan:v1`, `globechan:blitz` and `globechan:claim` (`clearLocalGameData` in storage.ts) so nothing re-syncs; globe settings and mute stay.

## Usernames

- 3–20 characters of `[A-Za-z0-9_]` (`USERNAME_RE`), trimmed.
- Both public names and pending reservations share a case-insensitive unique index. Display casing is preserved. Either signup path gives a 409 for a taken name.
- Set once: the social picker sets `username` only where it is null. Password signup stores `pending_username` and moves it to `username` in the same update that verifies the email. Pending accounts have no public profile and the daily cleanup removes unfinished accounts older than two days.
- Better Auth `additionalFields.username` is server-managed. The Worker controls the only input path for `pending_username`.

## Tables (migrations 0002, 0006, 0007 and 0012)

Better Auth's core schema plus the admin plugin's fields, renamed to snake_case in `authOptions` (the plugin's in its `schema` option). Dates are ISO 8601 text, booleans 0/1.

| Table           | Holds                                                                                   |
| --------------- | --------------------------------------------------------------------------------------- |
| `users`         | Identity, verified email, public profile, pending username and timestamps. Index `users_pending` covers unfinished profiles. Staff fields are in [admin.md](admin.md) |
| `sessions`      | `token` (unique), `user_id`, `expires_at`, `ip_address`, `user_agent`, timestamps; 0006 adds `impersonated_by` |
| `accounts`      | One row per sign-in method. Password hashes use Better Auth’s scrypt. Social access, refresh and ID tokens are dropped |
| `verifications` | Short-lived OAuth state, hashed email verification codes and hashed password reset identifiers |
| `auth_email_limits` | Hashed recipient and purpose, with a retry timestamp for verification resend and password recovery |

All child rows cascade on user delete. `tests/auth.test.ts` checks the migrations against what Better Auth expects: run it after upgrading `better-auth`.

## Sessions and security

- **Cookie:** `globechan_session` (`__Secure-globechan_session` on https), HttpOnly, SameSite=Lax, path `/`, 60 days, refreshed daily (`updateAge`). The value is the token plus an HMAC under `BETTER_AUTH_SECRET`, so the `sessions` table alone can't log anyone in.
- **No cookie, no Better Auth:** guest requests skip it entirely, so a broken secret can't break timed games for guests.
- **Secret:** `createAuth` throws if `BETTER_AUTH_SECRET` is missing or under 32 characters (Better Auth would otherwise use a public default).
- **CSRF:** every POST must be `application/json` (415 otherwise), and `Sec-Fetch-Site: cross-site` is refused (403). Better Auth also checks Origin and callback URLs against `BETTER_AUTH_URL`.
- **Rate limits:** `AUTH_LIMITER`, 10/min per IP (`CF-Connecting-IP`), with separate allowances for social sign-in, social callbacks, owner actions, password sign-in, password verification/reset completion, and actions that can send email (signup, resend, forgot). Username, avatar and game data settings share a 10/min allowance per verified account. Sign-out and stop-impersonating are exempt.
- **Email cooldown:** D1 allows one verification resend and one reset request per address per minute, regardless of account existence. Responses for requesting an email are generic and delivery runs in the Worker background.
- **Email links:** The site origin is fixed by `BETTER_AUTH_URL`. Codes are in the URL fragment, which the client removes before its first API request. Raw Better Auth password and OTP endpoints are closed to the public. OAuth cannot link to a pending account, and account linking still requires verified email on both sides.
- **Tokens dropped:** a database hook nulls the OAuth access, refresh and id tokens before they're stored. We only need who someone is.
- Migration 0007 seeds private `accounts.avatar` and preserves completed profiles’ `users.image` and Google selection in `users.avatar_provider`.
- Migration 0012 adds a nullable reservation and cooldown table. Existing account IDs, sessions, names, leaderboard rows and social links keep their values.

## Public data

The username, the chosen picture (`users.image`), and the public profile built from them: when the account was made, finished daily games and timed runs ([profiles.md](profiles.md)). Friends are never public. Published pictures are allowlisted local WebP paths or HTTPS provider URLs (`publicAvatar` in `worker/avatars.ts`). The same name-based illustration appears wherever a picture is missing or fails to load (`defaultAvatar` in `src/lib/avatars.ts`). Built-in selections use the existing image column and require no migration. Provider name and email are stored but never sent to the browser, except to owners and admins on the admin dashboard, who also see the country of each player's last sign-in ([admin.md](admin.md)).

## Never change

- The cookie name `globechan_session`: renaming it logs everyone out.
- `BETTER_AUTH_SECRET`: rotating it logs everyone out.
- The snake_case field names in `authOptions`: they must match the D1 columns.
- Applied migrations: add a new numbered file instead.
