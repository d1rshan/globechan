import type { DatabaseSync } from 'node:sqlite';
import { betterAuth } from 'better-auth';
import { makeSignature } from 'better-auth/crypto';
import { describe, expect, it } from 'vitest';
import type { AdminUsers } from '../src/lib/api-types';
import { COUNTRY_HEADER, IMPERSONATION_SECONDS, authOptions, authRequest, countryCode, sessionUser, staffRole, type AuthEnv } from '../worker/auth';
import worker, { type Env } from '../worker/index';
import { migratedDb } from './helpers/d1';

const SECRET = 'x'.repeat(32);
const URL_ = 'http://localhost:4321';

/** Better Auth on an in-memory D1 schema, with Google sign-in faked (any id token is "valid"). */
function setup() {
  const db = migratedDb();
  const opts = authOptions({ DB: db, BETTER_AUTH_URL: URL_, BETTER_AUTH_SECRET: SECRET });
  const google = opts.socialProviders.google as typeof opts.socialProviders.google & Record<string, unknown>;
  google.verifyIdToken = async () => true;
  google.getUserInfo = async (token: { idToken?: string }) => ({
    user: { id: `g-${token.idToken}`, name: 'Someone', email: `${token.idToken}@x`, image: null, emailVerified: true },
    data: { sub: `g-${token.idToken}` },
  });
  const auth = betterAuth(opts);
  return { db, auth };
}

type Setup = ReturnType<typeof setup>;

/** The Worker's env over the same database (Better Auth takes node:sqlite as well as D1). */
const authEnv = (s: Setup): AuthEnv => ({ DB: s.db as unknown as AuthEnv['DB'], BETTER_AUTH_URL: URL_, BETTER_AUTH_SECRET: SECRET });

function addUser(db: DatabaseSync, name: string, role: string | null = 'user'): string {
  const id = `id-${name}`;
  db.prepare(
    `INSERT INTO users (id, name, email, username, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z')`
  ).run(id, name, `${name}@x`, name, role);
  return id;
}

/** Signs a user in (a real session row) and returns request headers carrying its cookie. */
async function signIn({ auth }: Setup, userId: string): Promise<Headers> {
  const ctx = await auth.$context;
  const session = await ctx.internalAdapter.createSession(userId);
  return cookieHeaders(`globechan_session=${encodeURIComponent(`${session.token}.${await makeSignature(session.token, SECRET)}`)}`);
}

const cookieHeaders = (cookie: string) => new Headers({ Cookie: cookie, Origin: URL_ });

/** Request headers that carry the cookies a response set (as a browser would send them next). */
function cookiesFrom(res: Headers): Headers {
  const jar = res
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .filter((c) => !c.endsWith('='));
  return cookieHeaders(jar.join('; '));
}

const status = async (p: Promise<unknown>) => {
  try {
    await p;
    return 200;
  } catch (e) {
    return (e as { statusCode?: number }).statusCode ?? 500;
  }
};

function staff(s: Setup) {
  return {
    owner: addUser(s.db, 'boss', 'owner'),
    admin: addUser(s.db, 'helper', 'admin'),
    user: addUser(s.db, 'player'),
    other: addUser(s.db, 'other', null),
  };
}

