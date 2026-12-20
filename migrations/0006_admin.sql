-- Roles, bans and impersonation for the admin dashboard (Better Auth's admin plugin, see
-- worker/auth.ts and docs/admin.md), plus the country a player last signed in from.
--
-- role: 'user' (no powers), 'admin' (sees the user list) or 'owner' (can also ban and
-- impersonate). Only ever set by hand in D1; there is no API for it.
ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'user';
ALTER TABLE users ADD COLUMN banned INTEGER DEFAULT 0;
ALTER TABLE users ADD COLUMN ban_reason TEXT;
ALTER TABLE users ADD COLUMN ban_expires date;
-- ISO 3166-1 alpha-2 code from Cloudflare (request.cf.country) at the last sign-in.
ALTER TABLE users ADD COLUMN country TEXT;

-- The owner or admin behind an impersonation session; NULL for normal sessions.
ALTER TABLE sessions ADD COLUMN impersonated_by TEXT REFERENCES users(id) ON DELETE CASCADE;
