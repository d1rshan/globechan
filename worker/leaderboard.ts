/**
 * Timed quiz rankings (docs/leaderboard.md): each player's best run per quiz lives in `blitz_best`
 * (migrations/0005), kept current here as runs are finished and claimed. The leaderboard, a
 * run's rank and profiles all read it.
 */
import type { Board, BoardEntry, Scope } from '../src/lib/api-types';
import type { Quiz } from '../src/lib/quiz';
import { publicAvatar } from './avatars';
import { HttpError } from './http';

export const BOARD_SIZE = 50;

/** Leaderboard order. Rows equal in score and time share a rank; user_id only keeps the cursor on one row. */
const ORDER = 'b.score DESC, b.duration_ms ASC, b.finished_at ASC, b.user_id ASC';

/**
 * Saves run ?1 as player ?2's best for its quiz when it beats the stored one (higher score, then
 * faster, then earlier, as the board orders them). A run that isn't the player's or isn't
 * finished inserts nothing.
 */
export const UPSERT_BEST_SQL = `INSERT INTO blitz_best (user_id, quiz, run_id, score, found, total, duration_ms, finished_at)
  SELECT user_id, quiz, id, score, found, total, duration_ms, finished_at FROM blitz
  WHERE id = ?1 AND user_id = ?2 AND finished_at IS NOT NULL
  ON CONFLICT (user_id, quiz) DO UPDATE SET run_id = excluded.run_id, score = excluded.score, found = excluded.found,
    total = excluded.total, duration_ms = excluded.duration_ms, finished_at = excluded.finished_at
  WHERE excluded.score > blitz_best.score
    OR (excluded.score = blitz_best.score AND (excluded.duration_ms < blitz_best.duration_ms
      OR (excluded.duration_ms = blitz_best.duration_ms AND excluded.finished_at < blitz_best.finished_at)))`;

/** Ties share a rank: count strictly better runs using two ranges on the board index. */
const GLOBAL_RANK = `1 + (SELECT COUNT(*) FROM blitz_best o WHERE o.quiz = b.quiz AND o.score > b.score)
  + (SELECT COUNT(*) FROM blitz_best o WHERE o.quiz = b.quiz AND o.score = b.score AND o.duration_ms < b.duration_ms) AS rank`;

const PLAYER_BEST = `FROM blitz_best b JOIN users u ON u.id = b.user_id
  WHERE b.quiz = ?1 AND b.user_id = ?2 AND u.username IS NOT NULL`;

const BEST_FIELDS = 'b.user_id, b.score, b.found, b.total, b.duration_ms, b.finished_at, u.username, u.image';
const RANK_ONLY_SQL = `SELECT ${GLOBAL_RANK} ${PLAYER_BEST}`;
const RANKED_BEST_SQL = `SELECT ${BEST_FIELDS}, ${GLOBAL_RANK} ${PLAYER_BEST}`;
// Profiles and link previews show rank out of the entire quiz.
const RANK_OF_SQL = `SELECT ${BEST_FIELDS}, ${GLOBAL_RANK},
  (SELECT COUNT(*) FROM blitz_best o WHERE o.quiz = b.quiz) AS players ${PLAYER_BEST}`;

const PAGE_SQL = (after: boolean) => `SELECT b.user_id, b.score, b.found, b.total, b.duration_ms, b.finished_at, u.username, u.image
  FROM blitz_best b JOIN users u ON u.id = b.user_id
  WHERE b.quiz = ?1 AND u.username IS NOT NULL
  ${
    // Keyset: strictly after the cursor's row in leaderboard order. The leading score <= gives the index a range.
    after
      ? `AND b.score <= ?3 AND (b.score < ?3 OR (b.duration_ms > ?4 OR (b.duration_ms = ?4
          AND (b.finished_at > ?5 OR (b.finished_at = ?5 AND b.user_id > ?6)))))`
      : ''
  }
  ORDER BY ${ORDER} LIMIT ?2`;

/** Player ?2 and their accepted friends' bests (at most 1 + FRIEND_CAP rows), in leaderboard order. */
const FRIENDS_SQL = `WITH circle AS (
    SELECT ?2 AS id
    UNION SELECT to_user FROM friends WHERE from_user = ?2 AND status = 'accepted'
    UNION SELECT from_user FROM friends WHERE to_user = ?2 AND status = 'accepted'
  )
  SELECT b.user_id, b.score, b.found, b.total, b.duration_ms, b.finished_at, u.username, u.image
  FROM blitz_best b JOIN users u ON u.id = b.user_id
  WHERE b.quiz = ?1 AND b.user_id IN (SELECT id FROM circle) AND u.username IS NOT NULL
  ORDER BY ${ORDER}`;

interface BestRow {
  user_id: string;
  username: string;
  image: string | null;
  score: number;
  found: number;
  total: number;
  duration_ms: number;
  finished_at: number;
}

interface RankOnlyRow {
  rank: number;
}

type RankedBestRow = BestRow & RankOnlyRow;

export interface RankRow extends RankedBestRow {
  players: number;
}

const toEntry = (r: BestRow, rank: number): BoardEntry => ({
  rank,
  username: r.username,
  avatar: publicAvatar(r.image),
  score: r.score,
  found: r.found,
  total: r.total,
  durationMs: r.duration_ms,
  at: r.finished_at,
});

/** Where ranking stopped: the last row's sort key, its rank and its position (1-based). */
interface Cursor {
  s: number;
  d: number;
  f: number;
  u: string;
  r: number;
  p: number;
}

