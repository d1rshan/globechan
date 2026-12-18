/**
 * Accounts: Google sign-in through Better Auth, on D1. Google is the only way in for now;
 * the users/accounts split (migrations/0002) leaves room for more providers.
 *
 * A Google sign-in creates a user with no username. They pick one with POST /api/username
 * and only count as signed in after that (`currentUser` returns null until then).
 *
 * Only a few Better Auth routes are reachable (see AUTH_ROUTES in index.ts), so endpoints
 * like update-user can't be used to change a name or avatar.
 */
import { betterAuth, type BetterAuthOptions } from 'better-auth';

export interface AuthEnv {
  DB: D1Database;
  BETTER_AUTH_URL: string;
  BETTER_AUTH_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
}

export const SESSION_COOKIE = 'globechan_session';
export const SESSION_DAYS = 60;
export const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/;

/** Better Auth's options. `database` is D1 in the Worker; tests pass a node:sqlite database. */
export function authOptions(env: Omit<AuthEnv, 'DB'> & { DB: unknown }) {
  const noTokens = <T extends Record<string, unknown>>(a: T) => ({
    data: { ...a, accessToken: null, refreshToken: null, idToken: null },
  });
  return {
    database: env.DB as D1Database,
    baseURL: env.BETTER_AUTH_URL,
    basePath: '/api/auth',
    secret: env.BETTER_AUTH_SECRET,
    telemetry: { enabled: false },
    socialProviders: {
      google: {
        clientId: env.GOOGLE_CLIENT_ID ?? '',
        clientSecret: env.GOOGLE_CLIENT_SECRET ?? '',
        prompt: 'select_account',
        // Keeps the avatar current when the Google picture changes.
        overrideUserInfoOnSignIn: true,
      },
    },
    user: {
      modelName: 'users',
      fields: { emailVerified: 'email_verified', createdAt: 'created_at', updatedAt: 'updated_at' },
      additionalFields: {
        // Set only by POST /api/username, never by sign-in or update-user.
        username: { type: 'string', required: false, input: false, unique: true },
      },
    },
    session: {
      modelName: 'sessions',
      expiresIn: SESSION_DAYS * 86400,
      updateAge: 86400,
      fields: {
        expiresAt: 'expires_at',
        ipAddress: 'ip_address',
        userAgent: 'user_agent',
        userId: 'user_id',
        createdAt: 'created_at',
        updatedAt: 'updated_at',
      },
    },
    account: {
      modelName: 'accounts',
      fields: {
        accountId: 'account_id',
        providerId: 'provider_id',
        userId: 'user_id',
        accessToken: 'access_token',
        refreshToken: 'refresh_token',
        idToken: 'id_token',
        accessTokenExpiresAt: 'access_token_expires_at',
        refreshTokenExpiresAt: 'refresh_token_expires_at',
        createdAt: 'created_at',
        updatedAt: 'updated_at',
      },
    },
    verification: {
      modelName: 'verifications',
      fields: { expiresAt: 'expires_at', createdAt: 'created_at', updatedAt: 'updated_at' },
    },
    // We only need who someone is, not access to their Google account.
    databaseHooks: {
      account: {
        create: { before: async (a) => noTokens(a) },
        update: { before: async (a) => noTokens(a) },
      },
    },
    // Better Auth's own limiter keeps counts in memory, per isolate; the Worker uses
    // Cloudflare's AUTH_LIMITER instead.
    rateLimit: { enabled: false },
    // OAuth failures without a usable errorCallbackURL (e.g. a stale state) land on the home
    // page with ?error=…, where account.ts explains, instead of Better Auth's error page.
    onAPIError: { errorURL: '/' },
    advanced: {
      cookiePrefix: 'globechan',
      // Secure + `__Secure-` prefix whenever BETTER_AUTH_URL is https (production).
      cookies: { session_token: { name: SESSION_COOKIE } },
      defaultCookieAttributes: { httpOnly: true, sameSite: 'lax', path: '/' },
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
    },
  } satisfies BetterAuthOptions;
}

function createAuth(env: AuthEnv) {
  // Without a secret Better Auth falls back to a public default, which would let anyone
  // forge session cookies.
  if (!env.BETTER_AUTH_SECRET || env.BETTER_AUTH_SECRET.length < 32) {
    throw new Error('BETTER_AUTH_SECRET is missing or shorter than 32 characters');
  }
  return betterAuth(authOptions(env));
}

export type Auth = ReturnType<typeof createAuth>;

// One instance per isolate: env is the same object for every request it handles.
const instances = new WeakMap<AuthEnv, Auth>();
export function getAuth(env: AuthEnv): Auth {
  let auth = instances.get(env);
  if (!auth) instances.set(env, (auth = createAuth(env)));
  return auth;
}

export interface SessionUser {
  id: string;
  username: string | null;
  image: string | null;
}

/** Whether the request carries a session cookie (`__Secure-` prefixed on https). */
export function hasSessionCookie(req: Request): boolean {
  const names = [SESSION_COOKIE, `__Secure-${SESSION_COOKIE}`];
  return (req.headers.get('Cookie') ?? '').split(';').some((part) => {
    const eq = part.indexOf('=');
    return eq > 0 && names.includes(part.slice(0, eq).trim());
  });
}

/** The session's user, signed in or still picking a username. Set-Cookie headers from a session refresh land in `out`. */
export async function sessionUser(env: AuthEnv, req: Request, out?: Headers): Promise<SessionUser | null> {
  // Guests skip Better Auth entirely, so a missing or bad secret can't break blitz or the
  // leaderboard for them; signed-in requests still fail loudly.
  if (!hasSessionCookie(req)) return null;
  const { headers, response } = await getAuth(env).api.getSession({ headers: req.headers, returnHeaders: true });
  if (out) for (const c of headers.getSetCookie()) out.append('Set-Cookie', c);
  if (!response) return null;
  const u = response.user as typeof response.user & { username?: string | null };
  return { id: u.id, username: u.username ?? null, image: u.image ?? null };
}

/** Only https avatars go out (they come from Google, but be strict about what reaches an <img>). */
export function safeAvatar(url: string | null | undefined): string | null {
  return url && /^https:\/\/[^\s"'<>]+$/.test(url) ? url : null;
}
