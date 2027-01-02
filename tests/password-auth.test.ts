import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAuth } from '../worker/auth';
import worker, { type Env } from '../worker/index';
import { d1, migratedDb, migrateFrom } from './helpers/d1';

const origin = 'https://globechan.test';
const email = 'player@example.test';
const password = 'test password for a globe';
const newPassword = 'new test password for a globe';
const signup = { username: 'Globe_Kid', email, password };

function setup(configured = true) {
  const db = migratedDb();
  const env = {
    DB: d1(db), BETTER_AUTH_URL: origin, BETTER_AUTH_SECRET: 'test-secret-'.repeat(4),
    RESEND_API_KEY: configured ? 're_local_test' : undefined, AUTH_EMAIL_FROM: 'play@mail.example.test',
    GOOGLE_CLIENT_ID: 'mock-google', GOOGLE_CLIENT_SECRET: 'mock-google-secret',
  } as unknown as Env;
  const emails: { to: string[]; text: string; html: string; subject: string }[] = [];
  let rejectMail = false;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    if (url !== 'https://api.resend.com/emails') throw new Error('Unexpected outbound fetch');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer re_local_test');
    const message = JSON.parse(String(init.body));
    expect(message.from).toBe('globechan <play@mail.example.test>');
    emails.push(message);
    return new Response(null, { status: rejectMail ? 502 : 200 });
  }));
  const call = async (route: string, data?: unknown, headers?: HeadersInit): Promise<Response> => {
    const input = new Headers(headers);
    if (!input.has('Origin')) input.set('Origin', origin);
    if (!input.has('Content-Type')) input.set('Content-Type', 'application/json');
    const req = new Request(origin + '/api/' + route, {
      method: data === undefined ? 'GET' : 'POST', body: JSON.stringify(data), headers: input,
    });
    const tasks: Promise<unknown>[] = [];
    const res = await worker.fetch(req as never, env, { waitUntil: (task: Promise<unknown>) => tasks.push(task) } as never);
    await Promise.all(tasks);
    return res as unknown as Response;
  };
  const auth = (action: string, data?: unknown, headers?: HeadersInit) => call('auth/password/' + action, data, headers);
  function token(index = emails.length - 1) {
    const message = emails[index];
    const url = new URL(message.text.match(/https:\/\/\S+/)![0]);
    expect(url.origin).toBe(origin);
    expect(url.search).toBe('');
    expect(message.html).toContain(url.href.replaceAll('&', '&amp;'));
    return new URLSearchParams(url.hash.slice(1)).get('token')!;
  }
  async function oauth(id = 'test-google', address = email) {
    const model = getAuth(env);
    const provider = (await model.$context).socialProviders.find((p) => p.id === 'google')!;
    Object.assign(provider, {
      idToken: { verify: async () => true },
      getUserInfo: async () => ({ user: { id, name: 'Social Player', email: address, emailVerified: true }, data: { id, sub: id } }),
    });
    return model.api.signInSocial({ body: { provider: 'google', idToken: { token: 'mock' } }, asResponse: true });
  }
  return { auth, call, db, emails, env, token, oauth, rejectMail: () => { rejectMail = true; } };
}

function cookie(res: Response) {
  const cookie = res.headers.getSetCookie().find((value) => value.startsWith('__Secure-globechan_session='));
  expect(cookie).toMatch(/HttpOnly/i);
  expect(cookie).toMatch(/SameSite=Lax/i);
  expect(cookie).toMatch(/; Secure/i);
  return cookie!.split(';')[0];
}

afterEach(() => vi.unstubAllGlobals());

