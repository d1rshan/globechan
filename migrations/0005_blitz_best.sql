-- Each player's best finished run per quiz. Runs in `blitz` stay the source of truth; this
-- is a stored copy of each player's best, so rankings read one row per player (straight off
-- the index, in leaderboard order) instead of every run. worker/blitz.ts (UPSERT_BEST_SQL)
-- keeps it current when a run is finished by, or claimed for, a player.
--
-- "Best" is the leaderboard's order: highest score, then fastest, then earliest finish.
CREATE TABLE blitz_best (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quiz TEXT NOT NULL,
  run_id TEXT NOT NULL,
  score INTEGER NOT NULL,
  found INTEGER NOT NULL,
  total INTEGER NOT NULL,
  duration_ms INTEGER NOT NULL,
  finished_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, quiz)
);
-- Leaderboard order, with user_id last so the paging cursor always points at one row.
CREATE INDEX blitz_best_board ON blitz_best(quiz, score DESC, duration_ms ASC, finished_at ASC, user_id ASC);

INSERT INTO blitz_best (user_id, quiz, run_id, score, found, total, duration_ms, finished_at)
SELECT user_id, quiz, id, score, found, total, duration_ms, finished_at FROM (
  SELECT *, ROW_NUMBER() OVER (PARTITION BY user_id, quiz ORDER BY score DESC, duration_ms ASC, finished_at ASC) AS n
  FROM blitz WHERE user_id IS NOT NULL AND finished_at IS NOT NULL
) WHERE n = 1;

-- Only the old window-function rankings scanned finished runs by quiz.
DROP INDEX blitz_board;
