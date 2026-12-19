/** A D1Database over node:sqlite with every migration applied, for testing the Worker's queries. */
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
// The importable flavour of the Workers types, so they don't leak into the browser code's globals.
import type { D1Database } from '@cloudflare/workers-types/index.ts';

export function migratedDb(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (const f of readdirSync('migrations').filter((f) => f.endsWith('.sql')).sort()) db.exec(readFileSync(`migrations/${f}`, 'utf8'));
  return db;
}

class Stmt {
  constructor(
    readonly db: DatabaseSync,
    readonly sql: string,
    readonly params: SQLInputValue[] = []
  ) {}
  bind(...params: unknown[]) {
    return new Stmt(this.db, this.sql, params as SQLInputValue[]);
  }
  async first<T>() {
    return (this.db.prepare(this.sql).get(...this.params) ?? null) as T | null;
  }
  async all<T>() {
    return { results: this.db.prepare(this.sql).all(...this.params) as T[] };
  }
  async run() {
    const r = this.db.prepare(this.sql).run(...this.params);
    return { meta: { changes: Number(r.changes) } };
  }
}

export function d1(db: DatabaseSync): D1Database {
  return {
    prepare: (sql: string) => new Stmt(db, sql),
    batch: async (stmts: Stmt[]) => {
      db.exec('BEGIN');
      try {
        const out = stmts.map((s) =>
          /^\s*(SELECT|WITH)/i.test(s.sql) || /RETURNING/i.test(s.sql)
            ? { results: db.prepare(s.sql).all(...s.params) }
            : (db.prepare(s.sql).run(...s.params), { results: [] })
        );
        db.exec('COMMIT');
        return out;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  } as unknown as D1Database;
}

/** Adds a player with a username; returns their id. */
export function addUser(db: DatabaseSync, username: string, createdAt = '2026-12-16T10:00:00.000Z'): string {
  const id = `id-${username}`;
  db.prepare('INSERT INTO users (id, name, email, username, image, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    id,
    '',
    `${username}@x`,
    username,
    null,
    createdAt,
    createdAt
  );
  return id;
}

let runN = 0;
/** Adds a finished blitz run. */
export function addRun(db: DatabaseSync, userId: string | null, quiz: string, score: number, durationMs: number, at: number, found = 10, total = 45): void {
  db.prepare(
    'INSERT INTO blitz (id, user_id, quiz, started_at, finished_at, total, found, duration_ms, score, answers) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(`run-${++runN}`, userId, quiz, at - durationMs, at, total, found, durationMs, score, '[]');
}