describe('password accounts through the Worker', () => {
  it('reserves a name privately and verifies once before granting access', async () => {
    const { auth, call, db, emails, oauth, token } = setup();
    expect((await auth('sign-up', { ...signup, avatarId: '/avatars/beanie.webp' })).status).toBe(400);
    const opened = await auth('sign-up', { ...signup, avatarId: 'beanie', username: ' Globe_Kid ', email: 'Player@Example.test ', role: 'owner', callbackURL: 'https://other.test' });
    expect(opened.status).toBe(200);
    expect(await opened.json()).toEqual({ ok: true });
    expect(opened.headers.getSetCookie()).toEqual([]);
    expect(db.prepare('SELECT username,pending_username,role,email_verified FROM users').get()).toEqual({
      username: null, pending_username: 'Globe_Kid', role: 'user', email_verified: 0,
    });
    expect((db.prepare('SELECT password FROM accounts').get() as { password: string }).password).not.toBe(password);
    expect(emails.map((m) => m.to)).toEqual([[email]]);
    expect((await call('profile/Globe_Kid')).status).toBe(404);
    expect((await call('friends')).status).toBe(401);
    expect((await auth('sign-up', { ...signup, username: 'globe_kid', email: 'second@example.test' })).status).toBe(409);
    for (const login of [email, 'gLoBe_KiD']) {
      const denied = await auth('sign-in', { login, password });
      expect(denied.status).toBe(403);
      expect(await denied.json()).toMatchObject({ code: 'EMAIL_NOT_VERIFIED' });
      expect(denied.headers.getSetCookie()).toEqual([]);
    }
    expect((await oauth()).ok).toBe(false);
    expect((await auth('forgot', { email })).status).toBe(200);
    expect(emails).toHaveLength(1);
    expect((await auth('verify', { email, token: token(), password: newPassword })).status).toBe(400);
    expect((await auth('verify', { email, token: '0'.repeat(32), password })).status).toBe(400);
    const firstToken = token();
    const attempts = await Promise.all([1, 2].map(() => auth('verify', { email, token: firstToken, password })));
    expect(attempts.map((r) => r.status).sort()).toEqual([200, 400]);
    const session = cookie(attempts.find((r) => r.ok)!);
    expect(await (await call('me', undefined, { Cookie: session })).json()).toMatchObject({ username: 'Globe_Kid', avatar: '/avatars/beanie.webp' });
    expect((await call('friends', undefined, { Cookie: session })).status).toBe(200);
    expect(await (await call('profile/Globe_Kid')).json()).toMatchObject({ avatar: '/avatars/beanie.webp' });
    expect((await auth('verify', { email, token: firstToken, password })).status).toBe(400);
    for (const login of [' PLAYER@example.test ', 'globe_kid']) expect(cookie(await auth('sign-in', { login, password }))).toBeTruthy();
    expect((await oauth()).ok).toBe(true);
    expect(db.prepare('SELECT count(*) AS total FROM users').get()).toEqual({ total: 1 });
    expect(await (await call('avatar-options', undefined, { Cookie: session })).json()).toMatchObject({ password: true });
  });

  it('throttles resend for known and unknown addresses and replaces an expired link', async () => {
    const { auth, db, emails, token } = setup();
    await auth('sign-up', signup);
    const expired = token();
    db.exec("UPDATE verifications SET expires_at = '2000-01-01T00:00:00.000Z'");
    expect((await auth('verify', { email, token: expired, password })).status).toBe(400);
    for (const address of [email, 'unknown@example.test']) {
      expect(await (await auth('resend', { email: address })).json()).toEqual({ ok: true });
      expect((await auth('resend', { email: address.toUpperCase() })).status).toBe(429);
    }
    expect(emails).toHaveLength(2);
    expect(token()).not.toBe(expired);
    expect((await auth('verify', { email, token: token(), password })).status).toBe(200);
  });

  it('allows signing in and completing verification after the shared email allowance is exhausted', async () => {
    const { auth, call, env, token } = setup();
    const headers = { 'CF-Connecting-IP': '192.0.2.1' };
    const spent = new Set<string>();
    const limit = vi.fn(async ({ key }: { key: string }) => {
      const success = !spent.has(key);
      spent.add(key);
      return { success };
    });
    env.AUTH_LIMITER = { limit };
    expect((await auth('sign-up', signup, headers)).status).toBe(200);
    expect((await auth('forgot', { email }, headers)).status).toBe(429);
    expect((await auth('sign-in', { login: email, password }, headers)).status).toBe(403);
    expect((await auth('sign-in', { login: email, password }, headers)).status).toBe(429);
    const session = cookie(await auth('verify', { email, token: token(), password }, headers));
    limit.mockClear();
    expect((await call('auth/sign-out', {}, { ...headers, Cookie: session })).status).toBe(200);
    expect(limit).not.toHaveBeenCalled();
  });

  it('keeps social callbacks separate from sign-in starts and leaves stop-impersonating exempt', async () => {
    const { call, env } = setup();
    const headers = { 'CF-Connecting-IP': '192.0.2.1' };
    const limit = vi.fn(async ({ key }: { key: string }) => ({ success: key.startsWith('social-callback:') }));
    env.AUTH_LIMITER = { limit };
    expect((await call('auth/sign-in/social', { provider: 'google' }, headers)).status).toBe(429);
    expect((await call('auth/callback/google', undefined, headers)).status).toBe(302);
    limit.mockClear();
    expect((await call('auth/admin/stop-impersonating', {}, headers)).status).toBe(401);
    expect(limit).not.toHaveBeenCalled();
  });

  it('uses single-use reset links and revokes previous sessions', async () => {
    const { auth, call, db, token } = setup();
    await auth('sign-up', signup);
    const session = cookie(await auth('verify', { email, token: token(), password }));
    await auth('forgot', { email, redirectTo: 'https://other.test/' });
    const expired = token();
    db.exec("UPDATE verifications SET expires_at = '2000-01-01T00:00:00.000Z'; DELETE FROM auth_email_limits");
    expect((await auth('reset', { token: expired, password: newPassword })).status).toBe(400);
    await auth('forgot', { email });
    const valid = token();
    expect((await auth('reset', { token: 'x'.repeat(24), password: newPassword })).status).toBe(400);
    expect((await auth('reset', { token: valid, password: 'short' })).status).toBe(400);
    expect((await auth('reset', { token: valid, password: newPassword })).status).toBe(200);
    expect((await auth('reset', { token: valid, password })).status).toBe(400);
    expect(await (await call('me', undefined, { Cookie: session })).json()).toBeNull();
    expect((await auth('sign-in', { login: email, password })).status).toBe(401);
    expect(cookie(await auth('sign-in', { login: 'Globe_Kid', password: newPassword }))).toBeTruthy();
  });

  it('does not add passwords, send email or reveal an existing social account by its address', async () => {
    const { auth, db, emails, oauth } = setup();
    expect((await oauth()).ok).toBe(true);
    expect(await (await auth('sign-up', signup)).json()).toEqual({ ok: true });
    expect(await (await auth('forgot', { email })).json()).toEqual({ ok: true });
    expect(await (await auth('resend', { email })).json()).toEqual({ ok: true });
    expect((await auth('sign-in', { login: email, password })).status).toBe(401);
    expect((await auth('sign-in', { login: 'missing@example.test', password })).status).toBe(401);
    expect(emails).toEqual([]);
    expect(db.prepare('SELECT provider_id,pending_username FROM accounts JOIN users ON users.id=accounts.user_id').all())
      .toEqual([{ provider_id: 'google', pending_username: null }]);
  });

  it('keeps owner impersonation from starting a session for an unverified password account', async () => {
    const { auth, call, db, oauth } = setup();
    await auth('sign-up', signup);
    const owner = cookie(await oauth('owner-google', 'owner@example.test'));
    db.prepare("UPDATE users SET role = 'owner' WHERE email = 'owner@example.test'").run();
    const { id } = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: string };
    const res = await call('auth/admin/impersonate-user', { userId: id }, { Cookie: owner });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ code: 'EMAIL_NOT_VERIFIED' });
    expect(db.prepare('SELECT count(*) AS total FROM sessions WHERE user_id = ?').get(id)).toEqual({ total: 0 });
  });

  it('leaves social available with mail disabled and closes raw or cross-site routes', async () => {
    const { auth, call, emails, oauth } = setup(false);
    expect(await (await auth('status')).json()).toEqual({ mail: false });
    expect((await auth('sign-up', signup)).status).toBe(503);
    expect((await auth('resend', { email })).status).toBe(503);
    expect((await auth('forgot', { email })).status).toBe(503);
    expect((await auth('sign-in', { login: email, password }, { Origin: 'https://other.test' })).status).toBe(403);
    expect((await auth('sign-in', { login: email, password }, { 'Sec-Fetch-Site': 'cross-site' })).status).toBe(403);
    expect((await auth('sign-in', { login: email, password }, { 'Content-Type': 'text/plain' })).status).toBe(415);
    for (const route of ['sign-up/email', 'request-password-reset', 'reset-password', 'email-otp/verify-email', 'sign-in/email-otp', 'set-password']) {
      expect((await call('auth/' + route, signup)).status).toBe(404);
    }
    expect((await call('auth/verify-email?token=invalid')).status).toBe(404);
    expect(emails).toEqual([]);
    expect((await oauth()).ok).toBe(true);
  });

  it('returns the same acknowledgement when the mail provider rejects delivery', async () => {
    const { auth, db, rejectMail } = setup();
    rejectMail();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(await (await auth('sign-up', signup)).json()).toEqual({ ok: true });
      expect(db.prepare('SELECT email_verified FROM users').get()).toEqual({ email_verified: 0 });
      expect(log).toHaveBeenCalledWith('Resend rejected an account email', 502);
    } finally {
      log.mockRestore();
    }
  });
});

