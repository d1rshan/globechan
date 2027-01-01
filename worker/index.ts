/**
 * globechan's Worker. Static pages and assets are served by Cloudflare straight from dist/
 * (see wrangler.jsonc); only /api/* and /u/* run this code. /u/<username> is the one static
 * profile page, dist/u/index.html, which reads the name from the address.
 *
 *   GET  /api/me                   player + personal bests + waiting friend requests; username is null until picked; null if signed out
 *   POST /api/username             { username }  the one-time username pick after the first sign-in
 *   POST /api/delete-data          { confirm: username }  deletes the player's daily games, timed runs, bests and learn progress
 *   /api/auth/*                    Better Auth: sign-in/social, social callbacks, sign-out, admin ban/unban/impersonate (AUTH_ROUTES)
 *   GET  /api/admin/users?q=&offset=   owners and admins: every account, 50 a page (docs/admin.md)
 *   POST /api/runs                 { quiz }                → { runId }   (guests too)
 *   POST /api/runs/:id/finish      { answers, durationMs } → score, rank
 *   POST /api/runs/:id/claim       a guest run, saved to the account just signed into
 *   GET  /api/leaderboard?quiz=europe&scope=global|friends&cursor=   (cursor: the previous page's `next`)
 *   GET  /api/daily                the signed-in player's finished daily games
 *   POST /api/daily                { date, rounds }  one finished daily game; the first save of a date wins
 *   GET  /api/learn                the signed-in player's learn records and day rows
 *   POST /api/learn                { answers }  learn answers since the last sync; ones already applied are skipped
 *   POST /api/learn/merge          { records, days, mergeId }  a guest's learn progress, added to the account once
 *   GET  /api/friends              friends, incoming and outgoing requests
 *   GET  /api/friends/search?q=    players by username prefix, with how each relates to you
 *   POST /api/friends/:action      { username }  request | cancel | accept | decline | remove
 *   GET  /api/profile/:username    a public profile: learn passport and stats, daily days and skill, personal bests, runs and ranks
 *   GET  /api/profile/:username/day/:date   one daily game's rounds (spoilers held back while it's live)
 */
import { builtInChoice, publicAvatar, safeAvatar } from './avatars';
import type { DailyDays, FinishedRun, FriendAction, LearnData, Me, Scope } from '../src/lib/api-types';
import { ALL_QUIZZES, checkRun, getQuiz, type Quiz } from '../src/lib/quiz';
import { checkFlagRun, shuffleFlags } from '../src/lib/flag-quiz';
import { checkDay } from '../src/lib/daily-check';
import { checkAnswers, checkGuestState } from '../src/lib/learn';
import { listUsers } from './admin';
import { USERNAME_RE, authRequest, getAuth, sessionUser, type AuthEnv } from './auth';
import { credentials, PASSWORD_PREFIX, usernameTaken } from './credentials';
import { board, saveRun } from './leaderboard';
import { listDays, saveDay } from './daily';
import { loadLearn, mergeGuest, saveAnswers } from './learn';
import { deleteGameData } from './game-data';
import { FRIEND_ACTIONS, friendAction, incomingCount, listFriends, searchUsers } from './friends';
import { profileMeta, withMeta } from './og';
import { HttpError, body, json, limit, type RateLimiter } from './http';
import { profile, profileDay } from './profile';

export interface Env extends AuthEnv {
  ASSETS: Fetcher;
  AUTH_LIMITER?: RateLimiter;
  RUN_LIMITER?: RateLimiter;
  BURST_LIMITER?: RateLimiter;
}

interface User {
  id: string;
  username: string;
}

const DAY = 86_400_000;
/** A run can be finished up to this long after its time limit (slow networks, a sleeping phone). */
const FINISH_GRACE_MS = 10 * 60_000;
/** How long a guest has to log in and claim a finished run. */
const CLAIM_WINDOW_MS = DAY;

/** The signed-in player. Someone who hasn't picked a username yet doesn't count. */
async function currentUser(env: Env, req: Request): Promise<User | null> {
  const u = await sessionUser(env, req);
  if (u) readOnlyWhileImpersonating(u, req);
  return u?.username ? { id: u.id, username: u.username } : null;
}

/** An owner viewing as someone can look but not act for them: no writes to their account. */
function readOnlyWhileImpersonating(u: { impersonating: boolean }, req: Request): void {
  if (u.impersonating && req.method === 'POST') throw new HttpError(403, 'Viewing as someone else: look, don’t touch');
}

