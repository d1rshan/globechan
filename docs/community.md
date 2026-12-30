# Community

`/community/` is the public ideas board for features, improvements, bugs and new Explore countries.

**Files:** `src/pages/community.astro`, `src/scripts/community.ts`, `src/styles/community.css`, `src/lib/community.ts`, `worker/community.ts`, `worker/index.ts`, `migrations/0011_community.sql`, `tests/community.test.ts`

## Board and composer

- Browse by category and sort by most voted or newest. The pinned question leads its matching results. Results are paged, 20 at a time. Vote totals update on the card. The sort order updates the next time the list is loaded.
- Players with usernames can post publicly and add or remove one upvote per idea. The server returns the current count and the viewer's own vote. Public cards carry no contributor identifiers or account data.
- The composer saves the draft and its submission key in session storage, in the same tab. Sign-in uses the shared account dialog and returns to the same board view. A draft can be reviewed before posting after sign-in.
- Owners can post questions, pin one visible question, set any idea's status, and hide or restore ideas. Hidden ideas go into the owner-only view, with their votes preserved and the pin cleared. Admins retain their existing view-only staff role. Impersonating sessions are read-only.

## API and storage

| Route | Who | Behaviour |
| --- | --- | --- |
| `GET /api/community` | Anyone | Optional `category`, `sort`, zero-based `page`. Owner-only `hidden=1`. |
| `POST /api/community` | Players | Validates plain-text category, title (5–90), details (10–1,000) and a client-generated submission key. An identical retry returns the original idea. |
| `POST /api/community/:id/vote` | Players | `{ voted: boolean }` sets the desired vote on a visible idea, so retries have the same effect. |
| `POST /api/community/:id/moderate` | Owner | Sets one of `status`, `hidden` or `pinned`. Pinning replaces the previous pin atomically. |

- The board uses the shared IP request limiter. Submissions use the stricter auth limiter per IP and per account. Votes and moderation use separate account-based keys. Writes use the Worker's existing JSON and same-origin checks and cap request size.
- `community_ideas` keeps a private author reference and a per-author unique submission key. `community_votes` enforces one row per idea and account. Deleting an account nulls the author reference and removes its votes. Existing bans revoke session access.
