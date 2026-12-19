-- Mutual friends, made with requests. One row per pair of players, whichever way the
-- request went: `from_user` asked `to_user`. status is 'pending' until `to_user` answers,
-- then 'accepted' or 'declined'. Cancelling a request or removing a friend deletes the row.
--
-- A declined row is kept (with responded_at) so the sender can't re-ask for 7 days; the
-- sender is never told it was declined (worker/friends.ts).
CREATE TABLE friends (
  from_user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at INTEGER NOT NULL,
  responded_at INTEGER,
  PRIMARY KEY (from_user, to_user),
  CHECK (from_user != to_user)
);
-- At most one row per pair in either direction, so A->B and B->A can't both exist (the
-- primary key alone only covers one direction). worker/friends.ts turns B asking A while
-- A->B is pending into an accept.
CREATE UNIQUE INDEX friends_pair ON friends(min(from_user, to_user), max(from_user, to_user));
-- Lookups from the other side: incoming requests and friends where the player is to_user.
-- (The primary key already covers from_user.)
CREATE INDEX friends_to ON friends(to_user, status);
