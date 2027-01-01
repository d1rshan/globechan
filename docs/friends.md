# Friends

Mutual friends, made with requests. Friends get their own leaderboard view; nothing about friends is ever shown on a profile except the viewer's own friend button.

**Files:** `worker/friends.ts` (states, queries, actions), `worker/index.ts` (routes), `migrations/0004_friends.sql`, `src/scripts/friend-ui.ts` (the friend button), `src/scripts/friends.ts`, `src/pages/friends.astro`, `tests/friends.test.ts`

## API

Signed-in players with a username only (401 otherwise). Writes follow the usual CSRF rules ([auth.md](auth.md)). Writes and search each have their own `RUN_LIMITER` allowance (30/min per account).

| Route                        | Body           | Returns                              | Notes                                         |
| ---------------------------- | -------------- | ------------------------------------ | --------------------------------------------- |
| `GET /api/friends`           | –              | `{ friends, incoming, outgoing }`    | Each a list of `{ username, avatar }`, by name |
| `GET /api/friends/search?q=` | –              | `{ users: [{ username, avatar, state }] }` | Username prefix, 2+ chars, up to 20, not you |
| `POST /api/friends/:action`  | `{ username }` | `{ state }`                          | `request`, `cancel`, `accept`, `decline`, `remove` |

`state` (`FriendState`) is how the pair looks to you: `none`, `outgoing`, `incoming` or `friends`. `/api/me` has `requests`, the number of incoming requests.

## `friends` table (migrations/0004)

`from_user` asked `to_user`; `status` is `pending`, `accepted` or `declined`; `created_at`, `responded_at` (ms). Both ids cascade on user delete.

- One row per pair, whichever way it points: primary key `(from_user, to_user)` plus the unique expression index `friends_pair` on `(min, max)`. `friends_to (to_user, status)` covers lookups from the other side.
- Cancelling and removing delete the row. Declining keeps it, with `responded_at`.
- A request is `INSERT OR IGNORE`, replacing only the declined row it was planned from. If the other player asked at the same moment, the index keeps their row and the request accepts it.

## Rules (`planRequest`, `friendAction`)

| Add friend when…                      | Does                                         | Answers    |
| ------------------------------------- | -------------------------------------------- | ---------- |
| No row                                | New pending request                          | `outgoing` |
| They asked you (pending)              | Accepts it                                   | `friends`  |
| You asked, they declined < 7 days ago | Nothing                                      | `outgoing` |
| You asked, declined ≥ 7 days ago, or you declined them | Fresh request from you      | `outgoing` |

- **Declines are silent:** a declined row looks like `none` to both players, so the request just disappears for the sender. Re-asking within `REASK_MS` (7 days) answers as if it went through but changes nothing.
- **Caps:** `FRIEND_CAP` = 200 friends (checked for both players on accept), `MAX_OUTGOING` = 100 requests waiting at once.
- **Search** uses `LIKE 'prefix%' ESCAPE '\'` on the username's NOCASE unique index; `_` is escaped (`searchPattern`).

## UI

- **Account menu** (signed in): Your profile, Friends, Sign out. A small dot on the account button and a count on Friends while requests are waiting.
- **`/friends/`** (no header tabs, `tabs={false}`): search box (results with Add / Requested / Accept / Friends), Requests (Accept / Decline), Friends (each links to their profile; Remove behind a "⋯" menu), Sent (Cancel). Signed out: a sign-in prompt.
- **Friend button** (`friendButtons`): Add friend → Requested (tap to cancel); Accept + Decline; Friends (menu with Remove). Used on profiles and the friends page.

## Decisions

- **Requests, not follows:** both players agree, so the friends board is people you know.
- **No invite links:** search by username is enough for now.
- **Friends are private:** no friend list or count on profiles.
- **Silent declines and removals:** nobody is told they were turned down.
