import type { DatabaseSync } from 'node:sqlite';
import { makeSignature } from 'better-auth/crypto';
import { describe, expect, it } from 'vitest';
import type { BoardEntry } from '../src/lib/api-types';
import { QUIZ_BY_ID } from '../src/lib/quiz';
import { board, encodeCursor, parseCursor, rankStatement, saveRun } from '../worker/leaderboard';
import { friendAction } from '../worker/friends';
import { getAuth } from '../worker/auth';
import worker, { type Env } from '../worker/index';
import { addRun, addUser, d1, migrateFrom, migratedDb } from './helpers/d1';

const europe = QUIZ_BY_ID.get('europe')!;

/** The old ranking's per-player best, straight from every run: the oracle blitz_best must match. */
const ORACLE_BEST = `SELECT user_id, quiz, id AS run_id, score, found, total, duration_ms, finished_at FROM (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY user_id, quiz ORDER BY score DESC, duration_ms ASC, finished_at ASC) AS n
    FROM blitz WHERE user_id IS NOT NULL AND finished_at IS NOT NULL
  ) WHERE n = 1 ORDER BY user_id, quiz`;
const ORACLE_RANKS = `SELECT u.username, RANK() OVER (ORDER BY b.score DESC, b.duration_ms ASC) AS rank
  FROM (${ORACLE_BEST}) b JOIN users u ON u.id = b.user_id
  WHERE b.quiz = ? ORDER BY b.score DESC, b.duration_ms ASC, b.finished_at ASC, b.user_id ASC`;

const stored = (raw: DatabaseSync) =>
  raw.prepare('SELECT user_id, quiz, run_id, score, found, total, duration_ms, finished_at FROM blitz_best ORDER BY user_id, quiz').all();

let n = 0;
/** POST /runs/:id/finish for a signed-in player: the run was started with their id. */
async function finish(raw: DatabaseSync, userId: string, score: number, durationMs: number, at: number, quiz = 'europe') {
  const id = `fin-${++n}`;
  raw.prepare('INSERT INTO blitz (id, user_id, quiz, started_at, total) VALUES (?, ?, ?, ?, 45)').run(id, userId, quiz, at - durationMs);
  const db = d1(raw);
  const write = db
    .prepare('UPDATE blitz SET finished_at = ?, found = 10, duration_ms = ?, score = ?, answers = ? WHERE id = ? AND finished_at IS NULL RETURNING *')
    .bind(at, durationMs, score, '[]', id);
  return saveRun<{ id: string }>(db, quiz, userId, id, score, write);
}

/** POST /runs/:id/claim: a guest's finished run given to a player. */
async function claim(raw: DatabaseSync, userId: string, score: number, durationMs: number, at: number, quiz = 'europe') {
  const id = addRun(raw, null, quiz, score, durationMs, at);
  const db = d1(raw);
  const write = db.prepare('UPDATE blitz SET user_id = ? WHERE id = ? AND user_id IS NULL').bind(userId, id);
  return saveRun(db, quiz, userId, id, score, write);
}

