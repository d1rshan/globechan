/**
 * globechan's Worker. Static pages and assets are served by Cloudflare straight from dist/
 * (see wrangler.jsonc); only /api/* runs this code.
 *
 *   GET  /api/me                   signed-in player + personal bests, or null
 *   POST /api/signup               { username, password }
 *   POST /api/login                { username, password }
 *   POST /api/logout
 *   POST /api/runs                 { quiz }                → { runId }   (guests too)
 *   POST /api/runs/:id/finish      { answers, durationMs } → score, rank
 *   POST /api/runs/:id/claim       a guest run, saved to the account just signed into
 *   GET  /api/leaderboard?quiz=europe&period=all|week
 */
import type { Board, BoardEntry, FinishedRun, Me, Period } from '../src/lib/api-types';
import { QUIZZES, checkRun, getQuiz, type Quiz } from '../src/lib/speedrun';
import {
  PASSWORD_MAX,
  PASSWORD_MIN,
  SESSION_COOKIE,
  SESSION_DAYS,
  USERNAME_RE,
  hashPassword,
  randomToken,
  readCookie,
  sessionCookie,
  sha256,
  verifyPassword,
} from './auth';

interface RateLimiter {
  limit(o: { key: string }): Promise<{ success: boolean }>;
}

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  AUTH_LIMITER?: RateLimiter;
  RUN_LIMITER?: RateLimiter;
}

interface User {
  id: number;
  username: string;
}

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

const DAY = 86_400_000;
/** A run can be finished up to this long after its time limit (slow networks, a sleeping phone). */
const FINISH_GRACE_MS = 10 * 60_000;
/** How long a guest has to log in and claim a finished run. */
const CLAIM_WINDOW_MS = DAY;
const BOARD_SIZE = 50;

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

async function body<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new HttpError(400, 'Bad request');
  }
}

async function limit(limiter: RateLimiter | undefined, req: Request, what: string): Promise<void> {
  if (!limiter) return;
  const ip = req.headers.get('CF-Connecting-IP') ?? 'local';
  const { success } = await limiter.limit({ key: `${what}:${ip}` });
  if (!success) throw new HttpError(429, 'Slow down a little and try again in a minute');
}

async function currentUser(env: Env, req: Request): Promise<User | null> {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) return null;
  return env.DB.prepare(
    `SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`
  )
    .bind(await sha256(token), Date.now())
    .first<User>();
}

async function startSession(env: Env, userId: number): Promise<string> {
  const token = randomToken();
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256(token), userId, Date.now() + SESSION_DAYS * DAY)
    .run();
  return sessionCookie(token);
}

// --- leaderboard ---------------------------------------------------------------

interface BoardRow {
  rank: number;
  username: string;
  score: number;
  found: number;
  total: number;
  duration_ms: number;
  finished_at: number;
  user_id: number;
  players: number;
}

const toEntry = (r: BoardRow): BoardEntry => ({
  rank: r.rank,
  username: r.username,
  score: r.score,
  found: r.found,
  total: r.total,
  durationMs: r.duration_ms,
  at: r.finished_at,
});

/** Each player's best run (highest score, then fastest), ranked. Ties share a rank. */
async function board(env: Env, quiz: Quiz, period: Period, userId: number | null): Promise<Board> {
  const since = period === 'week' ? Date.now() - 7 * DAY : 0;
  const { results } = await env.DB.prepare(
    `WITH best AS (
       SELECT user_id, score, found, total, duration_ms, finished_at,
         ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY score DESC, duration_ms ASC, finished_at ASC) AS n
       FROM runs
       WHERE quiz = ?1 AND user_id IS NOT NULL AND finished_at IS NOT NULL AND finished_at >= ?2
     ), ranked AS (
       SELECT b.*, u.username,
         RANK() OVER (ORDER BY b.score DESC, b.duration_ms ASC) AS rank,
         COUNT(*) OVER () AS players
       FROM best b JOIN users u ON u.id = b.user_id
       WHERE b.n = 1
     )
     SELECT * FROM ranked WHERE rank <= ?3 OR user_id = ?4 ORDER BY rank, finished_at`
  )
    .bind(quiz.id, since, BOARD_SIZE, userId ?? -1)
    .all<BoardRow>();
  const mine = results.find((r) => r.user_id === userId);
  return {
    quiz: quiz.id,
    period,
    entries: results.filter((r) => r.rank <= BOARD_SIZE).slice(0, BOARD_SIZE).map(toEntry),
    me: mine ? toEntry(mine) : null,
    players: results[0]?.players ?? 0,
  };
}

