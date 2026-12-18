-- Google sign-in through Better Auth (worker/auth.ts) replaces username + password.
-- Every old account and run is wiped: the old users have no Google identity to move to.
--
-- Tables follow Better Auth's core schema (users, sessions, accounts, verifications),
-- renamed to snake_case in worker/auth.ts. Dates are `date` columns holding ISO 8601 text, booleans 0/1,
-- which is how Better Auth stores them in SQLite. `accounts` holds one row per sign-in
-- method, so more providers (Apple, Discord, passkeys) can be added later without a
-- schema change.
DROP TABLE runs;
DROP TABLE sessions;
DROP TABLE users;

-- name and email come from Google and are never shown. username is NULL until the
-- player picks one; until then they don't count as signed in.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  email_verified INTEGER NOT NULL DEFAULT 0,
  image TEXT,
  username TEXT UNIQUE COLLATE NOCASE,
  created_at date NOT NULL,
  updated_at date NOT NULL
);
CREATE INDEX users_pending ON users(created_at) WHERE username IS NULL;

-- The cookie holds the token plus an HMAC of it under BETTER_AUTH_SECRET, so a leaked
-- table alone can't be turned into a working cookie.
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at date NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  created_at date NOT NULL,
  updated_at date NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE INDEX sessions_expires ON sessions(expires_at);

-- One row per linked sign-in method. OAuth tokens are dropped before they are stored
-- (we only need the identity), so the token columns stay empty.
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  access_token TEXT,
  refresh_token TEXT,
  id_token TEXT,
  access_token_expires_at date,
  refresh_token_expires_at date,
  scope TEXT,
  password TEXT,
  created_at date NOT NULL,
  updated_at date NOT NULL,
  UNIQUE (provider_id, account_id)
);
CREATE INDEX accounts_user ON accounts(user_id);

-- Short-lived OAuth state.
CREATE TABLE verifications (
  id TEXT PRIMARY KEY,
  identifier TEXT NOT NULL,
  value TEXT NOT NULL,
  expires_at date NOT NULL,
  created_at date NOT NULL,
  updated_at date NOT NULL
);
CREATE INDEX verifications_identifier ON verifications(identifier);
CREATE INDEX verifications_expires ON verifications(expires_at);

-- Speedrun runs, as in 0001 but with text user ids.
CREATE TABLE runs (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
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
