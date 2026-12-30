CREATE TABLE community_ideas (
  id TEXT PRIMARY KEY NOT NULL,
  author_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  request_id TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('feature', 'improvement', 'bug', 'country')),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 5 AND 90),
  description TEXT NOT NULL CHECK (length(description) BETWEEN 10 AND 1000),
  created_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'planned', 'in-progress', 'shipped')),
  question INTEGER NOT NULL DEFAULT 0 CHECK (question IN (0, 1)),
  hidden INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1)),
  pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1) AND (pinned = 0 OR (question = 1 AND hidden = 0))),
  UNIQUE (author_id, request_id)
);

CREATE UNIQUE INDEX community_one_pin ON community_ideas (pinned) WHERE pinned = 1;
CREATE INDEX community_recent ON community_ideas (hidden, pinned DESC, created_at DESC, id DESC);

CREATE TABLE community_votes (
  idea_id TEXT NOT NULL REFERENCES community_ideas(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (idea_id, user_id)
);
CREATE INDEX community_votes_user ON community_votes (user_id);
