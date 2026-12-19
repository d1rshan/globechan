/**
 * globechan's Worker. Static pages and assets are served by Cloudflare straight from dist/
 * (see wrangler.jsonc); only /api/* and /u/* run this code. /u/<username> is the one static
 * profile page, dist/u/index.html, which reads the name from the address.
 *
 *   GET  /api/me                   player + personal bests + waiting friend requests; username is null until picked; null if signed out
 *   POST /api/username             { username }  the one-time username pick after the first Google sign-in
 *   /api/auth/*                    Better Auth: sign-in/social, callback/google, sign-out (AUTH_ROUTES)
 *   POST /api/runs                 { quiz }                → { runId }   (guests too)
 *   POST /api/runs/:id/finish      { answers, durationMs } → score, rank
 *   POST /api/runs/:id/claim       a guest run, saved to the account just signed into
 *   GET  /api/leaderboard?quiz=europe&scope=global|friends
 *   GET  /api/daily                the signed-in player's finished daily games
 *   POST /api/daily                { date, rounds }  one finished daily game; the first save of a date wins
 *   GET  /api/friends              friends, incoming and outgoing requests
 *   GET  /api/friends/search?q=    players by username prefix, with how each relates to you
 *   POST /api/friends/:action      { username }  request | cancel | accept | decline | remove
 *   GET  /api/profile/:username    a public profile: daily days and skill, blitz bests, runs and ranks
 *   GET  /api/profile/:username/day/:date   one daily game's rounds (spoilers held back while it's live)
 */
import type { DailyDays, FinishedRun, FriendAction, Me, Scope } from '../src/lib/api-types';
import { QUIZZES, checkRun, getQuiz, type Quiz } from '../src/lib/blitz';
import { checkDay } from '../src/lib/daily-check';
import { USERNAME_RE, getAuth, safeAvatar, sessionUser, type AuthEnv } from './auth';
import { board, rankOf } from './blitz';
import { listDays, saveDay } from './daily';
import { FRIEND_ACTIONS, friendAction, incomingCount, listFriends, searchUsers } from './friends';
import { HttpError, body, json, limit, type RateLimiter } from './http';
import { profile, profileDay } from './profile';

export interface Env extends AuthEnv {
  ASSETS: Fetcher;
  AUTH_LIMITER?: RateLimiter;
  RUN_LIMITER?: RateLimiter;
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
  return u?.username ? { id: u.id, username: u.username } : null;
}

function randomToken(bytes = 32): string {
  const u = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Better Auth routes the site uses. Everything else under /api/auth (update-user, delete-user, …) is refused. */
const AUTH_ROUTES: Record<string, string> = {
  '/api/auth/sign-in/social': 'POST',
  '/api/auth/callback/google': 'GET',
  '/api/auth/sign-out': 'POST',
};

// --- runs ------------------------------------------------------------------------

async function bestScore(env: Env, userId: string, quiz: string, excludeRun: string): Promise<number | null> {
  const r = await env.DB.prepare(
    'SELECT MAX(score) AS best FROM blitz WHERE user_id = ? AND quiz = ? AND finished_at IS NOT NULL AND id != ?'
  )
    .bind(userId, quiz, excludeRun)
    .first<{ best: number | null }>();
  return r?.best ?? null;
}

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
}

async function getRun(env: Env, id: string): Promise<RunRow> {
  const run = await env.DB.prepare('SELECT * FROM blitz WHERE id = ?').bind(id).first<RunRow>();
  if (!run) throw new HttpError(404, 'Run not found');
  return run;
}

/** Score, plus rank and "new best" when the run belongs to a player. */
async function runResult(env: Env, run: RunRow, quiz: Quiz, userId: string | null): Promise<FinishedRun> {
  const answers = JSON.parse(run.answers ?? '[]');
  const check = checkRun(quiz, answers, run.duration_ms, Infinity);
  if (!check.ok) throw new HttpError(500, 'Stored run is invalid');
  let rank: number | null = null;
  let newBest = false;
  if (userId !== null) {
    const prev = await bestScore(env, userId, quiz.id, run.id);
    newBest = prev === null || (run.score ?? 0) > prev;
    rank = (await rankOf(env.DB, quiz.id, userId))?.rank ?? null;
  }
  return { ...check.score, durationMs: run.duration_ms ?? 0, saved: userId !== null, rank, newBest };
}

// --- routes ------------------------------------------------------------------------

