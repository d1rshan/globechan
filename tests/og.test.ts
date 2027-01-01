import { describe, expect, it } from 'vitest';
import { profileMeta } from '../worker/og';
import worker, { type Env } from '../worker/index';
import { addRun, addUser, d1, migratedDb } from './helpers/d1';

const NOW = Date.parse('2027-01-10T13:00:00Z');
const ORIGIN = 'https://globechan.lol';

function addDay(db: ReturnType<typeof migratedDb>, userId: string, date: string) {
  db.prepare('INSERT INTO daily (user_id, date, number, total, rounds, finished_at) VALUES (?, ?, 1, 4000, ?, 1)').run(userId, date, '[]');
}

describe('profile link previews', () => {
  it('is null for no such player', async () => {
    expect(await profileMeta(d1(migratedDb()), 'nobody', ORIGIN, NOW)).toBeNull();
  });

  it('does not reuse the static validator or cache a named profile with generic metadata', async () => {
    const env = {
      DB: d1(migratedDb()),
      ASSETS: {
        fetch(request: Request) {
          expect(new URL(request.url).pathname).toBe('/u/');
          expect(request.headers.has('If-None-Match')).toBe(false);
          expect(request.headers.has('If-Modified-Since')).toBe(false);
          expect(request.headers.has('Range')).toBe(false);
          return new Response('<title>Profile | globechan</title>', {
            headers: {
              'Content-Type': 'text/html',
              'Cache-Control': 'public, max-age=0',
              ETag: '"template"',
              'Last-Modified': 'Wed, 30 Dec 2026 12:00:00 GMT',
            },
          });
        },
      },
    } as unknown as Env;
    const request = new Request(`${ORIGIN}/u/nobody`, {
      headers: { 'If-None-Match': '"template"', 'If-Modified-Since': 'Wed, 30 Dec 2026 12:00:00 GMT', Range: 'bytes=0-15' },
    });
    const response = await worker.fetch(request as never, env);
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.has('ETag')).toBe(false);
    expect(response.headers.has('Last-Modified')).toBe(false);
    expect(await response.text()).toBe('<title>Profile | globechan</title>');
  });

  it('names a new player with no games', async () => {
    const db = migratedDb();
    addUser(db, 'Ana');
    expect(await profileMeta(d1(db), 'ana', ORIGIN, NOW)).toEqual({
      title: 'Ana | globechan',
      description: 'Ana plays globechan, a geography game on a 3D globe.',
      url: 'https://globechan.lol/u/Ana',
    });
  });

  it('sums up daily games and the world Name It best, with its rank', async () => {
    const db = migratedDb();
    const ana = addUser(db, 'ana');
    const bo = addUser(db, 'bo');
    for (const d of ['2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10']) addDay(db, ana, d);
    addRun(db, ana, 'europe', 900, 60_000, 1, 45, 45); // a full region, but world comes first
    addRun(db, ana, 'world', 500, 723_000, 2, 142, 195);
    addRun(db, bo, 'world', 800, 600_000, 3, 190, 195);
    const meta = await profileMeta(d1(db), 'ana', ORIGIN, NOW);
    expect(meta?.description).toBe('ana on globechan. 4 daily puzzles played, a 4-day streak. World Name It best: 142/195 in 12:03, #2 of 2.');
  });

  it('falls back to the best region, and to the best streak once the current one is over', async () => {
    const db = migratedDb();
    const ana = addUser(db, 'ana');
    addDay(db, ana, '2026-12-01');
    addDay(db, ana, '2026-12-02');
    addRun(db, ana, 'asia', 100, 300_000, 1, 10, 48);
    addRun(db, ana, 'oceania', 100, 90_000, 2, 9, 14);
    const meta = await profileMeta(d1(db), 'ana', ORIGIN, NOW);
    expect(meta?.description).toBe('ana on globechan. 2 daily puzzles played, best streak 2 days. Oceania Name It best: 9/14 in 1:30.');
  });
});
