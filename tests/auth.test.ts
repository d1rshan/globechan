import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { getMigrations } from 'better-auth/db/migration';
import { describe, expect, it } from 'vitest';
import { USERNAME_RE, authOptions, hasSessionCookie, sessionUser, type AuthEnv } from '../worker/auth';
import { publicAvatar, safeAvatar } from '../worker/avatars';

/** The D1 schema after every migration in migrations/, in an in-memory SQLite. */
function migratedDb(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  for (const f of readdirSync('migrations').filter((f) => f.endsWith('.sql')).sort()) {
    db.exec(readFileSync(`migrations/${f}`, 'utf8'));
  }
  return db;
}

describe('auth schema', () => {
  it('has every table and column Better Auth needs (re-run after upgrading better-auth)', async () => {
    const opts = authOptions({ DB: migratedDb(), BETTER_AUTH_URL: 'http://localhost:4321', BETTER_AUTH_SECRET: 'x'.repeat(32) });
    const { toBeCreated, toBeAdded } = await getMigrations(opts as never);
    expect(toBeCreated.map((t) => t.table)).toEqual([]);
    expect(toBeAdded.map((t) => [t.table, Object.keys(t.fields)])).toEqual([]);
  });

  it('keeps usernames unique ignoring case', () => {
    const db = migratedDb();
    const add = db.prepare(
      `INSERT INTO users (id, name, email, username, created_at, updated_at) VALUES (?, '', ?, ?, '', '')`
    );
    add.run('a', 'a@x', 'Globe_Kid');
    expect(() => add.run('b', 'b@x', 'globe_kid')).toThrow(/UNIQUE/);
    // Any number of players can still be picking a username.
    add.run('c', 'c@x', null);
    add.run('d', 'd@x', null);
  });
});

describe('usernames and avatars', () => {
  it('allows 3–20 letters, numbers or _', () => {
    for (const ok of ['abc', 'Globe_Kid', 'a'.repeat(20), '___']) expect(USERNAME_RE.test(ok)).toBe(true);
    for (const bad of ['ab', 'a'.repeat(21), 'has space', 'dash-y', 'émile', '']) expect(USERNAME_RE.test(bad)).toBe(false);
  });

  it('only passes https picture URLs', () => {
    expect(safeAvatar('https://lh3.googleusercontent.com/a/x=s96-c')).toBe('https://lh3.googleusercontent.com/a/x=s96-c');
    expect(safeAvatar('http://example.com/a.png')).toBeNull();
    expect(safeAvatar('javascript:alert(1)')).toBeNull();
    expect(safeAvatar('https://x.com/"onerror="x')).toBeNull();
    expect(safeAvatar(null)).toBeNull();
    expect(safeAvatar('/avatars/beanie.webp')).toBeNull();
    expect(publicAvatar('/avatars/beanie.webp')).toBe('/avatars/beanie.webp');
    expect(publicAvatar('/avatars/unknown.webp')).toBeNull();
  });
});

describe('session cookie', () => {
  const req = (cookie?: string) => new Request('https://globechan.lol/api/me', cookie ? { headers: { Cookie: cookie } } : {});

  it('finds the session cookie by its exact name', () => {
    expect(hasSessionCookie(req())).toBe(false);
    expect(hasSessionCookie(req('globechan_session=abc'))).toBe(true);
    expect(hasSessionCookie(req('__Secure-globechan_session=abc'))).toBe(true);
    expect(hasSessionCookie(req('a=1; globechan_session=abc'))).toBe(true);
    expect(hasSessionCookie(req('xglobechan_session=abc'))).toBe(false);
    expect(hasSessionCookie(req('globechan.state=abc'))).toBe(false);
  });

  it('treats guests as signed out without touching Better Auth (no secret needed)', async () => {
    const env = { DB: {} as AuthEnv['DB'], BETTER_AUTH_URL: 'https://globechan.lol' } satisfies AuthEnv;
    await expect(sessionUser(env, req())).resolves.toBeNull();
    await expect(sessionUser(env, req('other=1'))).resolves.toBeNull();
    // With a cookie a missing secret is still an error, not a silent sign-out.
    await expect(sessionUser(env, req('globechan_session=abc'))).rejects.toThrow(/BETTER_AUTH_SECRET/);
  });
});
