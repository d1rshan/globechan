import { afterEach, describe, expect, it, vi } from 'vitest';
import * as sessions from '../worker/auth';
import worker, { type Env } from '../worker/index';
import { addRun, addUser, d1, migratedDb } from './helpers/d1';

const origin = 'http://localhost:4321';

function setup() {
  const db = migratedDb();
  const alice = addUser(db, 'Alice');
  const bob = addUser(db, 'Bob');
  for (const id of [alice, bob]) {
    addRun(db, id, 'europe', 900, 60_000, 1_000);
    addRun(db, id, 'world', 1200, 300_000, 2_000);
    db.prepare("INSERT INTO daily (user_id, date, number, total, rounds, finished_at) VALUES (?, '2026-12-19', 5, 4000, '[]', 1)").run(id);
  }
  db.prepare("INSERT INTO friends (from_user, to_user, status, created_at) VALUES (?, ?, 'accepted', 1)").run(alice, bob);
  const env = { DB: d1(db), BETTER_AUTH_URL: origin } as unknown as Env;
  const call = (body: unknown) =>
    worker.fetch!(
      new Request(origin + '/api/delete-data', { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }) as never,
      env,
      {} as never
    );
  const count = (table: string, id: string) =>
    (db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`).get(id) as { n: number }).n;
  const session = { id: alice, username: 'Alice' as string | null, image: null, role: null, impersonating: false };
  return { db, alice, bob, call, count, session };
}

describe('delete game data', () => {
  afterEach(() => vi.restoreAllMocks());

  it('needs a signed-in player who types their own username', async () => {
    const { alice, call, count, session } = setup();
    expect((await call({ confirm: 'Alice' })).status).toBe(401);
    vi.spyOn(sessions, 'sessionUser').mockResolvedValue(session);
    for (const confirm of [undefined, '', 'alice', 'Bob', ' Alice']) expect((await call({ confirm })).status).toBe(400);
    session.impersonating = true;
    expect((await call({ confirm: 'Alice' })).status).toBe(403);
    expect([count('daily', alice), count('blitz', alice), count('blitz_best', alice)]).toEqual([1, 2, 2]);
  });

  it("deletes only the player's daily games, runs and bests, and keeps the account", async () => {
    const { db, alice, bob, call, count, session } = setup();
    vi.spyOn(sessions, 'sessionUser').mockResolvedValue(session);
    const res = await call({ confirm: 'Alice' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ deleted: true });
    expect([count('daily', alice), count('blitz', alice), count('blitz_best', alice)]).toEqual([0, 0, 0]);
    expect([count('daily', bob), count('blitz', bob), count('blitz_best', bob)]).toEqual([1, 2, 2]);
    expect(db.prepare('SELECT username FROM users ORDER BY username').all()).toEqual([{ username: 'Alice' }, { username: 'Bob' }]);
    expect(db.prepare('SELECT COUNT(*) AS n FROM friends').get()).toEqual({ n: 1 });
  });
});