async function api(req: Request, env: Env, path: string): Promise<Response> {
  const method = req.method;

  // CSRF: the session cookie is SameSite=Lax, every write needs a JSON body (which a
  // cross-site form can't send without a CORS preflight we never answer), and browsers
  // that say a request is cross-site are turned away.
  if (method === 'POST') {
    if (req.headers.get('Sec-Fetch-Site') === 'cross-site') throw new HttpError(403, 'Forbidden');
    if (!req.headers.get('Content-Type')?.includes('application/json')) throw new HttpError(415, 'Send JSON');
  }

  if (path.startsWith('/api/auth/')) {
    if (AUTH_ROUTES[path] !== method) throw new HttpError(404, 'Not found');
    if (path !== '/api/auth/sign-out') await limit(env.AUTH_LIMITER, req, 'auth');
    const res = await getAuth(env).handler(req);
    const out = new Response(res.body, res);
    out.headers.set('Cache-Control', 'no-store');
    return out;
  }

  if (path === '/api/me' && method === 'GET') {
    // A session refresh can set a cookie; pass it on.
    const cookies = new Headers();
    const user = await sessionUser(env, req, cookies);
    if (!user) return json(null, 200, cookies);
    if (!user.username) return json({ username: null, avatar: safeAvatar(user.image), bests: {}, requests: 0 } satisfies Me, 200, cookies);
    // Only this player's own runs (blitz_user index): no leaderboard ranking on every page load.
    const bestsQuery = env.DB.prepare(
      `SELECT quiz, score, found, total, duration_ms, finished_at FROM (
         SELECT *, ROW_NUMBER() OVER (PARTITION BY quiz ORDER BY score DESC, duration_ms ASC, finished_at ASC) AS n
         FROM blitz WHERE user_id = ? AND finished_at IS NOT NULL
       ) WHERE n = 1`
    )
      .bind(user.id)
      .all<{ quiz: string; score: number; found: number; total: number; duration_ms: number; finished_at: number }>();
    const [{ results }, requests] = await Promise.all([bestsQuery, incomingCount(env.DB, user.id)]);
    const bests: Me['bests'] = {};
    for (const r of results) {
      const quiz = getQuiz(r.quiz);
      if (quiz) bests[quiz.id] = { score: r.score, found: r.found, total: r.total, durationMs: r.duration_ms, at: r.finished_at };
    }
    return json({ username: user.username, avatar: safeAvatar(user.image), bests, requests } satisfies Me, 200, cookies);
  }

  if (path === '/api/username' && method === 'POST') {
    await limit(env.AUTH_LIMITER, req, 'auth');
    const user = await sessionUser(env, req);
    if (!user) throw new HttpError(401, 'Sign in first');
    if (user.username) throw new HttpError(409, 'You already have a username');
    const { username } = await body<{ username?: unknown }>(req);
    const name = typeof username === 'string' ? username.trim() : '';
    if (!USERNAME_RE.test(name)) throw new HttpError(400, 'Usernames are 3–20 letters, numbers or _');
    // The UNIQUE NOCASE index is the real guard; this just gives a friendlier answer.
    const taken = await env.DB.prepare('SELECT 1 FROM users WHERE username = ?').bind(name).first();
    if (taken) throw new HttpError(409, 'That username is taken');
    let changes: number;
    try {
      const res = await env.DB.prepare('UPDATE users SET username = ?, updated_at = ? WHERE id = ? AND username IS NULL')
        .bind(name, new Date().toISOString(), user.id)
        .run();
      changes = res.meta.changes;
    } catch (e) {
      if (String(e).includes('UNIQUE')) throw new HttpError(409, 'That username is taken');
      throw e;
    }
    // No row changed: another request (second tab, double submit) set the name first.
    if (changes === 0) throw new HttpError(409, 'You already have a username');
    return json({ username: name, avatar: safeAvatar(user.image), bests: {}, requests: 0 } satisfies Me, 201);
  }

  if (path === '/api/runs' && method === 'POST') {
    await limit(env.RUN_LIMITER, req, 'run');
    const { quiz: quizId } = await body<{ quiz?: string }>(req);
    const quiz = getQuiz(String(quizId));
    if (!quiz) throw new HttpError(400, 'Unknown quiz');
    const user = await currentUser(env, req);
    const runId = randomToken(18);
    await env.DB.prepare('INSERT INTO blitz (id, user_id, quiz, started_at, total) VALUES (?, ?, ?, ?, ?)')
      .bind(runId, user?.id ?? null, quiz.id, Date.now(), quiz.countries.length)
      .run();
    return json({ runId }, 201);
  }

  const m = path.match(/^\/api\/runs\/([\w-]{10,40})\/(finish|claim)$/);
  if (m && method === 'POST') {
    const run = await getRun(env, m[1]);
    const quiz = getQuiz(run.quiz)!;

    if (m[2] === 'finish') {
      if (run.finished_at !== null) throw new HttpError(409, 'This run is already finished');
      const now = Date.now();
      const elapsed = now - run.started_at;
      if (elapsed > quiz.limitS * 1000 + FINISH_GRACE_MS) throw new HttpError(410, 'This run has expired');
      const { answers, durationMs } = await body<{ answers?: unknown; durationMs?: unknown }>(req);
      const check = checkRun(quiz, answers, durationMs, elapsed);
      if (!check.ok) throw new HttpError(422, `Run rejected: ${check.reason}`);
      const s = check.score;
      // The WHERE makes a double submit harmless.
      const done = await env.DB.prepare(
        `UPDATE blitz SET finished_at = ?, found = ?, duration_ms = ?, score = ?, answers = ?
         WHERE id = ? AND finished_at IS NULL RETURNING *`
      )
        .bind(now, s.found, check.durationMs, s.score, JSON.stringify(check.answers), run.id)
        .first<RunRow>();
      if (!done) throw new HttpError(409, 'This run is already finished');
      return json(await runResult(env, done, quiz, done.user_id));
    }

    // claim
    const user = await currentUser(env, req);
    if (!user) throw new HttpError(401, 'Sign in to save this run');
    if (run.finished_at === null) throw new HttpError(409, 'This run is not finished');
    if (run.user_id !== null && run.user_id !== user.id) throw new HttpError(409, 'This run belongs to someone else');
    if (run.user_id === null) {
      if (Date.now() - run.finished_at > CLAIM_WINDOW_MS) throw new HttpError(410, 'This run is too old to save');
      await env.DB.prepare('UPDATE blitz SET user_id = ? WHERE id = ? AND user_id IS NULL').bind(user.id, run.id).run();
    }
    return json(await runResult(env, run, quiz, user.id));
  }

  if (path === '/api/leaderboard' && method === 'GET') {
    const url = new URL(req.url);
    const quiz = getQuiz(url.searchParams.get('quiz') ?? 'world');
    if (!quiz) throw new HttpError(400, 'Unknown quiz');
    const scope: Scope = url.searchParams.get('scope') === 'friends' ? 'friends' : 'global';
    const user = await currentUser(env, req);
    if (scope === 'friends' && !user) throw new HttpError(401, 'Sign in to see your friends');
    return json(await board(env.DB, quiz, scope, user?.id ?? null));
  }

  if (path === '/api/daily') {
    const user = await currentUser(env, req);
    if (method === 'GET') {
      if (!user) throw new HttpError(401, 'Sign in first');
      return json({ days: await listDays(env.DB, user.id) } satisfies DailyDays);
    }
    if (method === 'POST') {
      await limit(env.RUN_LIMITER, req, 'daily');
      if (!user) throw new HttpError(401, 'Sign in to save your game');
      // Light checks only: the daily game has no anti-cheat (docs/daily.md).
      const check = checkDay(await body<unknown>(req));
      if (!check.ok) throw new HttpError(422, `Game rejected: ${check.reason}`);
      return json(await saveDay(env.DB, user.id, check.day, Date.now()));
    }
  }

  if (path.startsWith('/api/friends')) {
    const user = await currentUser(env, req);
    if (!user) throw new HttpError(401, 'Sign in first');
    if (path === '/api/friends' && method === 'GET') return json(await listFriends(env.DB, user.id));
    if (path === '/api/friends/search' && method === 'GET') {
      await limit(env.RUN_LIMITER, req, 'search');
      return json(await searchUsers(env.DB, user.id, new URL(req.url).searchParams.get('q') ?? ''));
    }
    const action = path.slice('/api/friends/'.length) as FriendAction;
    if (method === 'POST' && FRIEND_ACTIONS.includes(action)) {
      await limit(env.RUN_LIMITER, req, 'friends');
      const { username } = await body<{ username?: unknown }>(req);
      if (typeof username !== 'string' || !USERNAME_RE.test(username)) throw new HttpError(400, 'Bad username');
      return json({ state: await friendAction(env.DB, user.id, username, action, Date.now()) });
    }
  }

  const p = path.match(/^\/api\/profile\/([A-Za-z0-9_]{3,20})(?:\/day\/([\d-]{10}))?$/);
  if (p && method === 'GET') {
    // Public: signing in only adds the friend button's state and lets you see a live day you've played.
    const viewer = await currentUser(env, req);
    if (p[2]) return json(await profileDay(env.DB, p[1], p[2], viewer?.id ?? null, Date.now()));
    // A summary ranks every quiz the player has played, and anyone can ask: throttle it.
    // (Day taps are one cheap row each, and stepping through days shouldn't hit a limit.)
    await limit(env.RUN_LIMITER, req, 'profile');
    return json(await profile(env.DB, p[1], viewer?.id ?? null));
  }

  throw new HttpError(404, 'Not found');
}

