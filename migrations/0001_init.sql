-- Accounts: username + PBKDF2 password hash. Usernames are unique ignoring case.
CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- Login sessions. Only a SHA-256 of the cookie token is stored.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);

-- Speedrun runs. Started on the server so the server knows how long a run really took.
-- user_id is NULL for guest runs; a guest can claim their run by logging in right after.
-- The id is a random secret: it is never shown on the leaderboard.
CREATE TABLE runs (
  id TEXT PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  quiz TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  finished_at INTEGER,
  total INTEGER NOT NULL,
  found INTEGER,
  duration_ms INTEGER,
  score INTEGER,
  answers TEXT
);
CREATE INDEX runs_board ON runs(quiz, finished_at) WHERE user_id IS NOT NULL AND finished_at IS NOT NULL;
CREATE INDEX runs_user ON runs(user_id, quiz);
CREATE INDEX runs_started ON runs(started_at);