/** Ranks sorted rows the way RANK() does, carrying on from `prev` (the previous page's end). */
function rankRows(rows: BestRow[], prev: Cursor | null): { entries: BoardEntry[]; end: Cursor | null } {
  let end = prev;
  const entries = rows.map((r) => {
    const p = (end?.p ?? 0) + 1;
    const rank = end && end.s === r.score && end.d === r.duration_ms ? end.r : p;
    end = { s: r.score, d: r.duration_ms, f: r.finished_at, u: r.user_id, r: rank, p };
    return toEntry(r, rank);
  });
  return { entries, end };
}

// Opaque to the client: base64url JSON.
export function encodeCursor(c: Cursor): string {
  const bytes = new TextEncoder().encode(JSON.stringify(c));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function parseCursor(s: string): Cursor {
  const bad = new HttpError(400, 'Bad cursor');
  if (s.length > 400 || !/^[\w-]+$/.test(s)) throw bad;
  let c: Partial<Record<keyof Cursor, unknown>>;
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    c = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0))));
  } catch {
    throw bad;
  }
  const int = (v: unknown, min: number) => Number.isSafeInteger(v) && (v as number) >= min;
  if (!c || typeof c !== 'object') throw bad;
  if (!int(c.s, 0) || !int(c.d, 0) || !int(c.f, 0) || !int(c.r, 1) || !int(c.p, 1) || (c.r as number) > (c.p as number)) throw bad;
  if (typeof c.u !== 'string' || !c.u || c.u.length > 100) throw bad;
  return { s: c.s, d: c.d, f: c.f, u: c.u, r: c.r, p: c.p } as Cursor;
}

export const rankStatement = (db: D1Database, quiz: string, userId: string) => db.prepare(RANK_OF_SQL).bind(quiz, userId);

/**
 * The board for a quiz. Global: one page of `pageSize` in leaderboard order, after `cursor`.
 * Friends (signed in only): `userId` and their friends, all at once, ranked among themselves.
 */
export async function board(
  db: D1Database,
  quiz: Quiz,
  scope: Scope,
  userId: string | null,
  cursor: string | null = null,
  pageSize = BOARD_SIZE
): Promise<Board> {
  if (scope === 'friends' && userId) {
    const [circle, mine] = (await db.batch([db.prepare(FRIENDS_SQL).bind(quiz.id, userId), db.prepare(RANK_ONLY_SQL).bind(quiz.id, userId)])) as [
      D1Result<BestRow>,
      D1Result<RankOnlyRow>,
    ];
    const { entries } = rankRows(circle.results, null);
    const me = entries[circle.results.findIndex((r) => r.user_id === userId)];
    return {
      quiz: quiz.id,
      scope,
      entries,
      me: me ? { ...me, globalRank: mine.results[0]?.rank } : null,
      players: entries.length,
      next: null,
    };
  }

  const after = cursor === null ? null : parseCursor(cursor);
  const page = after
    ? db.prepare(PAGE_SQL(true)).bind(quiz.id, pageSize + 1, after.s, after.d, after.f, after.u)
    : db.prepare(PAGE_SQL(false)).bind(quiz.id, pageSize + 1);
  const count = db.prepare('SELECT COUNT(*) AS n FROM blitz_best WHERE quiz = ?').bind(quiz.id);
  const [rows, players, mine] = (await db.batch(userId ? [page, count, db.prepare(RANKED_BEST_SQL).bind(quiz.id, userId)] : [page, count])) as [
    D1Result<BestRow>,
    D1Result<{ n: number }>,
    D1Result<RankedBestRow> | undefined,
  ];
  // One extra row says whether there's another page.
  const { entries, end } = rankRows(rows.results.slice(0, pageSize), after);
  const me = mine?.results[0];
  return {
    quiz: quiz.id,
    scope: 'global',
    entries,
    me: me ? toEntry(me, me.rank) : null,
    players: players.results[0]?.n ?? 0,
    next: rows.results.length > pageSize && end ? encodeCursor(end) : null,
  };
}

/**
 * Saves a finished run to its player, in one batch: reads their stored best, runs `write` (the
 * finish or claim UPDATE, if any), keeps the run as their best if it's better, and reads their
 * rank after. Returns `write`'s rows (RETURNING), whether the run beat their previous best
 * score, and the rank.
 */
export async function saveRun<T>(
  db: D1Database,
  quiz: string,
  userId: string,
  runId: string,
  score: number,
  write: D1PreparedStatement | null
): Promise<{ written: T[]; newBest: boolean; rank: number | null }> {
  const stmts = [
    db.prepare('SELECT run_id, score FROM blitz_best WHERE user_id = ? AND quiz = ?').bind(userId, quiz),
    ...(write ? [write] : []),
    db.prepare(UPSERT_BEST_SQL).bind(runId, userId),
    db.prepare(RANK_ONLY_SQL).bind(quiz, userId),
  ];
  const out = await db.batch(stmts);
  const prev = out[0].results[0] as { run_id: string; score: number } | undefined;
  const rank = (out.at(-1)!.results[0] as RankOnlyRow | undefined)?.rank ?? null;
  return {
    written: write ? (out[1].results as T[]) : [],
    // Claiming a run that's already your best (a second claim) still counts as the best.
    newBest: !prev || prev.run_id === runId || score > prev.score,
    rank,
  };
}
