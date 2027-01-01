/**
 * Mutual friends, made with requests (the `friends` table, migrations/0004; docs/friends.md).
 *
 * One row per pair, whichever way the request went. Declines are silent: a declined row
 * looks like no relationship to both players, and asking again within REASK_DAYS of the
 * decline answers as if it worked but changes nothing, so the sender can't tell.
 */
import type { FriendAction, FriendState, FriendsList, Person, UserSearch } from '../src/lib/api-types';
import { publicAvatar } from './avatars';
import { HttpError } from './http';

export const FRIEND_CAP = 200;
/** Requests a player can have waiting at once, so nobody can ask the whole player list. */
export const MAX_OUTGOING = 100;
export const REASK_MS = 7 * 86_400_000;
export const SEARCH_LIMIT = 20;

export interface FriendRow {
  from_user: string;
  to_user: string;
  status: 'pending' | 'accepted' | 'declined';
  created_at: number;
  responded_at: number | null;
}

/** How a pair looks to `me`. */
export function stateFor(row: Pick<FriendRow, 'from_user' | 'status'> | null, me: string): FriendState {
  if (!row || row.status === 'declined') return 'none';
  if (row.status === 'accepted') return 'friends';
  return row.from_user === me ? 'outgoing' : 'incoming';
}

/**
 * What "Add friend" does, given the pair's row:
 * - `ask`: (re)write the row as a fresh request from me (no row, my request declined over
 *   REASK_MS ago, or I'd declined theirs and changed my mind);
 * - `accept`: they already asked me, so asking back accepts;
 * - `none`: nothing to change. `state` is what to answer, which for a recent decline is
 *   'outgoing', the same as a request that went through.
 */
export function planRequest(row: FriendRow | null, me: string, now: number): { plan: 'ask' | 'accept' | 'none'; state: FriendState } {
  if (!row) return { plan: 'ask', state: 'outgoing' };
  if (row.status === 'accepted') return { plan: 'none', state: 'friends' };
  const mine = row.from_user === me;
  if (row.status === 'pending') return mine ? { plan: 'none', state: 'outgoing' } : { plan: 'accept', state: 'friends' };
  // Declined.
  if (mine && now - (row.responded_at ?? row.created_at) < REASK_MS) return { plan: 'none', state: 'outgoing' };
  return { plan: 'ask', state: 'outgoing' };
}

// --- queries -------------------------------------------------------------------------

export const PAIR_SQL =
  'SELECT * FROM friends WHERE (from_user = ?1 AND to_user = ?2) OR (from_user = ?2 AND to_user = ?1)';
export const DELETE_DECLINED_SQL = "DELETE FROM friends WHERE from_user = ? AND to_user = ? AND status = 'declined'";
/** OR IGNORE: if the other player asked at the same moment, the pair index keeps theirs. */
export const ASK_SQL = "INSERT OR IGNORE INTO friends (from_user, to_user, status, created_at) VALUES (?, ?, 'pending', ?)";
export const COUNT_FRIENDS_SQL =
  "SELECT COUNT(*) AS n FROM friends WHERE status = 'accepted' AND (from_user = ?1 OR to_user = ?1)";
export const COUNT_OUTGOING_SQL = "SELECT COUNT(*) AS n FROM friends WHERE from_user = ? AND status = 'pending'";
export const COUNT_INCOMING_SQL = "SELECT COUNT(*) AS n FROM friends WHERE to_user = ? AND status = 'pending'";
/** Everyone the player has a live relationship with (declined rows hidden from both sides). */
export const LIST_SQL = `SELECT f.from_user, f.status, u.username, u.image
  FROM friends f JOIN users u ON u.id = CASE WHEN f.from_user = ?1 THEN f.to_user ELSE f.from_user END
  WHERE (f.from_user = ?1 OR f.to_user = ?1) AND f.status != 'declined' AND u.username IS NOT NULL
  ORDER BY u.username`;
/** Username prefix search; the LIKE uses the username's NOCASE unique index. */
export const SEARCH_SQL = `SELECT u.username, u.image, f.from_user, f.status
  FROM users u LEFT JOIN friends f
    ON (f.from_user = ?2 AND f.to_user = u.id) OR (f.to_user = ?2 AND f.from_user = u.id)
  WHERE u.username LIKE ?1 ESCAPE '\\' AND u.id != ?2
  ORDER BY u.username LIMIT ${SEARCH_LIMIT}`;

/** The LIKE pattern for a search, or null if it can't match a username. */
export function searchPattern(q: string): string | null {
  const s = q.trim().replace(/^@/, '');
  if (!/^[A-Za-z0-9_]{2,20}$/.test(s)) return null;
  return `${s.replace(/[\\%_]/g, '\\$&')}%`;
}

interface UserRow {
  id: string;
  username: string;
  image: string | null;
}

export async function findUser(db: D1Database, username: string): Promise<UserRow | null> {
  return db.prepare('SELECT id, username, image FROM users WHERE username = ?').bind(username).first<UserRow>();
}

