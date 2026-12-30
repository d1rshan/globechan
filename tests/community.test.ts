import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CommunityBoard } from '../src/lib/community';
import * as auth from '../worker/auth';
import worker, { type Env } from '../worker/index';
import { addUser, d1, migratedDb } from './helpers/d1';

const origin = 'http://localhost:4321';
const boardPath = '/api/community';
const draft = () => ({
  category: 'country', title: 'Explore Mexico', description: 'A little world for Mexico would be fun to explore.',
  question: false, requestId: crypto.randomUUID(),
});

function setup() {
  const db = migratedDb();
  const user = (username: string, role: auth.SessionUser['role'] = null): auth.SessionUser => ({
    id: addUser(db, username), username, role, image: null, impersonating: false,
  });
  const player = user('Player');
  const other = user('Another');
  const owner = user('Owner', 'owner');
  const admin = user('Admin', 'admin');
  const users = new Map([player, other, owner, admin].map(p => [p.username!, p]));
  users.set('pending', { ...other, username: null });
  users.set('impersonating', { ...owner, impersonating: true });
  vi.spyOn(auth, 'sessionUser').mockImplementation(async (_env, req) => users.get(req.headers.get('Cookie') ?? '') ?? null);
  const env = { DB: d1(db) } as unknown as Env;
  const call = (path = boardPath, as?: string, data?: unknown, headers?: HeadersInit): Promise<Response> => {
    const all = new Headers(headers);
    if (data !== undefined) all.set('Content-Type', 'application/json');
    if (as) all.set('Cookie', as);
    return worker.fetch(new Request(origin + path, {
      headers: all, method: data === undefined ? 'GET' : 'POST', body: data === undefined ? undefined : JSON.stringify(data),
    }) as never, env);
  };
  const create = async (as = 'Player', details = draft()) => {
    const res = await call(boardPath, as, details);
    expect(res.status).toBe(201);
    return ((await res.json()) as { id: string }).id;
  };
  const board = async (search = '', as?: string) => {
    const res = await call(boardPath + search, as);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    return await res.json() as CommunityBoard;
  };
  const vote = (id: string, as: string | undefined, voted: boolean) => call(`${boardPath}/${id}/vote`, as, { voted });
  const mod = (id: string, as: string | undefined, action: unknown) => call(`${boardPath}/${id}/moderate`, as, action);
  return { db, env, player, call, create, board, vote, mod };
}

