-- Reserve a username at signup while keeping unfinished accounts out of public profiles.
ALTER TABLE users ADD COLUMN pending_username TEXT;
CREATE UNIQUE INDEX users_reserved_username
  ON users (coalesce(username, pending_username) COLLATE NOCASE);

CREATE TABLE auth_email_limits (
  recipient TEXT PRIMARY KEY,
  retry_at INTEGER NOT NULL
);
CREATE INDEX auth_email_limits_retry ON auth_email_limits(retry_at);
