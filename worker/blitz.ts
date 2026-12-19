/** Blitz rankings (the `blitz` table; docs/leaderboard.md): the leaderboard, a player's rank, profiles. */
import type { Board, BoardEntry, Scope } from '../src/lib/api-types';
import type { Quiz } from '../src/lib/blitz';
import { safeAvatar } from './auth';

export const BOARD_SIZE = 50;

/**
 * Each player's best finished run for quiz ?1 (highest score, then fastest, then first),
 * ranked over every player with a username. Ties share a rank. Every ranking query starts
 * from this, so the board, a run's result and a profile always agree.
 */
const RANKED = `WITH best AS (
    SELECT user_id, score, found, total, duration_ms, finished_at,
      ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY score DESC, duration_ms ASC, finished_at ASC) AS n
    FROM blitz
    WHERE quiz = ?1 AND user_id IS NOT NULL AND finished_at IS NOT NULL
  ), ranked AS (
    SELECT b.*, u.username, u.image,
      RANK() OVER (ORDER BY b.score DESC, b.duration_ms ASC) AS rank,
      COUNT(*) OVER () AS players
    FROM best b JOIN users u ON u.id = b.user_id
    WHERE b.n = 1 AND u.username IS NOT NULL
  )`;

/** The top ?2, plus player ?3's row wherever it is. */
export const BOARD_SQL = `${RANKED} SELECT * FROM ranked WHERE rank <= ?2 OR user_id = ?3 ORDER BY rank, finished_at`;

/** Player ?2 and their accepted friends, ranked among themselves; `global_rank` keeps the overall rank. */
export const FRIENDS_BOARD_SQL = `${RANKED}, circle AS (
    SELECT ?2 AS id
    UNION SELECT to_user FROM friends WHERE from_user = ?2 AND status = 'accepted'
    UNION SELECT from_user FROM friends WHERE to_user = ?2 AND status = 'accepted'
  )
  SELECT user_id, username, image, score, found, total, duration_ms, finished_at, rank AS global_rank,
    RANK() OVER (ORDER BY score DESC, duration_ms ASC) AS rank,
    COUNT(*) OVER () AS players
  FROM ranked WHERE user_id IN (SELECT id FROM circle)
  ORDER BY rank, finished_at`;

/** Player ?2's global rank. */
export const RANK_SQL = `${RANKED} SELECT rank, players FROM ranked WHERE user_id = ?2`;

export interface BoardRow {
  rank: number;
  global_rank?: number;
  username: string;
  image: string | null;
  score: number;
  found: number;
  total: number;
  duration_ms: number;
  finished_at: number;
  user_id: string;
  players: number;
}

const toEntry = (r: BoardRow): BoardEntry => ({
  rank: r.rank,
  username: r.username,
  avatar: safeAvatar(r.image),
  score: r.score,
  found: r.found,
  total: r.total,
  durationMs: r.duration_ms,
  at: r.finished_at,
});

/** The board for a quiz: everyone, or `userId` and their friends (signed in only). */
export async function board(db: D1Database, quiz: Quiz, scope: Scope, userId: string | null): Promise<Board> {
  if (scope === 'friends' && userId) {
    const { results } = await db.prepare(FRIENDS_BOARD_SQL).bind(quiz.id, userId).all<BoardRow>();
    const mine = results.find((r) => r.user_id === userId);
    return {
      quiz: quiz.id,
      scope,
      entries: results.filter((r) => r.rank <= BOARD_SIZE).slice(0, BOARD_SIZE).map((r) => toEntry(r)),
      me: mine ? { ...toEntry(mine), globalRank: mine.global_rank } : null,
      players: results[0]?.players ?? 0,
    };
  }
  const { results } = await db.prepare(BOARD_SQL).bind(quiz.id, BOARD_SIZE, userId ?? '').all<BoardRow>();
  const mine = results.find((r) => r.user_id === userId);
  return {
    quiz: quiz.id,
    scope: 'global',
    entries: results.filter((r) => r.rank <= BOARD_SIZE).slice(0, BOARD_SIZE).map((r) => toEntry(r)),
    me: mine ? toEntry(mine) : null,
    players: results[0]?.players ?? 0,
  };
}

export const rankStatement = (db: D1Database, quiz: string, userId: string) => db.prepare(RANK_SQL).bind(quiz, userId);

export async function rankOf(db: D1Database, quiz: string, userId: string): Promise<{ rank: number; players: number } | null> {
  return rankStatement(db, quiz, userId).first<{ rank: number; players: number }>();
}
