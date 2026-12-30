/**
 * Accounts: social and password sign-in through Better Auth on D1.
 * Each linked account holds a private avatar option, separate from the public image.
 *
 * A first sign-in creates a user with no username. They pick one with POST /api/username
 * and only count as signed in after that (`currentUser` returns null until then).
 *
 * Only a few Better Auth routes are reachable (see AUTH_ROUTES in index.ts), so endpoints
 * like update-user can't be used to change a name or avatar.
 *
 * Roles (docs/admin.md) come from Better Auth's admin plugin with our own access control:
 * owner > admin > user. They are set by hand in D1, never through the API.
 */
import { betterAuth, type BetterAuthOptions } from 'better-auth';
import { APIError, createAuthMiddleware, getSessionFromCtx } from 'better-auth/api';
import { admin } from 'better-auth/plugins/admin';
import { emailOTP } from 'better-auth/plugins/email-otp';
import { createAccessControl } from 'better-auth/plugins/access';
import { defaultStatements } from 'better-auth/plugins/admin/access';
import type { StaffRole } from '../src/lib/api-types';
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '../src/lib/password-auth';
import { authMailLink, mailConfig, RESET_MINUTES, sendAuthMail, VERIFY_MINUTES, type MailEnv } from './auth-mail';

export interface AuthEnv extends MailEnv {
  DB: D1Database;
  BETTER_AUTH_URL: string;
  BETTER_AUTH_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  DISCORD_CLIENT_ID?: string;
  DISCORD_CLIENT_SECRET?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
}

interface PasswordRequest {
  waitUntil: (promise: Promise<unknown>) => void;
  activation?: { id: string; username: string };
}

export const SESSION_COOKIE = 'globechan_session';
export const SESSION_DAYS = 60;
export const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/;

/**
 * The Worker copies Cloudflare's `request.cf.country` into this header on every request it
 * hands to Better Auth (and drops any copy the browser sent), for `rememberCountry`.
 */
export const COUNTRY_HEADER = 'x-globechan-country';

/**
 * Roles with powers, highest first. Everyone else is `user`. Only these can open the admin
 * dashboard; the admin plugin also refuses to impersonate them, and `protectStaff` to ban them.
 */
export const STAFF_ROLES: readonly StaffRole[] = ['owner', 'admin'];

/** The highest staff role in a Better Auth role string (it may hold several, comma-separated), or null. */
export function staffRole(role: string | null | undefined): StaffRole | null {
  const roles = (role ?? '').split(',').map((r) => r.trim());
  return STAFF_ROLES.find((r) => roles.includes(r)) ?? null;
}

// What each role may do through the admin plugin's own endpoints, which check it on the server.
// No role has set-role, update, delete or the session actions, so even an owner can't change
// roles or accounts through the API; and no one has impersonate-admins.
const ac = createAccessControl(defaultStatements);
export const ROLES = {
  owner: ac.newRole({ user: ['list', 'ban', 'impersonate'], session: [] }),
  admin: ac.newRole({ user: ['list'], session: [] }),
  user: ac.newRole({ user: [], session: [] }),
};

/** An impersonation session lasts an hour (the admin plugin's default, set here so it's explicit). */
export const IMPERSONATION_SECONDS = 3600;

/** Whether a Better Auth role string grants an action on users, as the admin plugin decides it. */
function canDo(role: string | null | undefined, action: 'ban' | 'impersonate'): boolean {
  return (role || 'user').split(',').some((r) => ROLES[r.trim() as keyof typeof ROLES]?.authorize({ user: [action] }).success);
}

/**
 * The admin plugin doesn't stop anyone banning an owner or admin; this does, inside Better Auth.
 * It only looks at the target for callers allowed to ban, so nobody else learns who's staff.
 */
const protectStaff = createAuthMiddleware(async (ctx) => {
  const action = ctx.path === '/admin/ban-user' ? 'ban' : ctx.path === '/admin/impersonate-user' ? 'impersonate' : null;
  if (!action) return;
  const caller = await getSessionFromCtx(ctx);
  if (!canDo((caller?.user as { role?: string | null } | undefined)?.role, action)) return; // the plugin refuses them
  const id = (ctx.body as { userId?: unknown } | undefined)?.userId;
  const target = (id == null ? null : await ctx.context.internalAdapter.findUserById(String(id))) as
    { role?: string | null; pendingUsername?: string | null } | null;
  if (action === 'ban' && staffRole(target?.role)) {
    throw APIError.from('FORBIDDEN', { message: 'Owners and admins can’t be banned', code: 'CANNOT_BAN_STAFF' });
  }
  if (action === 'impersonate' && target?.pendingUsername) {
    throw APIError.from('FORBIDDEN', { message: 'This account is awaiting email verification', code: 'EMAIL_NOT_VERIFIED' });
  }
});

