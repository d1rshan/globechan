-- Learn mode (docs/learn.md). Raw facts only: confidence and levels are always worked out
-- from these (src/lib/learn.ts), so the formula can change without a migration.

-- One row per player, country and skill ('name' or 'find').
CREATE TABLE learn (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  country TEXT NOT NULL,
  skill TEXT NOT NULL,
  seen_at INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL,
  correct INTEGER NOT NULL,
  streak INTEGER NOT NULL,
  -- The last 8 results as bits, newest in bit 0 (1 = right).
  recent INTEGER NOT NULL,
  -- Different days it was right (halved by a miss), and the last of them (player's local date).
  days INTEGER NOT NULL,
  last_day TEXT,
  avg_ms INTEGER NOT NULL,
  unlocked_at INTEGER,
  PRIMARY KEY (user_id, country, skill)
);

-- One row per player and local date: the learning streak and the profile's activity chart.
CREATE TABLE learn_days (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  rounds INTEGER NOT NULL,
  correct INTEGER NOT NULL,
  new_countries INTEGER NOT NULL,
  active_ms INTEGER NOT NULL,
  PRIMARY KEY (user_id, date)
);
