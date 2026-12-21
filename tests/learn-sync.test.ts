import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LearnData, Profile } from '../src/lib/api-types';
import { applyAnswers, emptyState, type LearnAnswer } from '../src/lib/learn';
import { POOL } from '../src/lib/countries';
import * as sessions from '../worker/auth';
import worker, { type Env } from '../worker/index';
import { addUser, d1, migratedDb } from './helpers/d1';

const origin = 'http://localhost:4321';

function setup() {
  const db = migratedDb();
  const alice = addUser(db, 'Alice');
  const env = { DB: d1(db), BETTER_AUTH_URL: origin } as unknown as Env;
  const call = (path: string, body?: unknown) =>
    worker.fetch!(
      new Request(origin + path, {
        method: body === undefined ? 'GET' : 'POST',
        body: body === undefined ? undefined : JSON.stringify(body),
        headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      }) as never,
      env,
      {} as never
    );
  const session = { id: alice, username: 'Alice' as string | null, image: null, role: null, impersonating: false };
  return { db, alice, call, session };
}

const now = Date.now();
const day = (t: number) => new Date(t).toISOString().slice(0, 10);
const ans = (id: string, skill: 'name' | 'find', ok: boolean, at: number): LearnAnswer => ({ id, skill, ok, ms: 3000, at, day: day(at), activeMs: 4000 });

