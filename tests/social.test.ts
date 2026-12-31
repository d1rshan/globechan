import { betterAuth } from 'better-auth';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { authOptions } from '../worker/auth';
import * as sessions from '../worker/auth';
import worker, { type Env } from '../worker/index';
import { d1, migratedDb, migrateFrom } from './helpers/d1';

const origin = 'http://localhost:4321';

async function setup() {
  const db = migratedDb();
  const auth = betterAuth(authOptions({
    DB: db, BETTER_AUTH_URL: origin, BETTER_AUTH_SECRET: 'test-secret-'.repeat(4),
  }));
  // Replace only the provider exchange. Keep Better Auth's lookup, validation, linking and DB hooks.
  const ctx = await auth.$context;
  async function login(provider: 'google' | 'github' | 'discord', email = 'player@example.com', verified = true, pic = '1') {
    const social = ctx.socialProviders.find((p) => p.id === provider)!;
    const id = provider === 'google' ? '1' : provider === 'discord' ? '2' : 3;
    Object.assign(social, {
      idToken: { verify: async () => true },
      getUserInfo: async () => ({
        user: { id: String(id), name: 'Player', email, emailVerified: verified, image: `https://example.com/${provider}/${pic}` },
        data: { id, sub: String(id) },
      }),
    });
    return auth.api.signInSocial({
      body: { provider, idToken: { token: 'fake' } }, headers: new Headers({ Origin: origin }),
    });
  }
  return { db, login };
}

describe('social identities', () => {
  it('links verified addresses, keeps avatars private and never overwrites a choice', async () => {
    const { db, login } = await setup();
    await login('google');
    expect(db.prepare('SELECT username, image FROM users').get()).toEqual({ username: null, image: null });
    db.exec("UPDATE users SET username='Player', image='https://example.com/google/1', avatar_provider='google'");
    await login('discord', 'Player@example.com');
    await login('github');
    await login('google', undefined, true, '2');
    expect(db.prepare('SELECT username, image FROM users').all()).toEqual([{ username: 'Player', image: 'https://example.com/google/1' }]);
    expect(db.prepare('SELECT avatar, id_token FROM accounts ORDER BY provider_id').all()).toEqual(
      ['discord/1', 'github/1', 'google/2'].map((path) => ({ avatar: 'https://example.com/' + path, id_token: null }))
    );
  });

  it('rejects unverified registration, linked sign-in and linking, and separates different emails', async () => {
    const { db, login } = await setup();
    await expect(login('google', undefined, false)).rejects.toThrow();
    expect(db.prepare('SELECT id FROM users').all()).toHaveLength(0);
    await login('google');
    await expect(login('google', undefined, false)).rejects.toThrow();
    await expect(login('discord', undefined, false)).rejects.toThrow();
    expect(db.prepare('SELECT id FROM accounts').all()).toHaveLength(1);
    await login('github', 'other@example.com');
    expect(db.prepare('SELECT id FROM users').all()).toHaveLength(2);
    db.exec('UPDATE users SET email_verified = 0');
    await expect(login('discord')).rejects.toThrow();
    expect(db.prepare('SELECT id FROM accounts').all()).toHaveLength(2);
  });

  it('keeps existing public Google avatars and clears only unfinished profiles', () => {
    const db = migratedDb('0007');
    db.exec(`INSERT INTO users (id,name,email,username,image,created_at,updated_at) VALUES
      ('a','','a@x','Alice','https://example.com/a','',''), ('b','','b@x',NULL,'https://example.com/b','','');
      INSERT INTO accounts (id,user_id,account_id,provider_id,created_at,updated_at)
      SELECT id,id,id,'google','','' FROM users;`);
    migrateFrom(db, '0007');
    expect(db.prepare('SELECT image, avatar_provider FROM users ORDER BY id').all()).toEqual([
      { image: 'https://example.com/a', avatar_provider: 'google' }, { image: null, avatar_provider: null },
    ]);
    expect(db.prepare('SELECT avatar FROM accounts WHERE id = ?').get('b')).toEqual({ avatar: 'https://example.com/b' });
  });
});

describe('avatar endpoints', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it.each([
    [{ avatarProvider: null }, null],
    [{ avatarProvider: 'discord' }, 'https://example.com/discord/1'],
    [{ avatarId: 'turtle' }, '/avatars/turtle.webp'],
  ])('publishes only the chosen picture at onboarding (%j)', async (choice, expected) => {
    const { login, db } = await setup();
    await login('discord');
    const { id } = db.prepare('SELECT id FROM users').get() as { id: string };
    const env = { DB: d1(db), BETTER_AUTH_URL: origin } as unknown as Env;
    const call = (path: string, body?: unknown) => worker.fetch!(
      new Request(origin + '/api/' + path, {
        method: body ? 'POST' : 'GET', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' },
      }) as never, env, {} as never);
    expect((await call('avatar-options')).status).toBe(401);
    const session = { id, username: null as string | null, image: null, role: null, impersonating: false };
    vi.spyOn(sessions, 'sessionUser').mockResolvedValue(session);
    const avatar = 'https://example.com/discord/1';
    expect(await (await call('avatar-options')).json()).toEqual({ selected: null, password: false, providers: [{ id: 'discord', avatar }] });
    expect((await call('username', { username: 'Alice', avatarProvider: 'github' })).status).toBe(400);
    expect((await call('username', { username: 'Alice', avatarId: 'constructor' })).status).toBe(400);
    const created = await call('username', { username: 'Alice', ...choice });
    expect(created.status).toBe(201);
    expect(await created.json()).toMatchObject({ username: 'Alice', avatar: expected });
    session.username = 'Alice';
    expect((await call('avatar', { avatarProvider: 'https://example.com/other' })).status).toBe(400);
    expect((await call('avatar', { avatarId: 'cloud', avatarProvider: 'discord' })).status).toBe(400);
    expect(await (await call('avatar', { avatarProvider: 'discord' })).json()).toEqual({ avatar });
    expect(await (await call('avatar', { avatarId: 'cloud' })).json()).toEqual({ avatar: '/avatars/cloud.webp' });
    expect(db.prepare('SELECT image, avatar_provider FROM users').get()).toEqual({ image: '/avatars/cloud.webp', avatar_provider: null });
    expect(await (await call('avatar', { avatarProvider: null })).json()).toEqual({ avatar: null });
    expect(db.prepare('SELECT image, avatar_provider FROM users').get()).toEqual({ image: null, avatar_provider: null });
    session.impersonating = true;
    expect((await call('avatar-options')).status).toBe(403);
    expect((await call('avatar', { avatarProvider: 'discord' })).status).toBe(403);
  });
});