function randomToken(bytes = 32): string {
  const u = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Better Auth routes the site uses. Everything else under /api/auth (update-user, delete-user, …) is refused. */
const AUTH_ROUTES: Record<string, { method: string; bucket?: string }> = {
  '/api/auth/sign-in/social': { method: 'POST', bucket: 'social-sign-in' },
  '/api/auth/callback/google': { method: 'GET', bucket: 'social-callback' },
  '/api/auth/callback/github': { method: 'GET', bucket: 'social-callback' },
  '/api/auth/callback/discord': { method: 'GET', bucket: 'social-callback' },
  // The admin dashboard's owner actions. The admin plugin checks the caller's role itself.
  '/api/auth/admin/ban-user': { method: 'POST', bucket: 'admin' },
  '/api/auth/admin/unban-user': { method: 'POST', bucket: 'admin' },
  '/api/auth/admin/impersonate-user': { method: 'POST', bucket: 'admin' },
  // Leaving a session must always work, even after exhausting the allowance.
  '/api/auth/sign-out': { method: 'POST' },
  '/api/auth/admin/stop-impersonating': { method: 'POST' },
};

// --- runs ------------------------------------------------------------------------

interface RunRow {
  id: string;
  user_id: string | null;
  quiz: string;
  started_at: number;
  finished_at: number | null;
  total: number;
  found: number | null;
  duration_ms: number | null;
  score: number | null;
  answers: string | null;
  flag_order: string | null;
}

async function getRun(env: Env, id: string): Promise<RunRow> {
  const run = await env.DB.prepare('SELECT * FROM blitz WHERE id = ?').bind(id).first<RunRow>();
  if (!run) throw new HttpError(404, 'Run not found');
  return run;
}

/** Score, plus rank and "new best" when the run was saved to a player (`saveRun`). */
function runResult(run: RunRow, quiz: Quiz, saved: { rank: number | null; newBest: boolean } | null): FinishedRun {
  const answers = JSON.parse(run.answers ?? '[]');
  const check = checkRun(quiz, answers, run.duration_ms, Infinity);
  if (!check.ok) throw new HttpError(500, 'Stored run is invalid');
  return {
    ...check.score,
    durationMs: run.duration_ms ?? 0,
    saved: saved !== null,
    rank: saved?.rank ?? null,
    newBest: saved?.newBest ?? false,
  };
}

// Only offer pictures supplied by this player's linked providers. Never accept a URL from the client.
async function avatarOptions(db: D1Database, userId: string) {
  const { results } = await db.prepare(
    `SELECT a.provider_id AS id, a.avatar, u.avatar_provider AS selected
     FROM accounts a JOIN users u ON u.id = a.user_id
     WHERE a.user_id = ? AND a.provider_id IN ('google', 'discord', 'github', 'credential')
     ORDER BY a.updated_at DESC, a.id`
  ).bind(userId).all<{ id: string; avatar: string | null; selected: string | null }>();
  const providers = results.filter((row, i) => row.id !== 'credential' && results.findIndex((r) => r.id === row.id) === i)
    .map(({ id, avatar }) => ({ id, avatar: safeAvatar(avatar) }));
  return { providers, selected: results[0]?.selected ?? null, password: results.some((r) => r.id === 'credential') };
}

type AvatarInput = { avatarId?: unknown; avatarProvider?: unknown };

async function avatarChoice(db: D1Database, userId: string, { avatarId, avatarProvider }: AvatarInput) {
  if (avatarId !== undefined) {
    if (avatarProvider != null) throw new HttpError(400, 'Choose one picture');
    return { id: null, avatar: builtInChoice(avatarId) };
  }
  if (avatarProvider === null) return { id: null, avatar: null };
  const option = (await avatarOptions(db, userId)).providers.find((p) => p.id === avatarProvider);
  if (!option?.avatar) throw new HttpError(400, 'Choose an available picture');
  return option;
}

// --- routes ------------------------------------------------------------------------

async function api(req: Request, env: Env, path: string, ctx?: ExecutionContext): Promise<Response> {
  const method = req.method;

  // CSRF: the session cookie is SameSite=Lax, every write needs a JSON body (which a
  // cross-site form can't send without a CORS preflight we never answer), and browsers
  // that say a request is cross-site are turned away.
  if (method === 'POST') {
    if (req.headers.get('Sec-Fetch-Site') === 'cross-site') throw new HttpError(403, 'Forbidden');
    if (!req.headers.get('Content-Type')?.includes('application/json')) throw new HttpError(415, 'Send JSON');
  }

  if (path.startsWith(PASSWORD_PREFIX)) return credentials(req, env, path.slice(PASSWORD_PREFIX.length), ctx);

  if (path.startsWith('/api/auth/')) {
    const route = AUTH_ROUTES[path];
    if (route?.method !== method) throw new HttpError(404, 'Not found');
    if (route.bucket) await limit(env.AUTH_LIMITER, req, route.bucket);
    const res = await getAuth(env).handler(authRequest(req));
    const out = new Response(res.body, res);
    out.headers.set('Cache-Control', 'no-store');
    return out;
  }

  if (path === '/api/me' && method === 'GET') {
    // A session refresh can set a cookie; pass it on.
    const cookies = new Headers();
    const user = await sessionUser(env, req, cookies);
    if (!user) return json(null, 200, cookies);
    const who = { avatar: publicAvatar(user.image), role: user.role, impersonating: user.impersonating };
    if (!user.username) return json({ username: null, bests: {}, requests: 0, ...who } satisfies Me, 200, cookies);
    // One stored best per quiz (blitz_best): no leaderboard ranking on every page load.
    const bestsQuery = env.DB.prepare('SELECT quiz, score, found, total, duration_ms, finished_at FROM blitz_best WHERE user_id = ?')
      .bind(user.id)
      .all<{ quiz: string; score: number; found: number; total: number; duration_ms: number; finished_at: number }>();
    const [{ results }, requests] = await Promise.all([bestsQuery, incomingCount(env.DB, user.id)]);
    const bests: Me['bests'] = {};
    for (const r of results) {
      const quiz = getQuiz(r.quiz);
      if (quiz) bests[quiz.id] = { score: r.score, found: r.found, total: r.total, durationMs: r.duration_ms, at: r.finished_at };
    }
    return json({ username: user.username, bests, requests, ...who } satisfies Me, 200, cookies);
  }

  if (path === '/api/avatar-options' && method === 'GET') {
    const user = await sessionUser(env, req);
    if (!user) throw new HttpError(401, 'Sign in first');
    if (user.impersonating) throw new HttpError(403, 'Private account settings');
    return json(await avatarOptions(env.DB, user.id));
  }

  if (path === '/api/avatar' && method === 'POST') {
    const user = await currentUser(env, req);
    if (!user) throw new HttpError(401, 'Sign in first');
    await limit(env.AUTH_LIMITER, req, 'account', user.id);
    const choice = await body<AvatarInput>(req);
    const { id, avatar } = await avatarChoice(env.DB, user.id, choice ?? {});
    await env.DB.prepare('UPDATE users SET image = ?, avatar_provider = ?, updated_at = ? WHERE id = ?')
      .bind(avatar, id, new Date().toISOString(), user.id).run();
    return json({ avatar });
  }

  if (path === '/api/delete-data' && method === 'POST') {
    // currentUser refuses a POST while impersonating, so an owner can't wipe someone else.
    const user = await currentUser(env, req);
    if (!user) throw new HttpError(401, 'Sign in first');
    await limit(env.AUTH_LIMITER, req, 'account', user.id);
    // The typed username is the confirmation: a stray or replayed call without it does nothing.
    const { confirm } = (await body<{ confirm?: unknown }>(req)) ?? {};
    if (confirm !== user.username) throw new HttpError(400, 'Type your username to confirm');
    await deleteGameData(env.DB, user.id);
    return json({ deleted: true });
  }

  if (path === '/api/username' && method === 'POST') {
    const user = await sessionUser(env, req);
    if (!user) throw new HttpError(401, 'Sign in first');
    readOnlyWhileImpersonating(user, req);
    await limit(env.AUTH_LIMITER, req, 'account', user.id);
    if (user.username) throw new HttpError(409, 'You already have a username');
    const { username, avatarId, avatarProvider = null } = (await body<AvatarInput & { username?: unknown }>(req)) ?? {};
    const name = typeof username === 'string' ? username.trim() : '';
    if (!USERNAME_RE.test(name)) throw new HttpError(400, 'Usernames are 3–20 letters, numbers or _');
    // The UNIQUE NOCASE index is the real guard; this just gives a friendlier answer.
    const taken = await usernameTaken(env.DB, name);
    if (taken) throw new HttpError(409, 'That username is taken');
    const { id, avatar } = await avatarChoice(env.DB, user.id, { avatarId, avatarProvider });
    let changes: number;
    try {
      const res = await env.DB.prepare('UPDATE users SET username = ?, image = ?, avatar_provider = ?, updated_at = ? WHERE id = ? AND username IS NULL')
        .bind(name, avatar, id, new Date().toISOString(), user.id)
        .run();
      changes = res.meta.changes;
    } catch (e) {
      if (String(e).includes('UNIQUE')) throw new HttpError(409, 'That username is taken');
      throw e;
    }
    // No row changed: another request (second tab, double submit) set the name first.
    if (changes === 0) throw new HttpError(409, 'You already have a username');
    return json(
      { username: name, avatar, bests: {}, requests: 0, role: user.role, impersonating: user.impersonating } satisfies Me,
      201
    );
  }

  if (path === '/api/runs' && method === 'POST') {
    await limit(env.RUN_LIMITER, req, 'run');
    const { quiz: quizId } = await body<{ quiz?: string }>(req);
    const quiz = getQuiz(String(quizId));
    if (!quiz) throw new HttpError(400, 'Unknown quiz');
    const user = await currentUser(env, req);
    const runId = randomToken(18);
    const order = quiz.mode === 'flag' ? shuffleFlags(quiz, (length) => {
      // Reject the tail so every possible index has the same probability.
      const sample = new Uint32Array(1);
      const end = 2 ** 32 - (2 ** 32 % length);
      do crypto.getRandomValues(sample); while (sample[0] >= end);
      return sample[0] % length;
    }) : null;
    await env.DB.prepare('INSERT INTO blitz (id, user_id, quiz, started_at, total, flag_order) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(runId, user?.id ?? null, quiz.id, Date.now(), quiz.countries.length, order && JSON.stringify(order))
      .run();
    return json(order ? { runId, order } : { runId }, 201);
  }

  const m = path.match(/^\/api\/runs\/([\w-]{10,40})\/(finish|claim)$/);
  if (m && method === 'POST') {
    if (m[2] === 'finish') {
      // Guests can finish too. Count requests before any run lookup, even for unknown IDs.
      await limit(env.BURST_LIMITER, req, 'run-finish');
      const run = await getRun(env, m[1]);
      const quiz = getQuiz(run.quiz)!;
      if (quiz.mode === 'flag' && run.user_id !== null && (await currentUser(env, req))?.id !== run.user_id) {
        throw new HttpError(403, 'This run belongs to someone else');
      }
      if (run.finished_at !== null) throw new HttpError(409, 'This run is already finished');
      const now = Date.now();
      const elapsed = now - run.started_at;
      if (elapsed > quiz.limitS * 1000 + FINISH_GRACE_MS) throw new HttpError(410, 'This run has expired');
      const { answers, events, durationMs } = await body<{ answers?: unknown; events?: unknown; durationMs?: unknown }>(req);
      const check = quiz.mode === 'flag'
        ? checkFlagRun(quiz, JSON.parse(run.flag_order ?? '[]'), events, durationMs, elapsed)
        : checkRun(quiz, answers, durationMs, elapsed);
      if (!check.ok) throw new HttpError(422, `Run rejected: ${check.reason}`);
      const s = check.score;
      // The WHERE makes a double submit harmless.
      const write = env.DB.prepare(
        `UPDATE blitz SET finished_at = ?, found = ?, duration_ms = ?, score = ?, answers = ?
         WHERE id = ? AND finished_at IS NULL RETURNING *`
      ).bind(now, s.found, check.durationMs, s.score, JSON.stringify(check.answers), run.id);
      // A player's run (user_id is set at start) also updates their best, in the same batch.
      const saved = run.user_id === null ? null : await saveRun<RunRow>(env.DB, quiz.id, run.user_id, run.id, s.score, write);
      const done = saved ? saved.written[0] : await write.first<RunRow>();
      if (!done) throw new HttpError(409, 'This run is already finished');
      return json(runResult(done, quiz, saved));
    }

    // claim
    const user = await currentUser(env, req);
    if (!user) throw new HttpError(401, 'Sign in to save this run');
    await limit(env.RUN_LIMITER, req, 'run-claim', user.id);
    const run = await getRun(env, m[1]);
    const quiz = getQuiz(run.quiz)!;
    if (run.finished_at === null) throw new HttpError(409, 'This run is not finished');
    if (run.user_id !== null && run.user_id !== user.id) throw new HttpError(409, 'This run belongs to someone else');
    if (run.user_id === null && Date.now() - run.finished_at > CLAIM_WINDOW_MS) throw new HttpError(410, 'This run is too old to save');
    const write = run.user_id === null ? env.DB.prepare('UPDATE blitz SET user_id = ? WHERE id = ? AND user_id IS NULL RETURNING user_id').bind(user.id, run.id) : null;
    const saved = await saveRun<{ user_id: string }>(env.DB, quiz.id, user.id, run.id, run.score ?? 0, write);
    if (write && !saved.written.length && (await getRun(env, run.id)).user_id !== user.id) {
      throw new HttpError(409, 'This run belongs to someone else');
    }
    return json(runResult(run, quiz, saved));
  }

  if (path === '/api/leaderboard' && method === 'GET') {
    const url = new URL(req.url);
    const quiz = getQuiz(url.searchParams.get('quiz') ?? 'world');
    if (!quiz) throw new HttpError(400, 'Unknown quiz');
    const scope: Scope = url.searchParams.get('scope') === 'friends' ? 'friends' : 'global';
    const user = await currentUser(env, req);
    if (scope === 'friends' && !user) throw new HttpError(401, 'Sign in to see your friends');
    await limit(env.BURST_LIMITER, req, 'leaderboard', user?.id);
    return json(await board(env.DB, quiz, scope, user?.id ?? null, url.searchParams.get('cursor')));
  }

  if (path === '/api/daily') {
    const user = await currentUser(env, req);
    if (method === 'GET') {
      if (!user) throw new HttpError(401, 'Sign in first');
      return json({ days: await listDays(env.DB, user.id) } satisfies DailyDays);
    }
    if (method === 'POST') {
      if (!user) throw new HttpError(401, 'Sign in to save your game');
      await limit(env.RUN_LIMITER, req, 'daily', user.id);
      // Light checks only: the daily game has no anti-cheat (docs/daily.md).
      const check = checkDay(await body<unknown>(req));
      if (!check.ok) throw new HttpError(422, `Game rejected: ${check.reason}`);
      return json(await saveDay(env.DB, user.id, check.day, Date.now()));
    }
  }

  if (path === '/api/learn' || path === '/api/learn/merge') {
    const user = await currentUser(env, req);
    if (!user) throw new HttpError(401, 'Sign in first');
    if (path === '/api/learn' && method === 'GET') return json((await loadLearn(env.DB, user.id)) satisfies LearnData);
    if (method === 'POST') {
      await limit(env.RUN_LIMITER, req, 'learn', user.id);
      const now = Date.now();
      if (path === '/api/learn') {
        // Light checks only, like the daily game: answers are checked in the browser (docs/learn.md).
        const check = checkAnswers(await body<unknown>(req), now);
        if (!check.ok) throw new HttpError(422, `Answers rejected: ${check.reason}`);
        return json({ applied: await saveAnswers(env.DB, user.id, check.value) });
      }
      const check = checkGuestState(await body<unknown>(req), now);
      if (!check.ok) throw new HttpError(422, `Progress rejected: ${check.reason}`);
      return json((await mergeGuest(env.DB, user.id, check.value.state, check.value.mergeId)) satisfies LearnData);
    }
  }

  if (path.startsWith('/api/friends')) {
    const user = await currentUser(env, req);
    if (!user) throw new HttpError(401, 'Sign in first');
    if (path === '/api/friends' && method === 'GET') return json(await listFriends(env.DB, user.id));
    if (path === '/api/friends/search' && method === 'GET') {
      await limit(env.RUN_LIMITER, req, 'search', user.id);
      return json(await searchUsers(env.DB, user.id, new URL(req.url).searchParams.get('q') ?? ''));
    }
    const action = path.slice('/api/friends/'.length) as FriendAction;
    if (method === 'POST' && FRIEND_ACTIONS.includes(action)) {
      await limit(env.RUN_LIMITER, req, 'friends', user.id);
      const { username } = await body<{ username?: unknown }>(req);
      if (typeof username !== 'string' || !USERNAME_RE.test(username)) throw new HttpError(400, 'Bad username');
      return json({ state: await friendAction(env.DB, user.id, username, action, Date.now()) });
    }
  }

  if (path === '/api/admin/users' && method === 'GET') {
    const url = new URL(req.url);
    const offset = Math.max(0, Math.floor(Number(url.searchParams.get('offset')) || 0));
    return json(await listUsers(env, req, url.searchParams.get('q') ?? '', offset));
  }

  const p = path.match(/^\/api\/profile\/([A-Za-z0-9_]{3,20})(?:\/day\/([\d-]{10}))?$/);
  if (p && method === 'GET') {
    // Public: signing in only adds the friend button's state and lets you see a live day you've played.
    const viewer = await currentUser(env, req);
    if (p[2]) return json(await profileDay(env.DB, p[1], p[2], viewer?.id ?? null, Date.now()));
    // A summary ranks every quiz the player has played, and anyone can ask: throttle it.
    // (Day taps are one cheap row each, and stepping through days shouldn't hit a limit.)
    await limit(env.RUN_LIMITER, req, 'profile', viewer?.id);
    return json(await profile(env.DB, p[1], viewer?.id ?? null));
  }

  throw new HttpError(404, 'Not found');
}

/**
 * Every /u/<username> is the same static page; the script reads the name from the address.
 * Its title and description are rewritten for the player, for link previews (worker/og.ts).
 */
async function profilePage(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  // Always the full template: a 304 from the static page's validator would skip the rewrite
  // (say a client cached the plain page while the player didn't exist yet).
  const asset = new Request(new URL('/u/', url), req);
  for (const h of ['If-None-Match', 'If-Modified-Since', 'If-Match', 'If-Unmodified-Since', 'If-Range', 'Range']) asset.headers.delete(h);
  const name = url.pathname.match(/^\/u\/([A-Za-z0-9_]{3,20})\/?$/)?.[1];
  const response = await env.ASSETS.fetch(asset);
  if (!name) return response;
  const page = new Response(response.body, response);
  // Profile metadata changes with the player's stats. The asset's validators only describe the template.
  page.headers.set('Cache-Control', 'no-store');
  page.headers.delete('ETag');
  page.headers.delete('Last-Modified');
  if (!page.ok || !page.headers.get('content-type')?.startsWith('text/html')) return page;
  try {
    await limit(env.BURST_LIMITER, req, 'profile-preview');
    const meta = await profileMeta(env.DB, name, url.origin, Date.now());
    return meta ? withMeta(page, meta) : page;
  } catch (e) {
    // The page works without them: a preview falls back to the generic tags.
    if (!(e instanceof HttpError && e.status === 429)) console.error(e);
    return page;
  }
}

export default {
  async fetch(req, env, ctx?: ExecutionContext): Promise<Response> {
    const path = new URL(req.url).pathname;
    if (path.startsWith('/u/')) return profilePage(req, env);
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      return await api(req, env, path, ctx);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status, e.status === 429 ? { 'Retry-After': '60' } : undefined);
      console.error(e);
      return json({ error: 'Something went wrong' }, 500);
    }
  },

  /**
   * Daily tidy-up: expired sessions and OAuth state, sign-ins that never picked a username,
   * abandoned runs, and guest runs nobody claimed. Players' finished runs are kept forever
   * (profiles chart every run).
   */
  async scheduled(_event, env): Promise<void> {
    const now = Date.now();
    const iso = (t: number) => new Date(t).toISOString();
    const longest = Math.max(...ALL_QUIZZES.map((q) => q.limitS)) * 1000 + FINISH_GRACE_MS;
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(iso(now)),
      env.DB.prepare('DELETE FROM verifications WHERE expires_at < ?').bind(iso(now)),
      env.DB.prepare('DELETE FROM auth_email_limits WHERE retry_at < ?').bind(now),
      // They have no runs yet (runs need a username); their sessions and accounts cascade.
      env.DB.prepare('DELETE FROM users WHERE username IS NULL AND created_at < ?').bind(iso(now - CLAIM_WINDOW_MS - DAY)),
      env.DB.prepare('DELETE FROM blitz WHERE finished_at IS NULL AND started_at < ?').bind(now - longest - DAY),
      env.DB.prepare('DELETE FROM blitz WHERE user_id IS NULL AND started_at < ?').bind(now - CLAIM_WINDOW_MS - DAY),
    ]);
  },
} satisfies ExportedHandler<Env>;