it('adds pending reservations without changing an existing account, session or run owner', () => {
  const db = migratedDb('0012');
  const now = new Date().toISOString();
  db.exec(`INSERT INTO users (id,name,email,username,email_verified,created_at,updated_at) VALUES ('p','Player','p@example.test','Globe_Kid',1,'${now}','${now}');
    INSERT INTO accounts (id,user_id,account_id,provider_id,created_at,updated_at) VALUES ('a','p','google-id','google','${now}','${now}');
    INSERT INTO sessions (id,token,user_id,expires_at,created_at,updated_at) VALUES ('s','existing-token','p','${now}','${now}','${now}');
    INSERT INTO blitz (id,user_id,quiz,started_at,total) VALUES ('r','p','europe',0,45);`);
  migrateFrom(db, '0012');
  expect(db.prepare('SELECT id, username, pending_username FROM users').get()).toEqual({ id: 'p', username: 'Globe_Kid', pending_username: null });
  expect(db.prepare('SELECT account_id, user_id FROM accounts').get()).toEqual({ account_id: 'google-id', user_id: 'p' });
  expect(db.prepare('SELECT token, user_id FROM sessions').get()).toEqual({ token: 'existing-token', user_id: 'p' });
  expect(db.prepare('SELECT user_id FROM blitz').get()).toEqual({ user_id: 'p' });
  expect(() => db.exec("INSERT INTO users (id,name,email,pending_username,created_at,updated_at) VALUES ('new','','other@example.test','globe_kid','','')")).toThrow(/UNIQUE/);
});
