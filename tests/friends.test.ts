import { describe, expect, it } from 'vitest';
import { QUIZ_BY_ID } from '../src/lib/quiz';
import { board, rankStatement } from '../worker/leaderboard';
import {
  FRIEND_CAP,
  REASK_MS,
  friendAction,
  incomingCount,
  listFriends,
  planRequest,
  searchPattern,
  searchUsers,
  stateFor,
  type FriendRow,
} from '../worker/friends';
import { addRun, addUser, d1, migratedDb } from './helpers/d1';

const NOW = Date.UTC(2027, 0, 10, 12);
const row = (from: string, status: FriendRow['status'], respondedAt: number | null = null): FriendRow => ({
  from_user: from,
  to_user: from === 'a' ? 'b' : 'a',
  status,
  created_at: NOW - 1000,
  responded_at: respondedAt,
});

describe('friend states', () => {
  it('shows each side its view of the pair, and a decline as nothing to both', () => {
    expect(stateFor(null, 'a')).toBe('none');
    expect(stateFor(row('a', 'pending'), 'a')).toBe('outgoing');
    expect(stateFor(row('a', 'pending'), 'b')).toBe('incoming');
    expect(stateFor(row('a', 'accepted'), 'b')).toBe('friends');
    expect(stateFor(row('a', 'declined'), 'a')).toBe('none');
    expect(stateFor(row('a', 'declined'), 'b')).toBe('none');
  });

  it('plans "add friend" from the current row', () => {
    expect(planRequest(null, 'a', NOW)).toEqual({ plan: 'ask', state: 'outgoing' });
    expect(planRequest(row('a', 'pending'), 'a', NOW)).toEqual({ plan: 'none', state: 'outgoing' });
    // They asked first: asking back accepts.
    expect(planRequest(row('b', 'pending'), 'a', NOW)).toEqual({ plan: 'accept', state: 'friends' });
    expect(planRequest(row('b', 'accepted'), 'a', NOW)).toEqual({ plan: 'none', state: 'friends' });
    // Declined recently: looks like it went through, changes nothing.
    expect(planRequest(row('a', 'declined', NOW - REASK_MS + 1), 'a', NOW)).toEqual({ plan: 'none', state: 'outgoing' });
    expect(planRequest(row('a', 'declined', NOW - REASK_MS), 'a', NOW)).toEqual({ plan: 'ask', state: 'outgoing' });
    // The one who declined can change their mind at any time.
    expect(planRequest(row('b', 'declined', NOW), 'a', NOW)).toEqual({ plan: 'ask', state: 'outgoing' });
  });

  it('builds a safe prefix pattern', () => {
    expect(searchPattern('ab')).toBe('ab%');
    expect(searchPattern(' @Ab_c ')).toBe('Ab\\_c%');
    expect(searchPattern('a')).toBeNull();
    expect(searchPattern('a%b')).toBeNull();
    expect(searchPattern("x' OR 1")).toBeNull();
  });
});

