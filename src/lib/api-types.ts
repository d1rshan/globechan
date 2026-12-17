/** Shapes of the API's JSON responses, shared by the Worker and the browser. */
import type { QuizId, RunScore } from './speedrun';

export interface Me {
  username: string;
  /** Personal best run per quiz (no rank: ranking needs the whole leaderboard). */
  bests: Partial<Record<QuizId, Omit<BoardEntry, 'rank' | 'username'>>>;
}

export interface BoardEntry {
  rank: number;
  username: string;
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

export interface ApiError {
  error: string;
}
