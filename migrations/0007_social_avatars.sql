-- Private provider picture vs. the player's explicitly published users.image.
ALTER TABLE accounts ADD COLUMN avatar TEXT;
ALTER TABLE users ADD COLUMN avatar_provider TEXT;

UPDATE accounts SET avatar = (SELECT image FROM users WHERE users.id = accounts.user_id)
WHERE provider_id = 'google';
UPDATE users SET avatar_provider = 'google' WHERE image IS NOT NULL AND username IS NOT NULL;
-- Pending registrations haven't chosen whether to publish their picture yet.
UPDATE users SET image = NULL WHERE username IS NULL;
