-- Signed-in players' daily games move to the server, so a second device shows today as
-- done. The tables are named after the two modes: `runs` becomes `blitz` (rows kept),
-- and the new `daily` holds finished daily games.
ALTER TABLE runs RENAME TO blitz;
DROP INDEX runs_board;
DROP INDEX runs_user;
DROP INDEX runs_started;
CREATE INDEX blitz_board ON blitz(quiz, finished_at) WHERE user_id IS NOT NULL AND finished_at IS NOT NULL;
CREATE INDEX blitz_user ON blitz(user_id, quiz);
CREATE INDEX blitz_started ON blitz(started_at);

-- One row per player per finished puzzle; only finished games are stored, never progress.
-- `date` is the player's local date (YYYY-MM-DD), as the puzzle is. The primary key makes
-- the first save of a day win, so a second device can't replace it. `rounds` is the
-- RoundResult[] JSON (src/lib/scoring.ts). Guests' games stay in their browser.
CREATE TABLE daily (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  number INTEGER NOT NULL,
  total INTEGER NOT NULL,
  rounds TEXT NOT NULL,
  finished_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, date)
);
