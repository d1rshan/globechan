/** Shapes of the API's JSON responses, shared by the Worker and the browser. */
import type { QuizId, RunScore } from './blitz';
import type { DayRecord } from './scoring';

export interface Me {
  /** Null right after the first Google sign-in, until a username is picked. */
  username: string | null;
  /** Google profile picture URL, if any. */
  avatar: string | null;
  /** Personal best run per quiz (no rank: ranking needs the whole leaderboard). */
  bests: Partial<Record<QuizId, Omit<BoardEntry, 'rank' | 'username' | 'avatar'>>>;
}

export interface BoardEntry {
  rank: number;
  username: string;
  avatar: string | null;
  score: number;
  found: number;
  total: number;
  durationMs: number;
  /** When the run finished, ms since epoch. */
  at: number;
}

export type Period = 'all' | 'week';

export interface Board {
  quiz: QuizId;
  period: Period;
  entries: BoardEntry[];
  /** The signed-in player's own best, even when it is below the top entries. */
  me: BoardEntry | null;
  players: number;
}

export interface StartedRun {
  runId: string;
}

export interface FinishedRun extends RunScore {
  durationMs: number;
  /** Set when the run went on the leaderboard (signed-in player). */
  saved: boolean;
  rank: number | null;
  /** True when this run beat the player's previous best for this quiz. */
  newBest: boolean;
}

/** GET /api/daily: the signed-in player's finished daily games, oldest first. */
export interface DailyDays {
  days: DayRecord[];
}

export interface ApiError {
  error: string;
}