describe('blitz_best', () => {
  it('keeps Find It claims and Name It runs on separate boards for the same region', async () => {
    const raw = migratedDb();
    const ana = addUser(raw, 'ana');
    const bo = addUser(raw, 'bo');
    await finish(raw, ana, 1200, 30_000, 1000);
    await finish(raw, bo, 1300, 30_000, 2000);
    await claim(raw, ana, 1400, 30_000, 3000, 'find-europe');

    const db = d1(raw);
    const find = QUIZ_BY_ID.get('find-europe')!;
    expect(await board(db, europe, 'global', ana)).toMatchObject({ players: 2, me: { score: 1200, rank: 2 } });
    expect(await board(db, find, 'global', ana)).toMatchObject({ players: 1, me: { score: 1400, rank: 1 } });
    expect((await board(db, find, 'global', bo)).me).toBeNull();
  });

  it('always matches each player’s best run, through finishes and claims with ties', async () => {
    const raw = migratedDb();
    const [ana, bo] = ['ana', 'bo'].map((u) => addUser(raw, u));
    await finish(raw, ana, 3000, 100_000, 1000);
    await finish(raw, ana, 3000, 90_000, 2000); // same score, faster: replaces
    await finish(raw, ana, 3000, 95_000, 3000); // same score, slower: kept out
    await finish(raw, ana, 3000, 90_000, 4000); // equal score and time, later: the first stays
    await claim(raw, ana, 3000, 90_000, 500); // equal, but finished earlier (a guest run claimed late): wins the tie
    await finish(raw, ana, 2000, 50_000, 5000); // lower: kept out
    await finish(raw, ana, 4000, 200_000, 6000, 'asia'); // another quiz
    await claim(raw, bo, 1000, 60_000, 100);
    await finish(raw, bo, 1500, 70_000, 200);
    await claim(raw, bo, 1200, 10_000, 300);
    expect(stored(raw)).toEqual(raw.prepare(ORACLE_BEST).all());
    expect(raw.prepare('SELECT finished_at FROM blitz_best WHERE user_id = ? AND quiz = ?').get(ana, 'europe')).toEqual({ finished_at: 500 });
  });

  it('says when a run is a new best score, and the rank after it', async () => {
    const raw = migratedDb();
    const [ana, bo] = ['ana', 'bo'].map((u) => addUser(raw, u));
    addRun(raw, bo, 'europe', 2500, 60_000, 1);
    expect(await finish(raw, ana, 2000, 60_000, 10)).toMatchObject({ newBest: true, rank: 2, written: [{ score: 2000 }] });
    expect(await finish(raw, ana, 1000, 60_000, 20)).toMatchObject({ newBest: false, rank: 2 });
    // Same score, faster: becomes the stored best, but isn't a higher score (as before).
    expect(await finish(raw, ana, 2000, 50_000, 30)).toMatchObject({ newBest: false, rank: 2 });
    expect(await finish(raw, ana, 3000, 60_000, 40)).toMatchObject({ newBest: true, rank: 1 });
    expect(await claim(raw, ana, 3500, 60_000, 45)).toMatchObject({ newBest: true, rank: 1 });
    // A double submit writes nothing and leaves the best alone.
    const db = d1(raw);
    const again = await saveRun(db, 'europe', ana, 'fin-1', 2000, db.prepare('UPDATE blitz SET score = 1 WHERE id = ? AND finished_at IS NULL RETURNING *').bind('fin-1'));
    expect(again.written).toEqual([]);
    expect(stored(raw)).toEqual(raw.prepare(ORACLE_BEST).all());
  });

  it('is backfilled from the runs already there', () => {
    const raw = migratedDb('0005');
    const [ana, bo, cy] = ['ana', 'bo', 'cy'].map((u) => addUser(raw, u));
    const run = (u: string | null, quiz: string, score: number, d: number, at: number) => addRun(raw, u, quiz, score, d, at, 10, 45, false);
    run(ana, 'europe', 3000, 100_000, 1);
    run(ana, 'europe', 3000, 90_000, 2);
    run(ana, 'europe', 3000, 90_000, 3);
    run(ana, 'asia', 100, 1000, 4);
    run(bo, 'europe', 5000, 1000, 5);
    run(null, 'europe', 9999, 1000, 6); // a guest's
    raw.prepare('INSERT INTO blitz (id, user_id, quiz, started_at, total) VALUES (?, ?, ?, ?, 45)').run('open', cy, 'europe', 7); // unfinished
    migrateFrom(raw, '0005');
    const rows = stored(raw);
    expect(rows).toEqual(raw.prepare(ORACLE_BEST).all());
    expect(rows).toHaveLength(3);
    expect(rows.find((r) => r.user_id === ana && r.quiz === 'europe')).toMatchObject({ score: 3000, duration_ms: 90_000, finished_at: 2 });
  });
});