describe('learn sync', () => {
  afterEach(() => vi.restoreAllMocks());

  it('needs a signed-in player, and is read-only while impersonating', async () => {
    const { call, session } = setup();
    expect((await call('/api/learn')).status).toBe(401);
    expect((await call('/api/learn', { answers: [ans('PER', 'find', true, now)] })).status).toBe(401);
    vi.spyOn(sessions, 'sessionUser').mockResolvedValue({ ...session, impersonating: true });
    expect((await call('/api/learn', { answers: [ans('PER', 'find', true, now)] })).status).toBe(403);
  });

  it('applies answers once, however often they are sent', async () => {
    const { call, session, db, alice } = setup();
    vi.spyOn(sessions, 'sessionUser').mockResolvedValue(session);
    const answers = [ans('PER', 'find', true, now - 2000), ans('PER', 'name', false, now - 1000), ans('CHL', 'find', true, now)];
    expect(await (await call('/api/learn', { answers })).json()).toEqual({ applied: 3 });
    expect(await (await call('/api/learn', { answers })).json()).toEqual({ applied: 0 });
    const data = (await (await call('/api/learn')).json()) as LearnData;
    const local = emptyState();
    applyAnswers(local, answers);
    expect(data).toEqual(local);
    expect(db.prepare('SELECT COUNT(*) AS n FROM learn WHERE user_id = ?').get(alice)).toEqual({ n: 3 });
  });

  it('writes a big sync in full, and never lets an older record replace a newer one', async () => {
    const { call, session, db, alice } = setup();
    vi.spyOn(sessions, 'sessionUser').mockResolvedValue(session);
    // 390 pairs: every pool country, both skills, all different rows.
    const answers = POOL.flatMap((c, i) => [ans(c.id, 'name', true, now - 9000 + i), ans(c.id, 'find', i % 2 === 0, now - 8000 + i)]);
    for (let i = 0; i < answers.length; i += 300) await call('/api/learn', { answers: answers.slice(i, i + 300) });
    expect(db.prepare('SELECT COUNT(*) AS n FROM learn WHERE user_id = ?').get(alice)).toEqual({ n: POOL.length * 2 });
    const data = (await (await call('/api/learn')).json()) as LearnData;
    const local = emptyState();
    applyAnswers(local, answers);
    expect(data).toEqual(local);
    // A stale merge (older lastAt) leaves the newer row alone.
    const [k, newer] = Object.entries(local.records)[0];
    db.prepare('UPDATE learn SET last_at = ? WHERE user_id = ? AND country = ? AND skill = ?').run(newer.lastAt + 50_000, alice, ...k.split(':'));
    const stale = { ...newer, seenAt: newer.seenAt - 1, lastAt: newer.lastAt - 1 };
    expect((await call('/api/learn/merge', { records: { [k]: stale }, days: {}, mergeId: 'stale-merge' })).status).toBe(200);
    const row = db.prepare('SELECT last_at, attempts FROM learn WHERE user_id = ? AND country = ? AND skill = ?').get(alice, ...k.split(':'));
    expect(row).toMatchObject({ last_at: newer.lastAt + 50_000 });
  });

  it('rejects bad answers', async () => {
    const { call, session } = setup();
    vi.spyOn(sessions, 'sessionUser').mockResolvedValue(session);
    expect((await call('/api/learn', { answers: [{ ...ans('PER', 'find', true, now), id: 'GRL' }] })).status).toBe(422);
    expect((await call('/api/learn', { answers: [] })).status).toBe(422);
  });

  it('merges a guest’s progress into the account', async () => {
    const { call, session } = setup();
    vi.spyOn(sessions, 'sessionUser').mockResolvedValue(session);
    await call('/api/learn', { answers: [ans('PER', 'find', true, now - 5000)] });
    const guest = emptyState();
    applyAnswers(guest, [ans('PER', 'find', false, now - 1000), ans('BRA', 'name', true, now)]);
    const body = { ...guest, mergeId: 'merge-0001' };
    const merged = (await (await call('/api/learn/merge', body)).json()) as LearnData;
    expect(merged.records['PER:find']).toMatchObject({ attempts: 2, correct: 1, streak: 0 });
    expect(merged.records['BRA:name'].attempts).toBe(1);
    expect(merged.days[day(now)].rounds).toBe(3);
    expect(await (await call('/api/learn')).json()).toEqual(merged);
    // A retry of the same merge (its response was lost) isn't added again.
    expect(await (await call('/api/learn/merge', body)).json()).toEqual(merged);
    expect(await (await call('/api/learn')).json()).toEqual(merged);
    expect((await call('/api/learn/merge', { records: { 'PER:find': { nope: 1 } }, days: {}, mergeId: 'merge-0002' })).status).toBe(422);
    expect((await call('/api/learn/merge', guest)).status).toBe(422);
  });

  it('counts an account’s queued answers sent before a newer guest merge', async () => {
    // The order the browser uses (learn-game.ts load): the account's own queue first, then the
    // guest's progress. A merge first would move the record past the queued answers, and the
    // server would then skip them as old.
    const { call, session } = setup();
    vi.spyOn(sessions, 'sessionUser').mockResolvedValue(session);
    const queued = [ans('PER', 'find', true, now - 5000), ans('PER', 'find', false, now - 4000)];
    expect(await (await call('/api/learn', { answers: queued })).json()).toEqual({ applied: 2 });
    const guest = emptyState();
    applyAnswers(guest, [ans('PER', 'find', true, now - 1000)]);
    const merged = (await (await call('/api/learn/merge', { ...guest, mergeId: 'merge-order' })).json()) as LearnData;
    expect(merged.records['PER:find']).toMatchObject({ attempts: 3, correct: 2 });
    expect(merged.days[day(now)].rounds).toBe(3);
    // The other way round loses them: once merged, the queued answers are older than the record.
    expect(await (await call('/api/learn', { answers: [ans('PER', 'find', true, now - 3000)] })).json()).toEqual({ applied: 0 });
  });

  it('shows on the profile, worked out at request time', async () => {
    const { call, session } = setup();
    vi.spyOn(sessions, 'sessionUser').mockResolvedValue(session);
    await call('/api/learn', { answers: [ans('PER', 'find', true, now - 1000), ans('PER', 'name', true, now)] });
    vi.restoreAllMocks();
    const p = (await (await call('/api/profile/Alice')).json()) as Profile;
    expect(p.learn.tiles).toMatchObject({ unlocked: 1, stamped: 0, gold: 0, streak: 1, activeMs: 8000 });
    expect(p.learn.countries).toEqual([expect.objectContaining({ id: 'PER', stamp: 'unlocked' })]);
    expect(p.learn.skill.find).toEqual({ accuracy: 1, avgMs: 3000 });
  });

  it('is wiped by delete game data', async () => {
    const { call, session, db, alice } = setup();
    vi.spyOn(sessions, 'sessionUser').mockResolvedValue(session);
    await call('/api/learn', { answers: [ans('PER', 'find', true, now)] });
    expect((await call('/api/delete-data', { confirm: 'Alice' })).status).toBe(200);
    expect(db.prepare('SELECT COUNT(*) AS n FROM learn WHERE user_id = ?').get(alice)).toEqual({ n: 0 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM learn_days WHERE user_id = ?').get(alice)).toEqual({ n: 0 });
  });
});
