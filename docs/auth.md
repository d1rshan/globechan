# Accounts and sign-in

Google sign-in only, through Better Auth on D1, plus a compulsory, permanent username. No passwords and no emails sent. Accounts exist so blitz runs can go on the leaderboard, daily games follow the player across devices, and players get a profile and friends.

**Files:** `worker/auth.ts` (Better Auth setup, sessions, admin plugin), `worker/index.ts` (`/api/me`, `/api/username`, `AUTH_ROUTES`, CSRF, rate limits), `src/scripts/account.ts` (header button, dialog, picker), `migrations/0002_google_auth.sql`, `0006_admin.sql`, `tests/auth.test.ts`

Roles, bans, impersonation and the stored country are in [admin.md](admin.md).

## Flow

1. The header account button (signed out, or no username yet) opens the sign-in dialog: "Continue with Google".
2. `POST /api/auth/sign-in/social` (`disableRedirect`) returns Google's URL. `globechan-before-auth` fires, then the page leaves for Google (`prompt: select_account`), which comes back to the same page.
3. A first sign-in creates a `users` row with `username` NULL. `/api/me` returns `username: null`, and the dialog reopens on the username picker.
4. `POST /api/username` sets it. Until then `currentUser` is null: no saved runs or daily games, no leaderboard.
5. Back from Google with `?error=`: account.ts strips it and reopens the dialog with "Couldn't sign in with Google. Try again?" (quietly, with no message, for `access_denied`; "This account is banned." for `BANNED_USER`).

Signed in, the button opens a small menu: the player, "Your profile" (`/u/<username>`), "Friends" (with a count of waiting requests, and a small dot on the button; see [friends.md](friends.md)), "Admin" for owners and admins ([admin.md](admin.md)) and "Sign out" (`POST /api/auth/sign-out`). account.ts fires `globechan-account` whenever the player changes. Other scripts read `account.me` (a player with a username) and `account.ready`.

## API

| Route                          | Notes                                                                              |
| ------------------------------ | ---------------------------------------------------------------------------------- |
| `GET /api/me`                  | `null` signed out; `{ username, avatar, bests, requests, role, impersonating }` (username null until picked; `requests` = waiting friend requests; `role` = your own `owner`/`admin` or null). Passes on session-refresh cookies |
| `POST /api/username`           | `{ username }`. 401 not signed in, 400 bad name, 409 taken or already set          |
| `POST /api/auth/sign-in/social`| Better Auth                                                                        |
| `GET /api/auth/callback/google`| Better Auth. Google's redirect URI is `<BETTER_AUTH_URL>/api/auth/callback/google`  |
| `POST /api/auth/sign-out`      | Better Auth                                                                        |
| `POST /api/auth/admin/*`       | ban-user, unban-user, impersonate-user, stop-impersonating: Better Auth's admin plugin, owners only ([admin.md](admin.md)) |

Every other `/api/auth/*` path is a 404 (`AUTH_ROUTES`), so update-user, delete-user, set-role and the rest can't be reached.

## Usernames

- 3–20 characters of `[A-Za-z0-9_]` (`USERNAME_RE`), trimmed.
- Unique ignoring case: the `UNIQUE COLLATE NOCASE` column is the real guard. A pre-check gives a friendlier 409, and a UNIQUE error is caught too.
- Set once: `UPDATE … WHERE id = ? AND username IS NULL`. No rows changed (a second tab won) is a 409. There is no way to change it.
- It's Better Auth `additionalFields.username` with `input: false`, so sign-in can't set it.

## Tables (migrations/0002)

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
- **No cookie, no Better Auth:** guest requests skip it entirely, so a broken secret can't break blitz for guests.
- **Secret:** `createAuth` throws if `BETTER_AUTH_SECRET` is missing or under 32 characters (Better Auth would otherwise use a public default).
- **CSRF:** every POST must be `application/json` (415 otherwise), and `Sec-Fetch-Site: cross-site` is refused (403). Better Auth also checks Origin and callback URLs against `BETTER_AUTH_URL`.
- **Rate limits:** `AUTH_LIMITER`, 10/min per IP (`CF-Connecting-IP`), on sign-in, the callback and username picks (the owner actions count under their own key). Better Auth's own in-memory limiter is off (it's per isolate).
- **Tokens dropped:** a database hook nulls the OAuth access, refresh and id tokens before they're stored. We only need who someone is.
- `overrideUserInfoOnSignIn`: the avatar follows the player's Google picture.

## Public data

The username, the Google picture (`users.image`, shown as the avatar, with the initial as fallback), and the public profile built from them: when the account was made, finished daily games and blitz runs ([profiles.md](profiles.md)). Friends are never public. Avatars are sent only if they're plain `https://` URLs (`safeAvatar`). Google name and email are stored but never sent to the browser, except to owners and admins on the admin dashboard, who also see the country of each player's last sign-in ([admin.md](admin.md)).

## Account UI copy

Keep the dialog minimal: "Continue with Google", then the picker. No explanations.

## Decisions

- **Google only, through Better Auth:** no passwords to store or reset. The `accounts` table leaves room for Apple, Discord or passkeys later.
- **Username compulsory and permanent:** leaderboard names stay stable and can't be used to impersonate.
- **Only a handful of Better Auth routes are open** (sign-in, callback, sign-out, the owner actions), so profiles and roles can't be edited through it.

## Never change

- The cookie name `globechan_session`: renaming it logs everyone out.
- `BETTER_AUTH_SECRET`: rotating it logs everyone out.
- The snake_case field names in `authOptions`: they must match the D1 columns.
- Applied migrations: add a new numbered file instead.