describe('global leaderboard', () => {
  /** 9 players; 700 × 3 is a tie across the first page boundary at page size 3, 500 × 2 across the third. */
  const setup = () => {
    const raw = migratedDb();
    const db = d1(raw);
    const scores: [string, number, number][] = [
      ['a', 900, 60_000],
      ['b', 800, 60_000],
      ['c', 700, 60_000],
      ['d', 700, 60_000],
      ['e', 700, 60_000],
      ['f', 700, 61_000], // same score, slower: no tie
      ['g', 600, 60_000],
      ['h', 500, 60_000],
      ['i', 500, 60_000],
    ];
    const ids: Record<string, string> = {};
    scores.forEach(([u, s, d], i) => {
      ids[u] = addUser(raw, u);
      addRun(raw, ids[u], 'europe', s, d, 1000 + i);
      addRun(raw, ids[u], 'europe', s - 100, d, 2000 + i); // a worse run each: never shown
    });
    return { raw, db, ids };
  };

  const walk = async (db: ReturnType<typeof d1>, userId: string | null, pageSize: number) => {
    const all: BoardEntry[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const page = await board(db, europe, 'global', userId, cursor, pageSize);
      expect(page.entries.length).toBeLessThanOrEqual(pageSize);
      expect(page.players).toBe(9);
      all.push(...page.entries);
      cursor = page.next;
      pages++;
    } while (cursor);
    return { all, pages };
  };

  it('pages through everyone once, in order, with RANK() ranks across page boundaries', async () => {
    const { raw, db } = setup();
    const oracle = raw.prepare(ORACLE_RANKS).all('europe');
    for (const size of [1, 2, 3, 4, 50]) {
      const { all, pages } = await walk(db, null, size);
      expect(all.map((e) => ({ username: e.username, rank: e.rank }))).toEqual(oracle);
      expect(pages).toBe(Math.ceil(9 / size));
    }
    expect(oracle.map((r) => r.rank)).toEqual([1, 2, 3, 3, 3, 6, 7, 8, 8]);
  });

  it('gives your row and global rank on every page', async () => {
    const { db, ids } = setup();
    const first = await board(db, europe, 'global', ids.e, null, 3);
    expect(first.me).toMatchObject({ username: 'e', rank: 3, score: 700 });
    expect(first.me).not.toHaveProperty('globalRank');
    const second = await board(db, europe, 'global', ids.i, first.next, 3);
    expect(second.me).toMatchObject({ username: 'i', rank: 8 });
    expect(await rankStatement(db, 'europe', ids.f).first()).toMatchObject({ rank: 6, players: 9 });
    expect((await board(db, europe, 'global', null)).me).toBeNull();
  });

  it('refuses a bad cursor', async () => {
    const { db } = setup();
    const ok = encodeCursor({ s: 700, d: 60_000, f: 1, u: 'x', r: 3, p: 3 });
    expect(parseCursor(ok)).toEqual({ s: 700, d: 60_000, f: 1, u: 'x', r: 3, p: 3 });
    const bad = ['', 'not base64!', 'e30', encodeCursor({ s: 1, d: 1, f: 1, u: '', r: 1, p: 1 }), btoa('{"s":1.5,"d":1,"f":1,"u":"x","r":1,"p":1}'), btoa('null'), 'x'.repeat(500)];
    for (const c of bad) await expect(board(db, europe, 'global', null, c)).rejects.toMatchObject({ status: 400 });
    expect(() => parseCursor(encodeCursor({ s: 1, d: 1, f: 1, u: 'x', r: 2, p: 1 }))).toThrow(/Bad cursor/);
  });
});

describe('friends leaderboard on blitz_best', () => {
  it('ranks the whole circle among itself, ties shared, with your global rank', async () => {
    const raw = migratedDb();
    const db = d1(raw);
    const NOW = 1_800_000_000_000;
    const [ana, bo, cy, di, ed] = ['ana', 'bo', 'cy', 'di', 'ed'].map((u) => addUser(raw, u));
    addRun(raw, ed, 'europe', 9000, 1000, 1); // not a friend: only in the global rank
    addRun(raw, bo, 'europe', 3000, 50_000, 2);
    addRun(raw, ana, 'europe', 3000, 50_000, 3);
    addRun(raw, cy, 'europe', 2000, 50_000, 4);
    for (const u of ['bo', 'cy', 'di']) {
      await friendAction(db, ana, u, 'request', NOW);
      await friendAction(db, [bo, cy, di][['bo', 'cy', 'di'].indexOf(u)], 'ana', 'accept', NOW);
    }
    const f = await board(db, europe, 'friends', ana, 'ignored', 1);
    expect(f.entries.map((e) => [e.rank, e.username])).toEqual([
      [1, 'bo'],
      [1, 'ana'],
      [3, 'cy'],
    ]);
    expect(f).toMatchObject({ players: 3, next: null, me: { username: 'ana', rank: 1, globalRank: 2 } });
  });
});

it('returns each player count and rank through the signed-in Worker routes', async () => {
  const raw = migratedDb();
  const ana = addUser(raw, 'ana');
  addRun(raw, addUser(raw, 'bo'), 'europe', 1000, 50_000, 1);
  const origin = 'http://localhost:4321';
  const secret = 'leaderboard-test-secret'.repeat(2);
  const env = { DB: d1(raw), BETTER_AUTH_URL: origin, BETTER_AUTH_SECRET: secret } as Env;
  const auth = await getAuth(env).$context;
  const session = await auth.internalAdapter.createSession(ana);
  const cookie = `globechan_session=${encodeURIComponent(`${session.token}.${await makeSignature(session.token, secret)}`)}`;
  const request = async (path: string, body?: object) => {
    const response = await worker.fetch(new Request(origin + '/api/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }) as never, env);
    expect(response.ok).toBe(true);
    return response.json();
  };

  const { runId } = await request('runs', { quiz: 'europe' }) as { runId: string };
  expect(await request(`runs/${runId}/finish`, { answers: [], durationMs: 0 })).toMatchObject({ saved: true, rank: 2 });
  expect(await request('leaderboard?quiz=europe')).toMatchObject({ players: 2, me: { username: 'ana', rank: 2 } });
  expect(await request('leaderboard?quiz=europe&scope=friends')).toMatchObject({
    players: 1,
    me: { username: 'ana', rank: 1, globalRank: 2 },
  });
  expect(await request('profile/ana')).toMatchObject({ quizzes: [{ quiz: 'europe', rank: 2, players: 2 }] });
});
