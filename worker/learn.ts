/**
 * Learn mode on the server (docs/learn.md): signed-in players' records and day rows (the
 * `learn` and `learn_days` tables, migrations/0008). Answers are applied with the same
 * functions as in the browser (src/lib/learn.ts), so both sides agree.
 */
import type { ProfileLearn } from '../src/lib/api-types';
import {
  applyAnswers,
  learnSkill,
  learnTiles,
  mergeState,
  passportEntries,
  recordKey,
  type LearnAnswer,
  type LearnDay,
  type LearnRecord,
  type LearnState,
  type Skill,
} from '../src/lib/learn';
import { streakToday } from '../src/lib/profile';

interface RecordRow {
  country: string;
  skill: Skill;
  seen_at: number;
  last_at: number;
  attempts: number;
  correct: number;
  streak: number;
  recent: number;
  days: number;
  last_day: string | null;
  avg_ms: number;
  unlocked_at: number | null;
}
interface DayRow {
  date: string;
  rounds: number;
  correct: number;
  new_countries: number;
  active_ms: number;
}

const toRecord = (r: RecordRow): LearnRecord => ({
  seenAt: r.seen_at,
  lastAt: r.last_at,
  attempts: r.attempts,
  correct: r.correct,
  streak: r.streak,
  recent: r.recent,
  days: r.days,
  lastDay: r.last_day,
  avgMs: r.avg_ms,
  unlockedAt: r.unlocked_at,
});
const toDay = (d: DayRow): LearnDay => ({ date: d.date, rounds: d.rounds, correct: d.correct, newCountries: d.new_countries, activeMs: d.active_ms });

export async function loadLearn(db: D1Database, userId: string): Promise<LearnState> {
  const [recs, days] = await db.batch<RecordRow | DayRow>([
    db.prepare('SELECT * FROM learn WHERE user_id = ?').bind(userId),
    db.prepare('SELECT * FROM learn_days WHERE user_id = ? ORDER BY date').bind(userId),
  ]);
  const state: LearnState = { records: {}, days: {} };
  for (const r of recs.results as RecordRow[]) state.records[recordKey(r.country, r.skill)] = toRecord(r);
  for (const d of days.results as DayRow[]) state.days[d.date] = toDay(d);
  return state;
}

/**
 * Writes absolute values worked out from what was read, so a retried sync (or the same
 * answers sent twice at once) writes the same rows again. An older write never replaces a
 * newer record. The rows go in as one JSON array per table, so a big sync is two queries,
 * not hundreds (D1 caps queries per request). The SELECT needs a WHERE for SQLite to let an
 * upsert follow it: it skips a guest merge (?3) already applied, checked inside the batch's
 * transaction so a retry can't slip in between the read and the write.
 */
const NOT_MERGED = 'NOT EXISTS (SELECT 1 FROM learn_merges WHERE user_id = ?1 AND merge_id = ?3)';
const UPSERT_RECORDS = `INSERT INTO learn (user_id, country, skill, seen_at, last_at, attempts, correct, streak, recent, days, last_day, avg_ms, unlocked_at)
  SELECT ?1, j.value ->> 0, j.value ->> 1, j.value ->> 2, j.value ->> 3, j.value ->> 4, j.value ->> 5, j.value ->> 6, j.value ->> 7,
    j.value ->> 8, j.value ->> 9, j.value ->> 10, j.value ->> 11 FROM json_each(?2) j WHERE ${NOT_MERGED}
  ON CONFLICT (user_id, country, skill) DO UPDATE SET seen_at = excluded.seen_at, last_at = excluded.last_at, attempts = excluded.attempts,
    correct = excluded.correct, streak = excluded.streak, recent = excluded.recent, days = excluded.days, last_day = excluded.last_day,
    avg_ms = excluded.avg_ms, unlocked_at = excluded.unlocked_at
  WHERE excluded.last_at >= learn.last_at`;
const UPSERT_DAYS = `INSERT INTO learn_days (user_id, date, rounds, correct, new_countries, active_ms)
  SELECT ?1, j.value ->> 0, j.value ->> 1, j.value ->> 2, j.value ->> 3, j.value ->> 4 FROM json_each(?2) j WHERE ${NOT_MERGED}
  ON CONFLICT (user_id, date) DO UPDATE SET rounds = excluded.rounds, correct = excluded.correct,
    new_countries = excluded.new_countries, active_ms = excluded.active_ms`;

async function write(db: D1Database, userId: string, state: LearnState, keys: Set<string>, dates: Set<string>, mergeId = ''): Promise<void> {
  const recs = [...keys].map((k) => {
    const r = state.records[k];
    const [country, skill] = k.split(':');
    return [country, skill, r.seenAt, r.lastAt, r.attempts, r.correct, r.streak, r.recent, r.days, r.lastDay, r.avgMs, r.unlockedAt];
  });
  const days = [...dates].map((date) => {
    const d = state.days[date];
    return [date, d.rounds, d.correct, d.newCountries, d.activeMs];
  });
  const stmts: D1PreparedStatement[] = [];
  if (recs.length) stmts.push(db.prepare(UPSERT_RECORDS).bind(userId, JSON.stringify(recs), mergeId));
  if (days.length) stmts.push(db.prepare(UPSERT_DAYS).bind(userId, JSON.stringify(days), mergeId));
  if (mergeId) stmts.push(db.prepare('INSERT OR IGNORE INTO learn_merges (user_id, merge_id, at) VALUES (?, ?, ?)').bind(userId, mergeId, Date.now()));
  if (stmts.length) await db.batch(stmts);
}

/** Applies a sync's answers. Returns how many were new to the server. */
export async function saveAnswers(db: D1Database, userId: string, answers: LearnAnswer[]): Promise<number> {
  const state = await loadLearn(db, userId);
  const applied = applyAnswers(state, answers);
  await write(
    db,
    userId,
    state,
    new Set(applied.map((a) => recordKey(a.answer.id, a.answer.skill))),
    new Set(applied.map((a) => a.answer.day))
  );
  return applied.length;
}

/**
 * A guest's progress, added to the account they just signed in to, once per `mergeId` (the
 * browser keeps it until the merge's response arrives, so a retry sends the same id). Returns
 * the account's state as stored.
 */
export async function mergeGuest(db: D1Database, userId: string, guest: LearnState, mergeId: string): Promise<LearnState> {
  const state = mergeState(await loadLearn(db, userId), guest);
  // The merged record is newer-or-equal by construction, so the last_at guard lets it through.
  await write(db, userId, state, new Set(Object.keys(guest.records)), new Set(Object.keys(guest.days)), mergeId);
  // Read back: if this id was merged before, nothing was written and `state` counts it twice.
  return loadLearn(db, userId);
}

/** The profile's Learn section; levels are worked out now, since confidence fades. */
export async function profileLearn(db: D1Database, userId: string, now: number): Promise<ProfileLearn> {
  const state = await loadLearn(db, userId);
  const days = Object.values(state.days);
  const entries = passportEntries(state.records, now);
  const last = days.length ? days[days.length - 1].date : null;
  return {
    days,
    countries: entries,
    tiles: learnTiles(entries, days, streakToday(last, now)),
    skill: learnSkill(state.records),
  };
}