/** Every /u/<username> is the same static page; the script reads the name from the address. */
function profilePage(req: Request, env: Env): Promise<Response> {
  return env.ASSETS.fetch(new Request(new URL('/u/', req.url), req));
}

export default {
  async fetch(req, env): Promise<Response> {
    const path = new URL(req.url).pathname;
    if (path.startsWith('/u/')) return profilePage(req, env);
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      return await api(req, env, path);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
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
    const longest = Math.max(...QUIZZES.map((q) => q.limitS)) * 1000 + FINISH_GRACE_MS;
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(iso(now)),
      env.DB.prepare('DELETE FROM verifications WHERE expires_at < ?').bind(iso(now)),
      // They have no runs yet (runs need a username); their sessions and accounts cascade.
      env.DB.prepare('DELETE FROM users WHERE username IS NULL AND created_at < ?').bind(iso(now - CLAIM_WINDOW_MS - DAY)),
      env.DB.prepare('DELETE FROM blitz WHERE finished_at IS NULL AND started_at < ?').bind(now - longest - DAY),
      env.DB.prepare('DELETE FROM blitz WHERE user_id IS NULL AND started_at < ?').bind(now - CLAIM_WINDOW_MS - DAY),
    ]);
  },
} satisfies ExportedHandler<Env>;