describe('community board', () => {
  let s: ReturnType<typeof setup>;

  beforeEach(() => { s = setup(); });
  afterEach(() => {
    vi.restoreAllMocks();
    s.db.close();
  });

  it('is public and restricts writes to named, non-impersonating players', async () => {
    expect(await s.board()).toEqual({ ideas: [], more: false });
    const id = await s.create();
    for (const [as, status] of [[undefined, 401], ['pending', 401], ['impersonating', 403]] as const) {
      expect((await s.call(boardPath, as, draft())).status).toBe(status);
      expect((await s.vote(id, as, true)).status).toBe(status);
      expect((await s.mod(id, as, { hidden: true })).status).toBe(status);
    }
    for (const as of [undefined, 'Player', 'Admin', 'impersonating']) {
      expect((await s.call(boardPath + '?hidden=1', as)).status).toBe(403);
    }
    for (const as of ['Player', 'Admin']) {
      expect((await s.mod(id, as, { status: 'planned' })).status).toBe(403);
      expect((await s.call(boardPath, as, { ...draft(), question: true })).status).toBe(403);
    }
    expect((await s.call(boardPath, 'Player', draft(), { 'Sec-Fetch-Site': 'cross-site' })).status).toBe(403);
  });

  it('validates requests and applies per-account write limits', async () => {
    for (const overrides of [
      { title: '   ' }, { title: '🌍🌍🌍' }, { description: 'short' }, { category: 'constructor' },
      { title: 'line\nbreak' }, { requestId: 'invalid' }, { question: 'yes' },
    ]) {
      expect((await s.call(boardPath, 'Player', { ...draft(), ...overrides })).status).toBe(400);
    }
    expect((await s.call(boardPath, 'Player', { ...draft(), description: 'a'.repeat(9000) })).status).toBe(413);
    expect((await s.call(boardPath + '?page=-1')).status).toBe(400);
    expect((await s.call(boardPath + '?category=unknown')).status).toBe(400);
    const limit = vi.fn(async ({ key }: { key: string }) => ({ success: !key.startsWith('community-author:') }));
    s.env.AUTH_LIMITER = { limit };
    expect((await s.call(boardPath, 'Player', draft())).status).toBe(429);
    expect(limit).toHaveBeenCalledWith({ key: 'community-author:' + s.player.id });
  });

  it('deduplicates concurrent submits by account and exposes only board fields', async () => {
    const details = { ...draft(), title: '<b>Explore Mexico</b>' };
    const [id, retry] = await Promise.all([s.create('Player', details), s.create('Player', details)]);
    expect(retry).toBe(id);
    expect((await s.call(boardPath, 'Player', { ...details, title: 'A different title' })).status).toBe(409);
    expect(await s.create('Another', details)).not.toBe(id);
    const { ideas } = await s.board('?category=country');
    expect(ideas).toHaveLength(2);
    expect(ideas.find(idea => idea.id === id)).toEqual({
      id, category: 'country', title: details.title, description: details.description, question: false,
      status: 'open', pinned: false, voted: false, votes: 0,
    });
    expect((await s.board('?category=bug')).ideas).toHaveLength(0);
  });

  it('sets and clears one vote per account through retries and concurrent writes', async () => {
    const id = await s.create();
    const writes = await Promise.all([
      s.vote(id, 'Player', true), s.vote(id, 'Player', true), s.vote(id, 'Another', true),
    ]);
    expect(writes.every(res => res.ok)).toBe(true);
    expect((await s.board()).ideas[0]).toMatchObject({ votes: 2, voted: false });
    expect((await s.board('', 'Player')).ideas[0]).toMatchObject({ votes: 2, voted: true });
    const removals = await Promise.all([s.vote(id, 'Player', false), s.vote(id, 'Player', false)]);
    for (const res of removals) expect(await res.json()).toEqual({ votes: 1, voted: false });
    expect((await s.board('', 'Another')).ideas[0]).toMatchObject({ votes: 1, voted: true });
    s.db.prepare('DELETE FROM users WHERE id = ?').run(s.player.id);
    expect((await s.board()).ideas[0]).toMatchObject({ id, votes: 1 });
    expect((await s.vote(crypto.randomUUID(), 'Another', true)).status).toBe(404);
  });

  it('lets the owner change status, replace a pin and restore hidden ideas with their votes', async () => {
    const normal = await s.create();
    const first = await s.create('Owner', { ...draft(), question: true, title: 'First community question' });
    const second = await s.create('Owner', { ...draft(), question: true, title: 'Second community question' });
    expect((await s.mod(first, 'Owner', { pinned: true })).status).toBe(200);
    expect((await s.mod(normal, 'Owner', { pinned: true })).status).toBe(409);
    expect((await s.board()).ideas[0]).toMatchObject({ id: first, pinned: true });
    const pins = await Promise.all([s.mod(first, 'Owner', { pinned: true }), s.mod(second, 'Owner', { pinned: true })]);
    expect(pins.every(res => res.ok)).toBe(true);
    const { ideas } = await s.board();
    expect(ideas.filter(idea => idea.pinned).map(idea => idea.id)).toEqual([second]);
    expect((await s.mod(second, 'Owner', { status: 'in-progress' })).status).toBe(200);
    expect((await s.vote(second, 'Player', true)).status).toBe(200);
    expect((await s.mod(second, 'Owner', { hidden: true })).status).toBe(200);
    expect((await s.mod(second, 'Owner', { pinned: true })).status).toBe(409);
    expect((await s.vote(second, 'Player', false)).status).toBe(404);
    expect((await s.board()).ideas.some(idea => idea.id === second)).toBe(false);
    expect((await s.board('?hidden=1', 'Owner')).ideas).toMatchObject([{ id: second, status: 'in-progress', votes: 1, pinned: false }]);
    expect((await s.mod(second, 'Owner', { hidden: false })).status).toBe(200);
    expect((await s.board()).ideas.find(idea => idea.id === second)).toMatchObject({ votes: 1, pinned: false });
  });

  it('pages consistent results and sorts by votes or newest across a filter', async () => {
    const ids = [];
    for (let n = 0; n < 22; n++) ids.push(await s.create('Player', { ...draft(), title: `Suggestion ${n}` }));
    s.db.prepare('UPDATE community_ideas SET created_at = rowid').run();
    await s.vote(ids[0], 'Another', true);
    const top = await s.board('?category=country');
    expect(top.ideas[0].id).toBe(ids[0]);
    expect(top.more).toBe(true);
    const newest = await s.board('?sort=new');
    const second = await s.board('?sort=new&page=1');
    expect(newest.ideas.map(idea => idea.id)).toEqual(ids.slice(2).reverse());
    expect(second.ideas.map(idea => idea.id)).toEqual(ids.slice(0, 2).reverse());
    expect(second.more).toBe(false);
  });
});