describe('friends table', () => {
  const setup = () => {
    const raw = migratedDb();
    const db = d1(raw);
    const ana = addUser(raw, 'ana');
    const bo = addUser(raw, 'bo');
    const cy = addUser(raw, 'Cyrus');
    return { raw, db, ana, bo, cy };
  };

  it('allows one row per pair, whichever way it points', () => {
    const { raw, ana, bo } = setup();
    raw.prepare(`INSERT INTO friends VALUES (?, ?, 'pending', 1, NULL)`).run(ana, bo);
    expect(() => raw.prepare(`INSERT INTO friends VALUES (?, ?, 'pending', 1, NULL)`).run(bo, ana)).toThrow(/UNIQUE/);
    expect(() => raw.prepare(`INSERT INTO friends VALUES (?, ?, 'pending', 1, NULL)`).run(ana, ana)).toThrow(/CHECK/);
  });

  it('requests, accepts and removes', async () => {
    const { db, ana, bo } = setup();
    expect(await friendAction(db, ana, 'BO', 'request', NOW)).toBe('outgoing');
    expect(await incomingCount(db, bo)).toBe(1);
    expect(await listFriends(db, bo)).toEqual({ friends: [], incoming: [{ username: 'ana', avatar: null }], outgoing: [] });
    expect(await listFriends(db, ana)).toMatchObject({ outgoing: [{ username: 'bo' }] });
    expect(await friendAction(db, bo, 'ana', 'accept', NOW)).toBe('friends');
    expect(await incomingCount(db, bo)).toBe(0);
    expect((await listFriends(db, ana)).friends).toEqual([{ username: 'bo', avatar: null }]);
    expect(await friendAction(db, ana, 'bo', 'remove', NOW)).toBe('none');
    expect(await listFriends(db, bo)).toEqual({ friends: [], incoming: [], outgoing: [] });
  });

  it('turns asking back into an accept', async () => {
    const { db, ana, bo } = setup();
    await friendAction(db, ana, 'bo', 'request', NOW);
    expect(await friendAction(db, bo, 'ana', 'request', NOW)).toBe('friends');
    expect((await listFriends(db, ana)).friends).toHaveLength(1);
  });

  it('declines silently, with a week before asking again', async () => {
    const { db, ana, bo } = setup();
    await friendAction(db, ana, 'bo', 'request', NOW);
    expect(await friendAction(db, bo, 'ana', 'decline', NOW)).toBe('none');
    // The sender sees no request (and no "declined"), and asking again changes nothing.
    expect(await listFriends(db, ana)).toEqual({ friends: [], incoming: [], outgoing: [] });
    expect(await friendAction(db, ana, 'bo', 'request', NOW + 1000)).toBe('outgoing');
    expect(await incomingCount(db, bo)).toBe(0);
    expect((await searchUsers(db, ana, 'bo')).users[0].state).toBe('none');
    // A week on, it goes through.
    expect(await friendAction(db, ana, 'bo', 'request', NOW + REASK_MS)).toBe('outgoing');
    expect(await incomingCount(db, bo)).toBe(1);
  });

  it('cancels a request', async () => {
    const { db, ana, bo } = setup();
    await friendAction(db, ana, 'bo', 'request', NOW);
    expect(await friendAction(db, ana, 'bo', 'cancel', NOW)).toBe('none');
    expect(await incomingCount(db, bo)).toBe(0);
    // Only your own request: the receiver can't "cancel" it into nothing.
    await friendAction(db, ana, 'bo', 'request', NOW);
    expect(await friendAction(db, bo, 'ana', 'cancel', NOW)).toBe('incoming');
  });

  it('refuses unknown players, yourself, and a full friends list', async () => {
    const { raw, db, ana } = setup();
    await expect(friendAction(db, ana, 'nobody', 'request', NOW)).rejects.toThrow(/No player/);
    await expect(friendAction(db, ana, 'ana', 'request', NOW)).rejects.toThrow(/you/);
    for (let i = 0; i < FRIEND_CAP; i++) {
      const id = addUser(raw, `p${i}x`);
      raw.prepare(`INSERT INTO friends VALUES (?, ?, 'accepted', 1, 1)`).run(ana, id);
    }
    await expect(friendAction(db, ana, 'bo', 'request', NOW)).rejects.toThrow(/up to/);
  });

  it('searches by prefix, ignoring case, without you', async () => {
    const { db, ana, bo } = setup();
    await friendAction(db, bo, 'ana', 'request', NOW);
    expect((await searchUsers(db, ana, 'cy')).users).toEqual([{ username: 'Cyrus', avatar: null, state: 'none' }]);
    expect((await searchUsers(db, ana, 'BO')).users).toEqual([{ username: 'bo', avatar: null, state: 'incoming' }]);
    expect((await searchUsers(db, ana, 'an')).users).toEqual([]);
    expect((await searchUsers(db, ana, '_')).users).toEqual([]);
  });
});

describe('friends leaderboard', () => {
  it('ranks you and your friends among yourselves, and keeps your global rank', async () => {
    const raw = migratedDb();
    const db = d1(raw);
    const [ana, bo, cy, di] = ['ana', 'bo', 'cy', 'di'].map((u) => addUser(raw, u));
    addRun(raw, cy, 'europe', 4000, 100_000, 1);
    addRun(raw, ana, 'europe', 3000, 100_000, 2);
    addRun(raw, ana, 'europe', 2000, 100_000, 3);
    addRun(raw, bo, 'europe', 2500, 100_000, 4);
    addRun(raw, di, 'europe', 1000, 100_000, 5);
    addRun(raw, null, 'europe', 9999, 100_000, 6); // a guest's: never ranked
    await friendAction(db, ana, 'bo', 'request', NOW);
    await friendAction(db, bo, 'ana', 'accept', NOW);
    await friendAction(db, ana, 'di', 'request', NOW); // pending: not a friend yet

    const europe = QUIZ_BY_ID.get('europe')!;
    const global = await board(db, europe, 'global', ana);
    expect(global.entries.map((e) => [e.rank, e.username])).toEqual([
      [1, 'cy'],
      [2, 'ana'],
      [3, 'bo'],
      [4, 'di'],
    ]);
    expect(global.players).toBe(4);

    const friends = await board(db, europe, 'friends', ana);
    expect(friends.entries.map((e) => [e.rank, e.username, e.score])).toEqual([
      [1, 'ana', 3000],
      [2, 'bo', 2500],
    ]);
    expect(friends.players).toBe(2);
    expect(friends.me).toMatchObject({ rank: 1, globalRank: 2, username: 'ana' });
    expect(global.me).toMatchObject({ rank: 2, username: 'ana' });
    expect(global.me).not.toHaveProperty('globalRank');

    expect(friends.next).toBeNull();
    expect(await rankStatement(db, 'europe', bo).first()).toMatchObject({ rank: 3, players: 4 });
  });
});