describe('roles', () => {
  it('reads the highest staff role from a role string', () => {
    expect(staffRole('owner')).toBe('owner');
    expect(staffRole('admin')).toBe('admin');
    expect(staffRole('user,admin')).toBe('admin');
    expect(staffRole('admin,owner')).toBe('owner');
    expect(staffRole('user')).toBeNull();
    expect(staffRole(null)).toBeNull();
    expect(staffRole('Owner')).toBeNull();
  });

  it('lets owners and admins list users, and nobody else', async () => {
    const s = setup();
    const ids = staff(s);
    for (const [who, expected] of [
      ['owner', 200],
      ['admin', 200],
      ['user', 403],
      ['other', 403],
    ] as const) {
      const headers = await signIn(s, ids[who]);
      expect(await status(s.auth.api.listUsers({ headers, query: {} })), who).toBe(expected);
    }
    expect(await status(s.auth.api.listUsers({ headers: new Headers(), query: {} }))).toBe(401);
    const res = await s.auth.api.listUsers({ headers: await signIn(s, ids.admin), query: { limit: 2, sortBy: 'createdAt' } });
    expect(res.total).toBe(4);
    expect(res.users).toHaveLength(2);
  });

  it('lets only the owner ban, unban and impersonate', async () => {
    const s = setup();
    const ids = staff(s);
    for (const who of ['admin', 'user'] as const) {
      const headers = await signIn(s, ids[who]);
      expect(await status(s.auth.api.banUser({ headers, body: { userId: ids.other } })), who).toBe(403);
      expect(await status(s.auth.api.unbanUser({ headers, body: { userId: ids.other } })), who).toBe(403);
      expect(await status(s.auth.api.impersonateUser({ headers, body: { userId: ids.other } })), who).toBe(403);
    }
    const owner = await signIn(s, ids.owner);
    expect(await status(s.auth.api.banUser({ headers: owner, body: { userId: ids.user, banReason: 'spam' } }))).toBe(200);
    expect(s.db.prepare('SELECT banned, ban_reason FROM users WHERE id = ?').get(ids.user)).toEqual({ banned: 1, ban_reason: 'spam' });
    expect(await status(s.auth.api.unbanUser({ headers: owner, body: { userId: ids.user } }))).toBe(200);
    expect(s.db.prepare('SELECT banned FROM users WHERE id = ?').get(ids.user)).toEqual({ banned: 0 });
    expect(await status(s.auth.api.impersonateUser({ headers: owner, body: { userId: ids.user } }))).toBe(200);
  });

  it('never bans or impersonates an owner or admin', async () => {
    const s = setup();
    const ids = staff(s);
    const second = addUser(s.db, 'boss2', 'owner');
    const owner = await signIn(s, ids.owner);
    for (const target of [ids.admin, second, ids.owner]) {
      expect(await status(s.auth.api.banUser({ headers: owner, body: { userId: target } }))).toBe(403);
      expect(await status(s.auth.api.impersonateUser({ headers: owner, body: { userId: target } }))).toBe(403);
    }
    // Callers who can't ban learn nothing about who's staff: the plugin's own refusal, not ours.
    const code = async (headers: Headers) => {
      try {
        await s.auth.api.banUser({ headers, body: { userId: ids.admin } });
      } catch (e) {
        return (e as { body?: { code?: string } }).body?.code;
      }
    };
    expect(await code(new Headers({ Origin: URL_ }))).not.toBe('CANNOT_BAN_STAFF');
    expect(await code(await signIn(s, ids.admin))).not.toBe('CANNOT_BAN_STAFF');
    expect(await code(owner)).toBe('CANNOT_BAN_STAFF');
    // A role string with several roles counts too.
    const mixed = addUser(s.db, 'mixed', 'user,admin');
    expect(await status(s.auth.api.banUser({ headers: owner, body: { userId: mixed } }))).toBe(403);
    expect(await status(s.auth.api.impersonateUser({ headers: owner, body: { userId: mixed } }))).toBe(403);
    expect(s.db.prepare("SELECT count(*) AS n FROM users WHERE banned = 1").get()).toEqual({ n: 0 });
  });

  it('gives no one a way to set roles', async () => {
    const s = setup();
    const ids = staff(s);
    const owner = await signIn(s, ids.owner);
    expect(await status(s.auth.api.setRole({ headers: owner, body: { userId: ids.user, role: 'admin' } }))).toBe(403);
    expect(await status(s.auth.api.adminUpdateUser({ headers: owner, body: { userId: ids.user, data: { role: 'owner' } } }))).toBe(403);
    expect(s.db.prepare('SELECT role FROM users WHERE id = ?').get(ids.user)).toEqual({ role: 'user' });
  });
});

describe('bans', () => {
  it('ends a banned player’s sessions and stops new ones', async () => {
    const s = setup();
    const ids = staff(s);
    const env = authEnv(s);
    const me = (headers: Headers) => sessionUser(env, new Request(`${URL_}/api/me`, { headers }));
    const player = await signIn(s, ids.user);
    expect(await me(player)).toMatchObject({ id: ids.user, role: null, impersonating: false });
    expect(await me(await signIn(s, ids.owner))).toMatchObject({ role: 'owner' });
    await s.auth.api.banUser({ headers: await signIn(s, ids.owner), body: { userId: ids.user } });
    expect(await me(player)).toBeNull();
    await expect(signIn(s, ids.user)).rejects.toThrow(/banned/);
  });

  it('turns a banned player away at Google sign-in', async () => {
    const s = setup();
    const ids = staff(s);
    const google = () => s.auth.api.signInSocial({ body: { provider: 'google', idToken: { token: 'kim' } }, headers: new Headers({ Origin: URL_ }) });
    await google();
    const kim = (s.db.prepare("SELECT id FROM users WHERE email = 'kim@x'").get() as { id: string }).id;
    await s.auth.api.banUser({ headers: await signIn(s, ids.owner), body: { userId: kim } });
    await expect(google()).rejects.toMatchObject({ statusCode: 403, body: { code: 'BANNED_USER' } });
  });
});