export async function getPair(db: D1Database, a: string, b: string): Promise<FriendRow | null> {
  return db.prepare(PAIR_SQL).bind(a, b).first<FriendRow>();
}

const count = async (db: D1Database, sql: string, id: string) => (await db.prepare(sql).bind(id).first<{ n: number }>())?.n ?? 0;

export const incomingCount = (db: D1Database, id: string) => count(db, COUNT_INCOMING_SQL, id);

export async function listFriends(db: D1Database, me: string): Promise<FriendsList> {
  const { results } = await db
    .prepare(LIST_SQL)
    .bind(me)
    .all<{ from_user: string; status: FriendRow['status']; username: string; image: string | null }>();
  const out: FriendsList = { friends: [], incoming: [], outgoing: [] };
  for (const r of results) {
    const p: Person = { username: r.username, avatar: publicAvatar(r.image) };
    const s = stateFor(r, me);
    if (s === 'friends') out.friends.push(p);
    else if (s === 'incoming') out.incoming.push(p);
    else if (s === 'outgoing') out.outgoing.push(p);
  }
  return out;
}

export async function searchUsers(db: D1Database, me: string, q: string): Promise<UserSearch> {
  const pattern = searchPattern(q);
  if (!pattern) return { users: [] };
  const { results } = await db
    .prepare(SEARCH_SQL)
    .bind(pattern, me)
    .all<{ username: string; image: string | null; from_user: string | null; status: FriendRow['status'] | null }>();
  return {
    users: results.map((r) => ({
      username: r.username,
      avatar: publicAvatar(r.image),
      state: stateFor(r.status ? { from_user: r.from_user!, status: r.status } : null, me),
    })),
  };
}

/** Does `action` between `me` and `username`, and returns how the pair looks afterwards. */
export async function friendAction(db: D1Database, me: string, username: string, action: FriendAction, now: number): Promise<FriendState> {
  const them = await findUser(db, username);
  if (!them) throw new HttpError(404, 'No player with that name');
  if (them.id === me) throw new HttpError(400, 'That’s you!');
  const row = await getPair(db, me, them.id);

  const accept = async () => {
    const [mine, theirs] = await Promise.all([count(db, COUNT_FRIENDS_SQL, me), count(db, COUNT_FRIENDS_SQL, them.id)]);
    if (mine >= FRIEND_CAP) throw new HttpError(409, `You can have up to ${FRIEND_CAP} friends`);
    if (theirs >= FRIEND_CAP) throw new HttpError(409, 'They have all the friends they can have');
    const res = await db
      .prepare("UPDATE friends SET status = 'accepted', responded_at = ? WHERE from_user = ? AND to_user = ? AND status = 'pending'")
      .bind(now, them.id, me)
      .run();
    return res.meta.changes ? 'friends' : stateFor(await getPair(db, me, them.id), me);
  };

  switch (action) {
    case 'request': {
      const { plan, state } = planRequest(row, me, now);
      if (plan === 'accept') return accept();
      if (plan === 'ask') {
        if ((await count(db, COUNT_FRIENDS_SQL, me)) >= FRIEND_CAP) throw new HttpError(409, `You can have up to ${FRIEND_CAP} friends`);
        if ((await count(db, COUNT_OUTGOING_SQL, me)) >= MAX_OUTGOING) throw new HttpError(409, 'You have lots of requests waiting already');
        // Replace only the declined row we planned from (the pair index allows one row,
        // whichever way it points), so a request that raced in is never thrown away.
        const ask = db.prepare(ASK_SQL).bind(me, them.id, now);
        await db.batch(row ? [db.prepare(DELETE_DECLINED_SQL).bind(row.from_user, row.to_user), ask] : [ask]);
        const after = await getPair(db, me, them.id);
        // They asked me at the same moment: asking back accepts, as it would have anyway.
        if (after?.status === 'pending' && after.from_user === them.id) return accept();
        return stateFor(after, me);
      }
      return state;
    }
    case 'accept':
      return row && stateFor(row, me) === 'incoming' ? accept() : stateFor(row, me);
    case 'decline':
      await db
        .prepare("UPDATE friends SET status = 'declined', responded_at = ? WHERE from_user = ? AND to_user = ? AND status = 'pending'")
        .bind(now, them.id, me)
        .run();
      return stateFor(await getPair(db, me, them.id), me);
    case 'cancel':
      await db.prepare("DELETE FROM friends WHERE from_user = ? AND to_user = ? AND status = 'pending'").bind(me, them.id).run();
      return stateFor(await getPair(db, me, them.id), me);
    case 'remove':
      await db
        .prepare(`DELETE FROM friends WHERE status = 'accepted' AND ((from_user = ?1 AND to_user = ?2) OR (from_user = ?2 AND to_user = ?1))`)
        .bind(me, them.id)
        .run();
      return stateFor(await getPair(db, me, them.id), me);
  }
}

export const FRIEND_ACTIONS: FriendAction[] = ['request', 'cancel', 'accept', 'decline', 'remove'];