async function bestScore(env: Env, userId: number, quiz: string, excludeRun: string): Promise<number | null> {
  const r = await env.DB.prepare(
    'SELECT MAX(score) AS best FROM runs WHERE user_id = ? AND quiz = ? AND finished_at IS NOT NULL AND id != ?'
  )
    .bind(userId, quiz, excludeRun)
    .first<{ best: number | null }>();
  return r?.best ?? null;
}

// --- runs ------------------------------------------------------------------------

interface RunRow {
  id: string;
  user_id: number | null;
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
  const run = await env.DB.prepare('SELECT * FROM runs WHERE id = ?').bind(id).first<RunRow>();
  if (!run) throw new HttpError(404, 'Run not found');
  return run;
}

/** Score, plus rank and "new best" when the run belongs to a player. */
async function runResult(env: Env, run: RunRow, quiz: Quiz, userId: number | null): Promise<FinishedRun> {
  const answers = JSON.parse(run.answers ?? '[]');
  const check = checkRun(quiz, answers, run.duration_ms, Infinity);
  if (!check.ok) throw new HttpError(500, 'Stored run is invalid');
  let rank: number | null = null;
  let newBest = false;
  if (userId !== null) {
    const prev = await bestScore(env, userId, quiz.id, run.id);
    newBest = prev === null || (run.score ?? 0) > prev;
    rank = (await board(env, quiz, 'all', userId)).me?.rank ?? null;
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

  if (path === '/api/me' && method === 'GET') {
    const user = await currentUser(env, req);
    if (!user) return json(null);
    // Only this player's own runs (runs_user index): no leaderboard ranking on every page load.
    const { results } = await env.DB.prepare(
      `SELECT quiz, score, found, total, duration_ms, finished_at FROM (
         SELECT *, ROW_NUMBER() OVER (PARTITION BY quiz ORDER BY score DESC, duration_ms ASC, finished_at ASC) AS n
         FROM runs WHERE user_id = ? AND finished_at IS NOT NULL
       ) WHERE n = 1`
    )
      .bind(user.id)
      .all<{ quiz: string; score: number; found: number; total: number; duration_ms: number; finished_at: number }>();
    const bests: Me['bests'] = {};
    for (const r of results) {
      const quiz = getQuiz(r.quiz);
      if (quiz) bests[quiz.id] = { score: r.score, found: r.found, total: r.total, durationMs: r.duration_ms, at: r.finished_at };
    }
    return json({ username: user.username, bests } satisfies Me);
  }

  if ((path === '/api/signup' || path === '/api/login') && method === 'POST') {
    await limit(env.AUTH_LIMITER, req, 'auth');
    const { username, password } = await body<{ username?: unknown; password?: unknown }>(req);
    if (typeof username !== 'string' || typeof password !== 'string') throw new HttpError(400, 'Username and password, please');
    const name = username.trim();

    if (path === '/api/signup') {
      if (!USERNAME_RE.test(name)) throw new HttpError(400, 'Usernames are 3–20 letters, numbers or _');
      if (password.length < PASSWORD_MIN) throw new HttpError(400, `Passwords need at least ${PASSWORD_MIN} characters`);
      if (password.length > PASSWORD_MAX) throw new HttpError(400, 'That password is too long');
      const taken = await env.DB.prepare('SELECT 1 FROM users WHERE username = ?').bind(name).first();
      if (taken) throw new HttpError(409, 'That username is taken');
      const user = await env.DB.prepare('INSERT INTO users (username, password, created_at) VALUES (?, ?, ?) RETURNING id, username')
        .bind(name, await hashPassword(password), Date.now())
        .first<User>();
      if (!user) throw new HttpError(500, 'Could not create the account');
      return json({ username: user.username, bests: {} } satisfies Me, 201, { 'Set-Cookie': await startSession(env, user.id) });
    }

    const row = await env.DB.prepare('SELECT id, username, password FROM users WHERE username = ?')
      .bind(name)
      .first<User & { password: string }>();
    // Same answer (and similar time) whether the username exists or not.
    const ok = await verifyPassword(password, row?.password ?? 'pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAA');
    if (!row || !ok) throw new HttpError(401, 'Wrong username or password');
    return json({ username: row.username, bests: {} } satisfies Me, 200, { 'Set-Cookie': await startSession(env, row.id) });
  }

  if (path === '/api/logout' && method === 'POST') {
    const token = readCookie(req, SESSION_COOKIE);
    if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });
  }

  if (path === '/api/runs' && method === 'POST') {
    await limit(env.RUN_LIMITER, req, 'run');
    const { quiz: quizId } = await body<{ quiz?: string }>(req);
    const quiz = getQuiz(String(quizId));
    if (!quiz) throw new HttpError(400, 'Unknown quiz');
    const user = await currentUser(env, req);
    const runId = randomToken(18);
    await env.DB.prepare('INSERT INTO runs (id, user_id, quiz, started_at, total) VALUES (?, ?, ?, ?, ?)')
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
        `UPDATE runs SET finished_at = ?, found = ?, duration_ms = ?, score = ?, answers = ?
         WHERE id = ? AND finished_at IS NULL RETURNING *`
      )
        .bind(now, s.found, check.durationMs, s.score, JSON.stringify(check.answers), run.id)
        .first<RunRow>();
      if (!done) throw new HttpError(409, 'This run is already finished');
      return json(await runResult(env, done, quiz, done.user_id));
    }

    // claim
    const user = await currentUser(env, req);
    if (!user) throw new HttpError(401, 'Log in to save this run');
    if (run.finished_at === null) throw new HttpError(409, 'This run is not finished');
    if (run.user_id !== null && run.user_id !== user.id) throw new HttpError(409, 'This run belongs to someone else');
    if (run.user_id === null) {
      if (Date.now() - run.finished_at > CLAIM_WINDOW_MS) throw new HttpError(410, 'This run is too old to save');
      await env.DB.prepare('UPDATE runs SET user_id = ? WHERE id = ? AND user_id IS NULL').bind(user.id, run.id).run();
    }
    return json(await runResult(env, run, quiz, user.id));
  }

  if (path === '/api/leaderboard' && method === 'GET') {
    const url = new URL(req.url);
    const quiz = getQuiz(url.searchParams.get('quiz') ?? 'world');
    if (!quiz) throw new HttpError(400, 'Unknown quiz');
    const period: Period = url.searchParams.get('period') === 'week' ? 'week' : 'all';
    const user = await currentUser(env, req);
    return json(await board(env, quiz, period, user?.id ?? null));
  }

  throw new HttpError(404, 'Not found');
}

export default {
  async fetch(req, env): Promise<Response> {
    const path = new URL(req.url).pathname;
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      return await api(req, env, path);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Something went wrong' }, 500);
    }
  },

  /** Daily tidy-up: expired sessions, abandoned runs, and guest runs nobody claimed. */
  async scheduled(_event, env): Promise<void> {
    const now = Date.now();
    const longest = Math.max(...QUIZZES.map((q) => q.limitS)) * 1000 + FINISH_GRACE_MS;
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
      env.DB.prepare('DELETE FROM runs WHERE finished_at IS NULL AND started_at < ?').bind(now - longest - DAY),
      env.DB.prepare('DELETE FROM runs WHERE user_id IS NULL AND started_at < ?').bind(now - CLAIM_WINDOW_MS - DAY),
    ]);
  },
} satisfies ExportedHandler<Env>;
