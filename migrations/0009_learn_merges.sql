-- Guest merges already applied (docs/learn.md#storage), so a retried merge whose first
-- response was lost isn't added twice.
CREATE TABLE learn_merges (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  merge_id TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (user_id, merge_id)
);
