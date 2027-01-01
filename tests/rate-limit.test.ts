import { makeSignature } from 'better-auth/crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAuth } from '../worker/auth';
import worker, { type Env } from '../worker/index';
import { addUser, d1, migratedDb } from './helpers/d1';

const origin = 'http://localhost:4321';
const secret = 'test-secret-'.repeat(4);
const genericProfile = '<title>Player profile | globechan</title>';

/** A small allowance makes exhaustion deterministic across Worker calls. */
function oncePerKey() {
  const seen = new Set<string>();
  return vi.fn(async ({ key }: { key: string }) => {
    if (seen.has(key)) return { success: false };
    seen.add(key);
    return { success: true };
  });
}

function setup() {
  const db = migratedDb();
  const burst = oncePerKey();
  const run = oncePerKey();
  const env: Env = {
    DB: d1(db), BETTER_AUTH_URL: origin, BETTER_AUTH_SECRET: secret,
    RUN_LIMITER: { limit: run }, BURST_LIMITER: { limit: burst },
    ASSETS: { fetch: async () => new Response(genericProfile, { headers: { 'Content-Type': 'text/html' } }) } as Env['ASSETS'],
  };
  const prepare = vi.spyOn(env.DB, 'prepare');
  const call = (path: string, data?: unknown, extra?: HeadersInit) => {
    const headers = new Headers({ 'CF-Connecting-IP': '192.0.2.1' });
    new Headers(extra).forEach((value, key) => headers.set(key, value));
    if (data !== undefined) headers.set('Content-Type', 'application/json');
    return worker.fetch(new Request(`${origin}${path}`, {
      method: data === undefined ? 'GET' : 'POST', body: JSON.stringify(data), headers,
    }) as never, env);
  };
  async function signIn(name: string) {
    const id = addUser(db, name);
    const context = await getAuth(env).$context;
    const { token } = await context.internalAdapter.createSession(id);
    const signed = `${token}.${await makeSignature(token, secret)}`;
    return { id, headers: { Cookie: `globechan_session=${encodeURIComponent(signed)}` } };
  }
  async function start() {
    const res = await call('/api/runs', { quiz: 'world' });
    expect(res.status).toBe(201);
    return `/api/runs/${(await res.json<{ runId: string }>()).runId}`;
  }
  return { db, burst, run, call, signIn, prepare, start };
}

afterEach(() => vi.restoreAllMocks());

describe('Worker rate limits', () => {
  it('limits finishes before a run lookup, even when each request names a different run', async () => {
    const { call, prepare, start } = setup();
    const path = await start();
    const score = { durationMs: 1000, answers: [] };
    expect((await call('/api/runs/missing-run/finish', score)).status).toBe(404);
    prepare.mockClear();
    const blocked = await call(`${path}/finish`, score, { 'X-Forwarded-For': '192.0.2.2' });
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('Retry-After')).toBe('60');
    expect(blocked.headers.get('Cache-Control')).toBe('no-store');
    expect(prepare).not.toHaveBeenCalled();
    const finished = await call(`${path}/finish`, score, { 'CF-Connecting-IP': '192.0.2.2' });
    expect(finished.status).toBe(200);
    expect(await finished.json()).toMatchObject({ durationMs: 1000, saved: false });
  });

  it('requires a signed-in claimant before loading the run and gives accounts on the same IP separate allowances', async () => {
    const { call, prepare, signIn, start } = setup();
    const path = await start();
    expect((await call(`${path}/finish`, { durationMs: 1000, answers: [] })).status).toBe(200);
    prepare.mockClear();
    expect((await call(`${path}/claim`, {})).status).toBe(401);
    expect(prepare).not.toHaveBeenCalled();

    const alice = await signIn('Alice');
    const bob = await signIn('Bob');
    expect((await call('/api/runs/missing-run/claim', {}, alice.headers)).status).toBe(404);
    prepare.mockClear();
    expect((await call(`${path}/claim`, {}, alice.headers)).status).toBe(429);
    expect(prepare.mock.calls.some(([sql]: [string]) => sql.includes('FROM blitz'))).toBe(false);
    const claimed = await call(`${path}/claim`, {}, bob.headers);
    expect(claimed.status).toBe(200);
    expect(await claimed.json()).toMatchObject({ saved: true });
  });

  it('limits guest leaderboard pages before ranking queries and serves ranked reads to a signed-in player', async () => {
    const { call, prepare, signIn } = setup();
    expect((await call('/api/leaderboard?quiz=europe')).status).toBe(200);
    prepare.mockClear();
    expect((await call('/api/leaderboard?quiz=world')).status).toBe(429);
    expect(prepare).not.toHaveBeenCalled();
    expect((await call('/api/leaderboard?scope=friends', undefined, (await signIn('Alice')).headers)).status).toBe(200);
  });

  it('serves the playable profile page after the preview lookup allowance is exhausted', async () => {
    const { call, db, prepare } = setup();
    addUser(db, 'Alice');
    expect((await call('/u/Unknown')).status).toBe(200);
    prepare.mockClear();
    const res = await call('/u/Alice');
    expect(res.status).toBe(200);
    expect(await res.text()).toBe(genericProfile);
    expect(prepare).not.toHaveBeenCalled();
  });

  it('does not proceed to ranked work when the rate limit binding fails', async () => {
    const { burst, call, prepare } = setup();
    const err = new Error('binding unavailable');
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    burst.mockRejectedValueOnce(err);
    const res = await call('/api/runs/missing-run/finish', {});
    expect(res.status).toBe(500);
    expect(res.headers.has('Retry-After')).toBe(false);
    expect(prepare).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith(err);
  });
});