describe('impersonation', () => {
  it('swaps to a short session as the player, and back', async () => {
    const s = setup();
    const ids = staff(s);
    const owner = await signIn(s, ids.owner);
    const { headers: set, response } = await s.auth.api.impersonateUser({ headers: owner, body: { userId: ids.user }, returnHeaders: true });
    expect(response.user.id).toBe(ids.user);
    const asUser = cookieHeaders(`${owner.get('Cookie')}; ${cookiesFrom(set).get('Cookie')}`.replace(/^globechan_session=[^;]*; /, ''));
    const session = await s.auth.api.getSession({ headers: asUser });
    expect(session?.user.id).toBe(ids.user);
    expect((session?.session as { impersonatedBy?: string }).impersonatedBy).toBe(ids.owner);
    // What /api/me reports, for the "stop" banner.
    const env = authEnv(s);
    expect(await sessionUser(env, new Request(`${URL_}/api/me`, { headers: asUser }))).toMatchObject({ id: ids.user, role: null, impersonating: true });
    // Reading the session doesn't stretch it to the normal 60 days.
    const row = s.db.prepare('SELECT expires_at FROM sessions WHERE impersonated_by = ?').get(ids.owner) as { expires_at: string };
    expect(Date.parse(row.expires_at) - Date.now()).toBeLessThanOrEqual(IMPERSONATION_SECONDS * 1000);
    // The impersonated player can't use the owner's powers.
    expect(await status(s.auth.api.listUsers({ headers: asUser, query: {} }))).toBe(403);
    const back = await s.auth.api.stopImpersonating({ headers: asUser, returnHeaders: true });
    expect(back.response.user.id).toBe(ids.owner);
    expect(s.db.prepare('SELECT count(*) AS n FROM sessions WHERE impersonated_by IS NOT NULL').get()).toEqual({ n: 0 });
  });
});

describe('country', () => {
  it('accepts two-letter codes only', () => {
    expect(countryCode('DE')).toBe('DE');
    expect(countryCode('XX')).toBeNull();
    expect(countryCode('de')).toBeNull();
    expect(countryCode('DEU')).toBeNull();
    expect(countryCode(null)).toBeNull();
  });

  it('is saved on sign-in from the country header, and updated on the next one', async () => {
    const s = setup();
    const signInFrom = (country?: string) =>
      s.auth.api.signInSocial({
        body: { provider: 'google', idToken: { token: 'kim' } },
        headers: new Headers(country ? { [COUNTRY_HEADER]: country, Origin: URL_ } : { Origin: URL_ }),
      });
    await signInFrom('IN');
    expect(s.db.prepare('SELECT country FROM users').get()).toEqual({ country: 'IN' });
    await signInFrom('JP');
    expect(s.db.prepare('SELECT country FROM users').get()).toEqual({ country: 'JP' });
    // No header (or Cloudflare doesn't know): the last one stays.
    await signInFrom();
    await signInFrom('XX');
    expect(s.db.prepare('SELECT country FROM users').get()).toEqual({ country: 'JP' });
  });

  it('is not changed by an impersonation', async () => {
    const s = setup();
    const ids = staff(s);
    s.db.prepare("UPDATE users SET country = 'BR' WHERE id = ?").run(ids.user);
    const owner = await signIn(s, ids.owner);
    owner.set(COUNTRY_HEADER, 'FR');
    await s.auth.api.impersonateUser({ headers: owner, body: { userId: ids.user } });
    expect(s.db.prepare('SELECT country FROM users WHERE id = ?').get(ids.user)).toEqual({ country: 'BR' });
  });
});


describe('country header', () => {
  it('carries Cloudflare’s country to Better Auth and drops one the browser sent', () => {
    const req = (cf?: { country: string }) => {
      const r = new Request(`${URL_}/api/auth/callback/google`, { headers: { [COUNTRY_HEADER]: 'KP' } });
      if (cf) Object.defineProperty(r, 'cf', { value: cf });
      return r;
    };
    expect(authRequest(req({ country: 'DE' })).headers.get(COUNTRY_HEADER)).toBe('DE');
    expect(authRequest(req()).headers.get(COUNTRY_HEADER)).toBeNull();
    expect(authRequest(req({ country: 'XX' })).headers.get(COUNTRY_HEADER)).toBeNull();
  });
});

