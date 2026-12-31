/** Public profiles (docs/profiles.md): one summary for first paint, and a day's rounds on tap. */
import type { Profile, ProfileDayDetail, ProfileQuiz, ProfileRun } from '../src/lib/api-types';
import { getQuiz } from '../src/lib/quiz';
import { dailySkill, puzzleMayBeLive } from '../src/lib/profile';
import type { RoundResult } from '../src/lib/scoring';
import { publicAvatar } from './avatars';
import { rankStatement, type RankRow } from './leaderboard';
import { getPair, stateFor } from './friends';
import { profileLearn } from './learn';
import { HttpError } from './http';

/** Runs sent per quiz (the most recent); the best run (`blitz_best`), the count and `pbBefore` cover the rest. */
export const PROFILE_RUNS = 500;

interface ProfileUser {
  id: string;
  username: string;
  image: string | null;
  created_at: string;
}

async function profileUser(db: D1Database, username: string): Promise<ProfileUser> {
  const u = await db
    .prepare('SELECT id, username, image, created_at FROM users WHERE username = ? AND username IS NOT NULL')
    .bind(username)
    .first<ProfileUser>();
  if (!u) throw new HttpError(404, 'No player with that name');
  return u;
}

interface RunRow {
  quiz: string;
  score: number;
  found: number;
  total: number;
  duration_ms: number;
  finished_at: number;
}

const toRun = (r: Omit<RunRow, 'quiz'>): ProfileRun => ({ at: r.finished_at, score: r.score, found: r.found, total: r.total, durationMs: r.duration_ms });

export async function profile(db: D1Database, username: string, viewerId: string | null, now = Date.now()): Promise<Profile> {
  const user = await profileUser(db, username);
  const [learn, daily, runs, pair] = await Promise.all([
    profileLearn(db, user.id, now),
    db.prepare('SELECT date, number, total, rounds FROM daily WHERE user_id = ? ORDER BY date').bind(user.id).all<{
      date: string;
      number: number;
      total: number;
      rounds: string;
    }>(),
    db
      .prepare(
        'SELECT quiz, score, found, total, duration_ms, finished_at FROM blitz WHERE user_id = ? AND finished_at IS NOT NULL ORDER BY finished_at'
      )
      .bind(user.id)
      .all<RunRow>(),
    viewerId && viewerId !== user.id ? getPair(db, viewerId, user.id) : Promise.resolve(null),
  ]);

  const byQuiz = new Map<string, RunRow[]>();
  for (const r of runs.results) {
    if (!getQuiz(r.quiz)) continue;
    const list = byQuiz.get(r.quiz);
    if (list) list.push(r);
    else byQuiz.set(r.quiz, [r]);
  }
  const quizzes = [...byQuiz.keys()];
  // Each quiz's best and global rank from blitz_best, all in one batch.
  const ranks = quizzes.length ? await db.batch<RankRow>(quizzes.map((q) => rankStatement(db, q, user.id))) : [];
  const results: ProfileQuiz[] = quizzes.map((q, i) => {
    const list = byQuiz.get(q)!;
    const best = ranks[i].results[0];
    const cut = list.slice(0, -PROFILE_RUNS);
    return {
      quiz: getQuiz(q)!.id,
      // blitz_best always has a row once a run is saved; the latest run only guards against a gap.
      best: toRun(best ?? list[list.length - 1]),
      rank: best?.rank ?? 0,
      players: best?.players ?? 0,
      runs: list.slice(-PROFILE_RUNS).map(toRun),
      pbBefore: cut.length ? cut.reduce((m, r) => Math.max(m, r.score), 0) : null,
      runCount: list.length,
    };
  });

  return {
    username: user.username,
    avatar: publicAvatar(user.image),
    since: Date.parse(user.created_at) || 0,
    relation: viewerId === null ? null : viewerId === user.id ? 'self' : stateFor(pair, viewerId),
    learn,
    daily: {
      days: daily.results.map((d) => ({ date: d.date, number: d.number, total: d.total })),
      skill: dailySkill(daily.results.flatMap((d) => JSON.parse(d.rounds) as RoundResult[])),
    },
    quizzes: results,
  };
}

/**
 * One day's rounds. While the puzzle may still be live somewhere, the countries are spoilers:
 * they're left out unless the viewer has finished that date's puzzle themselves (the owner
 * always has).
 */
export async function profileDay(db: D1Database, username: string, date: string, viewerId: string | null, now: number): Promise<ProfileDayDetail> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(400, 'Bad date');
  const user = await profileUser(db, username);
  const row = await db
    .prepare('SELECT date, number, total, rounds, finished_at FROM daily WHERE user_id = ? AND date = ?')
    .bind(user.id, date)
    .first<{ date: string; number: number; total: number; rounds: string; finished_at: number }>();
  if (!row) throw new HttpError(404, 'No game that day');
  let hidden = false;
  if (puzzleMayBeLive(date, now)) {
    const played = viewerId ? await db.prepare('SELECT 1 FROM daily WHERE user_id = ? AND date = ?').bind(viewerId, date).first() : null;
    hidden = !played;
  }
  const rounds = (JSON.parse(row.rounds) as RoundResult[]).map((r) => (hidden ? { ...r, countryId: null, guessId: null } : r));
  return { date: row.date, number: row.number, total: row.total, finishedAt: row.finished_at, rounds, hidden };
}