/** A two-letter country code, or null for anything else (Cloudflare's XX = unknown). */
export function countryCode(value: string | null | undefined): string | null {
  return value && /^[A-Z]{2}$/.test(value) && value !== 'XX' ? value : null;
}

/**
 * The request to hand Better Auth: the same, plus the country Cloudflare places it in
 * (`request.cf.country`), which rememberCountry saves at sign-in. A copy sent by the browser
 * is dropped, so it can't be faked.
 */
export function authRequest(req: Request): Request {
  const headers = new Headers(req.headers);
  headers.delete(COUNTRY_HEADER);
  const country = countryCode((req as { cf?: { country?: unknown } }).cf?.country as string | undefined);
  if (country) headers.set(COUNTRY_HEADER, country);
  return new Request(req, { headers });
}

/**
 * After a sign-in creates a session, saves the country it came from (COUNTRY_HEADER) as the
 * user's `country`. Impersonation sessions are skipped: that's the owner's country, not theirs.
 */
export async function rememberCountry(
  session: { userId: string; impersonatedBy?: unknown },
  ctx: { headers?: Headers; context: { internalAdapter: { updateUser(id: string, data: Record<string, unknown>): Promise<unknown> } } } | null
): Promise<void> {
  if (!ctx || session.impersonatedBy) return;
  const country = countryCode(ctx.headers?.get(COUNTRY_HEADER));
  if (!country) return;
  try {
    await ctx.context.internalAdapter.updateUser(session.userId, { country });
  } catch (e) {
    // Never fail a sign-in over this.
    console.error('rememberCountry', e);
  }
}

