import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '../src/lib/password-auth';
import { builtInChoice } from './avatars';
import { mailConfig } from './auth-mail';
import { authRequest, getAuth, USERNAME_RE, type AuthEnv } from './auth';
import { body, HttpError, json, limit, type RateLimiter } from './http';

export const PASSWORD_PREFIX = '/api/auth/password/';
const actions = ['sign-in', 'sign-up', 'resend', 'verify', 'forgot', 'reset'] as const;
const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;
const INVALID_LOGIN = 'That email, username or password didn’t match.';
const INVALID_VERIFY = 'That verification link or password didn’t match. Try again or request a new link.';
const INVALID_RESET = 'That reset link is invalid or has expired. Request a new one.';

type CredentialsEnv = AuthEnv & { AUTH_LIMITER?: RateLimiter };

function emailValue(value: unknown): string {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (email.length > 254 || !EMAIL_RE.test(email)) throw new HttpError(400, 'Enter a valid email address.');
  return email;
}

function passwordValue(value: unknown, creating = false): string {
  const min = creating ? MIN_PASSWORD_LENGTH : 1;
  if (typeof value !== 'string' || value.length < min || value.length > MAX_PASSWORD_LENGTH) {
    throw new HttpError(400, creating ? `Use ${min}–${MAX_PASSWORD_LENGTH} characters for your password.` : INVALID_LOGIN);
  }
  return value;
}

export function usernameTaken(db: D1Database, username: string) {
  return db.prepare('SELECT 1 FROM users WHERE coalesce(username, pending_username) = ? COLLATE NOCASE').bind(username).first();
}