describe('worker routes', () => {
  function app(s: Setup) {
    const env: Env = { ...authEnv(s), ASSETS: {} as Env['ASSETS'] };
    return (path: string, headers = new Headers(), body?: unknown) =>
      worker.fetch!(
        new Request(`${URL_}${path}`, {
          method: body === undefined ? 'GET' : 'POST',
          headers: body === undefined ? headers : new Headers([...headers, ['Content-Type', 'application/json']]),
          body: body === undefined ? undefined : JSON.stringify(body),
        }) as never,
        env,
        {} as never
      );
  }

  it('lists users for owners and admins only, newest first, with search and paging', async () => {
    const s = setup();
    const ids = staff(s);
    for (let i = 0; i < 55; i++) {
      s.db.prepare(
        `INSERT INTO users (id, name, email, username, created_at, updated_at) VALUES (?, '', ?, ?, ?, ?)`
      ).run(`n${i}`, `new${i}@mail.test`, `Newbie${i}`, `2026-12-10T00:00:${String(i).padStart(2, '0')}.000Z`, '2026-12-10T00:00:00.000Z');
    }
    s.db.prepare("UPDATE users SET country = 'IN', banned = 1, ban_reason = 'spam' WHERE id = ?").run(ids.other);
    const call = app(s);
    expect((await call('/api/admin/users')).status).toBe(401);
    expect((await call('/api/admin/users', await signIn(s, ids.user))).status).toBe(403);

    const admin = await signIn(s, ids.admin);
    const first = (await (await call('/api/admin/users', admin)).json()) as AdminUsers;
    expect(first.viewer).toBe('admin');
    expect(first.total).toBe(59);
    expect(first.users).toHaveLength(50);
    expect(first.users[0].username).toBe('Newbie54');
    expect(first.next).toBe(50);
    const second = (await (await call('/api/admin/users?offset=50', admin)).json()) as AdminUsers;
    expect(second.users).toHaveLength(9);
    expect(second.next).toBeNull();
    expect(second.users.find((u) => u.id === ids.other)).toMatchObject({ country: 'IN', banned: true, banReason: 'spam', role: null });
    expect(second.users.find((u) => u.id === ids.owner)).toMatchObject({ role: 'owner', banned: false });

    const owner = await signIn(s, ids.owner);
    const byName = (await (await call('/api/admin/users?q=newbie5', owner)).json()) as AdminUsers;
    expect(byName.viewer).toBe('owner');
    expect(byName.users.map((u) => u.username).sort()).toEqual(['Newbie5', 'Newbie50', 'Newbie51', 'Newbie52', 'Newbie53', 'Newbie54']);
    const byEmail = (await (await call(`/api/admin/users?q=${encodeURIComponent('boss@')}`, owner)).json()) as AdminUsers;
    expect(byEmail.users.map((u) => u.id)).toEqual([ids.owner]);
  });

  it('keeps an impersonation read-only', async () => {
    const s = setup();
    const ids = staff(s);
    const pending = addUser(s.db, 'tmp');
    s.db.prepare('UPDATE users SET username = NULL WHERE id = ?').run(pending);
    const owner = await signIn(s, ids.owner);
    const { headers: set } = await s.auth.api.impersonateUser({ headers: owner, body: { userId: pending }, returnHeaders: true });
    const asThem = cookieHeaders(cookiesFrom(set).get('Cookie')!);
    const res = await app(s)('/api/username', asThem, { username: 'owner_picked' });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: expect.stringMatching(/Viewing as/) });
    expect(s.db.prepare('SELECT username FROM users WHERE id = ?').get(pending)).toEqual({ username: null });
  });

  it('opens only the owner actions of the admin plugin', async () => {
    const s = setup();
    const ids = staff(s);
    const call = app(s);
    const owner = await signIn(s, ids.owner);
    owner.set('Origin', URL_);
    for (const path of ['set-role', 'list-users', 'remove-user', 'update-user', 'set-user-password', 'create-user', 'has-permission']) {
      expect((await call(`/api/auth/admin/${path}`, owner, { userId: ids.user, role: 'admin' })).status, path).toBe(404);
    }
    expect((await call('/api/auth/admin/ban-user', owner, { userId: ids.user })).status).toBe(200);
    expect((await call('/api/auth/admin/ban-user', await signIn(s, ids.admin), { userId: ids.other })).status).toBe(403);
  });
});