/** Better Auth's options. `database` is D1 in the Worker; tests pass a node:sqlite database. */
export function authOptions(env: Omit<AuthEnv, 'DB'> & { DB: unknown }, passwordRequest?: PasswordRequest) {
  const mail = mailConfig(env);
  const activation = passwordRequest?.activation;
  function send(email: string, kind: 'verify' | 'reset', token: string) {
    if (!mail) return;
    const link = authMailLink(env.BETTER_AUTH_URL, kind, token, kind === 'verify' ? email : undefined);
    const delivery = sendAuthMail(mail, email, kind, link);
    passwordRequest?.waitUntil(delivery);
    return passwordRequest ? undefined : delivery;
  }
  const getAccountFields = (_tokens: unknown, user: { image?: string | null }) => ({
    avatar: safeAvatar(user.image),
  });
  const noTokens = <T extends Record<string, unknown>>(a: T) => ({
    data: { ...a, accessToken: null, refreshToken: null, idToken: null },
  });
  return {
    database: env.DB as D1Database,
    baseURL: env.BETTER_AUTH_URL,
    basePath: '/api/auth',
    secret: env.BETTER_AUTH_SECRET,
    telemetry: { enabled: false },
    emailAndPassword: {
      enabled: true,
      disableSignUp: !mail,
      requireEmailVerification: true,
      autoSignIn: false,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      maxPasswordLength: MAX_PASSWORD_LENGTH,
      resetPasswordTokenExpiresIn: RESET_MINUTES * 60,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: mail ? async ({ user, token }) => send(user.email, 'reset', token) : undefined,
    },
    emailVerification: {
      sendOnSignIn: false,
      autoSignInAfterVerification: Boolean(activation),
      async beforeEmailVerification(user) {
        if (!activation || user.id !== activation.id || user.emailVerified) {
          throw APIError.from('BAD_REQUEST', { code: 'INVALID_OTP', message: 'Invalid verification link' });
        }
      },
    },
    socialProviders: {
      google: {
        clientId: env.GOOGLE_CLIENT_ID ?? '',
        clientSecret: env.GOOGLE_CLIENT_SECRET ?? '',
        prompt: 'select_account',
        getAccountFields,
      },
      discord: {
        clientId: env.DISCORD_CLIENT_ID ?? '',
        clientSecret: env.DISCORD_CLIENT_SECRET ?? '',
        getAccountFields,
      },
      github: {
        clientId: env.GITHUB_CLIENT_ID ?? '',
        clientSecret: env.GITHUB_CLIENT_SECRET ?? '',
        getAccountFields,
      },
    },
    user: {
      modelName: 'users',
      validateUserInfo({ user, source }) {
        if (source.method === 'oauth' && user.emailVerified !== true) return { error: 'email_not_verified' };
      },
      fields: { emailVerified: 'email_verified', createdAt: 'created_at', updatedAt: 'updated_at' },
      additionalFields: {
        // Set by the social username picker or when a password account verifies.
        username: { type: 'string', required: false, input: false, unique: true },
        // Only the Worker's validated signup route passes this input to Better Auth.
        pendingUsername: { type: 'string', fieldName: 'pending_username', required: false, returned: false },
        // Country at the last sign-in (rememberCountry); only staff see it (docs/admin.md).
        country: { type: 'string', required: false, input: false },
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
      accountLinking: {
        enabled: true,
        requireLocalEmailVerified: true,
        trustedProviders: [],
        allowDifferentEmails: false,
        updateUserInfoOnLink: false,
      },
      additionalFields: { avatar: { type: 'string', required: false, returned: false } },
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
      storeIdentifier: { default: 'plain', overrides: { 'reset-password:': 'hashed' } },
    },
    // We only need who someone is, not access to their provider account.
    databaseHooks: {
      user: {
        // Public image is opt-in at username selection, never copied on sign-in.
        create: { before: async (user) => ({ data: { ...user, image: null } }) },
        update: {
          async before(user, ctx) {
            if (activation && ctx?.path === '/email-otp/verify-email') {
              return { data: { ...user, username: activation.username, pendingUsername: null } };
            }
          },
        },
      },
      account: {
        create: { before: async (a) => noTokens(a) },
        update: { before: async (a) => noTokens(a) },
      },
      session: {
        create: { after: async (session, ctx) => rememberCountry(session, ctx) },
      },
    },
    hooks: { before: protectStaff },
    plugins: [
      emailOTP({
        overrideDefaultEmailVerification: true,
        disableSignUp: true,
        expiresIn: VERIFY_MINUTES * 60,
        otpLength: 32,
        storeOTP: 'hashed',
        async sendVerificationOTP({ email, otp, type }) {
          if (type === 'email-verification') await send(email, 'verify', otp);
        },
      }),
      admin({
        ac,
        roles: ROLES,
        defaultRole: 'user',
        adminRoles: [...STAFF_ROLES],
        impersonationSessionDuration: IMPERSONATION_SECONDS,
        bannedUserMessage: 'This account is banned',
        schema: {
          user: { fields: { banReason: 'ban_reason', banExpires: 'ban_expires' } },
          session: { fields: { impersonatedBy: 'impersonated_by' } },
        },
      }),
    ],
    // Better Auth's own limiter keeps counts in memory, per isolate; the Worker uses
    // Cloudflare's AUTH_LIMITER instead.
    rateLimit: { enabled: false },
    // OAuth failures without a usable errorCallbackURL (e.g. a stale state) land on the home
    // page with ?error=…, where account.ts explains, instead of Better Auth's error page.
    onAPIError: { errorURL: '/' },
    // Better Auth logs existing-email signup attempts at info level.
    logger: passwordRequest ? { level: 'error' } : undefined,
    advanced: {
      cookiePrefix: 'globechan',
      // Secure + `__Secure-` prefix whenever BETTER_AUTH_URL is https (production).
      cookies: { session_token: { name: SESSION_COOKIE } },
      defaultCookieAttributes: { httpOnly: true, sameSite: 'lax', path: '/' },
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
    },
  } satisfies BetterAuthOptions;
}

function createAuth(env: AuthEnv, passwordRequest?: PasswordRequest) {
  // Without a secret Better Auth falls back to a public default, which would let anyone
  // forge session cookies.
  if (!env.BETTER_AUTH_SECRET || env.BETTER_AUTH_SECRET.length < 32) {
    throw new Error('BETTER_AUTH_SECRET is missing or shorter than 32 characters');
  }
  return betterAuth(authOptions(env, passwordRequest));
}

export type Auth = ReturnType<typeof createAuth>;

// One instance per isolate: env is the same object for every request it handles.
const instances = new WeakMap<AuthEnv, Auth>();
export function getAuth(env: AuthEnv, passwordRequest?: PasswordRequest): Auth {
  if (passwordRequest) return createAuth(env, passwordRequest);
  let auth = instances.get(env);
  if (!auth) instances.set(env, (auth = createAuth(env)));
  return auth;
}

export interface SessionUser {
  id: string;
  username: string | null;
  image: string | null;
  /** owner or admin; null for everyone else. */
  role: StaffRole | null;
  /** True in a session an owner started with "impersonate". */
  impersonating: boolean;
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
  // Guests skip Better Auth entirely, so a missing or bad secret can't break timed games or the
  // leaderboard for them; signed-in requests still fail loudly.
  if (!hasSessionCookie(req)) return null;
  const { headers, response } = await getAuth(env).api.getSession({ headers: req.headers, returnHeaders: true });
  if (out) for (const c of headers.getSetCookie()) out.append('Set-Cookie', c);
  if (!response) return null;
  const u = response.user as typeof response.user & { username?: string | null; role?: string | null };
  const s = response.session as typeof response.session & { impersonatedBy?: string | null };
  return { id: u.id, username: u.username ?? null, image: u.image ?? null, role: staffRole(u.role), impersonating: Boolean(s.impersonatedBy) };
}

/** Only https avatars go out (they come from social providers, but be strict about what reaches an <img>). */
export function safeAvatar(url: string | null | undefined): string | null {
  return url && /^https:\/\/[^\s"'<>]+$/.test(url) ? url : null;
}