async function throttleEmail(db: D1Database, email: string, purpose: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${purpose}:${email}`));
  const key = btoa(String.fromCharCode(...new Uint8Array(digest)));
  const now = Date.now();
  const accepted = await db.prepare(`INSERT INTO auth_email_limits (recipient, retry_at) VALUES (?, ?)
    ON CONFLICT(recipient) DO UPDATE SET retry_at = excluded.retry_at WHERE retry_at <= ? RETURNING retry_at`)
    .bind(key, now + 60_000, now).first();
  if (!accepted) throw new HttpError(429, 'Wait a minute before asking for another email.');
}

interface PasswordAccount {
  id: string;
  pending_username: string | null;
  email_verified: number;
  password: string;
}

function passwordAccount(db: D1Database, email: string) {
  return db.prepare(`SELECT u.id, u.pending_username, u.email_verified, a.password FROM users u
    JOIN accounts a ON a.user_id = u.id AND a.provider_id = 'credential' AND a.password IS NOT NULL
    WHERE u.email = ?`).bind(email).first<PasswordAccount>();
}

function signedIn(res: Response): Response {
  const headers = new Headers();
  for (const cookie of res.headers.getSetCookie()) headers.append('Set-Cookie', cookie);
  return json({ ok: true }, 200, headers);
}

/** The public facade fixes the allowed Better Auth operations, fields and destinations. */
export async function credentials(req: Request, env: CredentialsEnv, action: string, ctx?: ExecutionContext): Promise<Response> {
  const mail = Boolean(mailConfig(env));
  if (action === 'status' && req.method === 'GET') return json({ mail });
  if (req.method !== 'POST' || !actions.some((allowed) => allowed === action)) throw new HttpError(404, 'Not found');
  const origin = req.headers.get('Origin');
  if (origin && origin !== new URL(env.BETTER_AUTH_URL).origin) throw new HttpError(403, 'Forbidden');
  const sendsEmail = ['sign-up', 'resend', 'forgot'].includes(action);
  if (!mail && sendsEmail) throw new HttpError(503, 'Account emails are temporarily unavailable.');
  // Requests that can send an email share a budget so they can't exhaust password sign-in or link completion.
  const bucket = sendsEmail ? 'password-email' : action === 'sign-in' ? 'password-sign-in' : 'password-complete';
  await limit(env.AUTH_LIMITER, req, bucket);

  const withCountry = authRequest(req);
  const headers = new Headers(withCountry.headers);
  headers.delete('Content-Length');
  const input = (await body<Record<string, unknown> | null>(withCountry)) ?? {};
  const waitUntil = (promise: Promise<unknown>) => ctx?.waitUntil(promise);
  const call = (path: string, data: Record<string, unknown>, options?: { activation?: { id: string; username: string }; signupAvatar?: string }) => {
    const auth = getAuth(env, { waitUntil, ...options });
    return auth.handler(new Request(new URL(`/api/auth/${path}`, req.url), {
      method: 'POST',
      headers,
      body: JSON.stringify(data),
    }));
  };

  if (action === 'sign-in') {
    const password = passwordValue(input.password);
    const login = typeof input.login === 'string' ? input.login.trim() : '';
    let email: string | undefined;
    if (login.includes('@')) email = emailValue(login);
    else if (USERNAME_RE.test(login)) {
      const user = await env.DB.prepare('SELECT email FROM users WHERE coalesce(username, pending_username) = ? COLLATE NOCASE')
        .bind(login).first<{ email: string }>();
      email = user?.email;
    }
    if (!email) {
      const { password: verifier } = await getAuth(env).$context;
      await verifier.hash(password);
      throw new HttpError(401, INVALID_LOGIN);
    }
    const res = await call('sign-in/email', { email, password });
    if (res.ok) return signedIn(res);
    const { code } = await res.json<{ code?: string }>().catch(() => ({} as { code?: string }));
    if (res.status >= 500) throw new HttpError(503, 'Couldn’t sign in right now. Try again.');
    if (code === 'EMAIL_NOT_VERIFIED') return json({ code, error: 'Verify your email before signing in.' }, 403);
    if (code === 'BANNED_USER') throw new HttpError(403, 'This account is banned.');
    throw new HttpError(401, INVALID_LOGIN);
  }

  if (action === 'reset') {
    const password = passwordValue(input.password, true);
    if (typeof input.token !== 'string' || !/^[A-Za-z0-9]{24}$/.test(input.token)) throw new HttpError(400, INVALID_RESET);
    const res = await call('reset-password', { token: input.token, newPassword: password });
    if (!res.ok) throw res.status >= 500 ? new HttpError(503, 'Couldn’t reset the password. Try again or request a new link.') : new HttpError(400, INVALID_RESET);
    return json({ ok: true });
  }

  const email = emailValue(input.email);
  if (action === 'sign-up') {
    const username = typeof input.username === 'string' ? input.username.trim() : '';
    if (!USERNAME_RE.test(username)) throw new HttpError(400, 'Use 3–20 letters, numbers or _ for your username.');
    const password = passwordValue(input.password, true);
    const signupAvatar = input.avatarId === undefined ? undefined : builtInChoice(input.avatarId);
    if (await usernameTaken(env.DB, username)) throw new HttpError(409, 'That username is taken.');
    const res = await call('sign-up/email', { name: username, pendingUsername: username, email, password }, { signupAvatar });
    if (!res.ok) {
      if (await usernameTaken(env.DB, username)) throw new HttpError(409, 'That username is taken.');
      // A concurrent signup can win the unique email constraint after Better Auth's lookup.
      if (res.status !== 422 || !await env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(email).first()) {
        throw new HttpError(503, 'Couldn’t finish signup. Try again or ask for a new verification email.');
      }
    }
    return json({ ok: true });
  }

  if (action === 'verify') {
    const { token } = input;
    const password = passwordValue(input.password);
    if (typeof token !== 'string' || !/^\d{32}$/.test(token)) throw new HttpError(400, INVALID_VERIFY);
    const user = await passwordAccount(env.DB, email);
    // An unsolicited link can't activate a password another person chose for this mailbox.
    const { password: verifier } = await getAuth(env).$context;
    if (!user?.pending_username || user.email_verified || !await verifier.verify({ hash: user.password, password })) {
      throw new HttpError(400, INVALID_VERIFY);
    }
    const res = await call('email-otp/verify-email', { email, otp: token }, { activation: { id: user.id, username: user.pending_username } });
    if (!res.ok) throw res.status >= 500 ? new HttpError(503, 'Couldn’t verify your email. Try again or request a new link.') : new HttpError(400, INVALID_VERIFY);
    return signedIn(res);
  }

  await throttleEmail(env.DB, email, action);
  const user = await passwordAccount(env.DB, email);
  if (action === 'resend' && user?.pending_username && !user.email_verified) {
    await call('email-otp/send-verification-otp', { email, type: 'email-verification' });
  }
  // Better Auth can add a password during reset. Limit recovery to verified password accounts.
  if (action === 'forgot' && user?.email_verified) await call('request-password-reset', { email });
  return json({ ok: true });
}
