/**
 * Link previews for profiles (docs/profiles.md#link-previews). Every /u/<username> is one
 * static page, so its title and description are the same for everyone; the Worker rewrites
 * them per player, so a shared profile link shows the player's name and a few stats.
 */
import type { ProfileDay } from '../src/lib/api-types';
import { formatClock, getQuiz } from '../src/lib/quiz';
import { dailyTiles } from '../src/lib/profile';
import { rankStatement, type RankRow } from './leaderboard';

export interface PageMeta {
  title: string;
  description: string;
  url: string;
}

interface BestRow {
  quiz: string;
  score: number;
  found: number;
  total: number;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/** A player's title and description, or null for no such player (the page shows its own not-found). */
export async function profileMeta(db: D1Database, username: string, origin: string, now: number): Promise<PageMeta | null> {
  const user = await db
    .prepare('SELECT id, username FROM users WHERE username = ? AND username IS NOT NULL')
    .bind(username)
    .first<{ id: string; username: string }>();
  if (!user) return null;
  const [daily, bests] = await db.batch([
    db.prepare('SELECT date, number, total FROM daily WHERE user_id = ?').bind(user.id),
    db.prepare('SELECT quiz, score, found, total FROM blitz_best WHERE user_id = ?').bind(user.id),
  ]);

  const parts: string[] = [];
  const days = daily.results as ProfileDay[];
  if (days.length) {
    const t = dailyTiles(days, now);
    let line = `${plural(t.played, 'daily puzzle')} played`;
    if (t.currentStreak > 1) line += `, a ${t.currentStreak}-day streak`;
    else if (t.maxStreak > 1) line += `, best streak ${t.maxStreak} days`;
    parts.push(`${line}.`);
  }
  // World if they've played it, else the quiz they got furthest through.
  const best = (bests.results as BestRow[])
    .filter((b) => getQuiz(b.quiz))
    .sort((a, b) => +(getQuiz(b.quiz)!.region === 'world') - +(getQuiz(a.quiz)!.region === 'world') || b.found / b.total - a.found / a.total || b.score - a.score)[0];
  if (best) {
    const r = await rankStatement(db, best.quiz, user.id).first<RankRow>();
    if (r) {
      const quiz = getQuiz(best.quiz)!;
      let line = `${quiz.name} ${quiz.mode === 'find' ? 'Find It' : 'Name It'} best: ${r.found}/${r.total} in ${formatClock(r.duration_ms)}`;
      if (r.players > 1) line += `, #${r.rank} of ${r.players.toLocaleString('en-US')}`;
      parts.push(`${line}.`);
    }
  }

  return {
    title: `${user.username} | globechan`,
    description: parts.length ? `${user.username} on globechan. ${parts.join(' ')}` : `${user.username} plays globechan, a geography game on a 3D globe.`,
    url: `${origin}/u/${encodeURIComponent(user.username)}`,
  };
}

/** The profile page with `meta` in its title, description and Open Graph / Twitter tags. */
export function withMeta(page: Response, meta: PageMeta): Response {
  const content = (value: string) => ({
    element: (el: Element) => {
      el.setAttribute('content', value);
    },
  });
  const out = new HTMLRewriter()
    .on('title', {
      element: (el) => {
        el.setInnerContent(meta.title);
      },
    })
    .on('meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]', content(meta.description))
    .on('meta[property="og:title"], meta[name="twitter:title"]', content(meta.title))
    // Profiles are noindex, so the layout leaves og:url out; a preview still wants the player's address.
    .on('meta[property="og:title"]', {
      element: (el) => {
        el.after(`<meta property="og:url" content="${escapeAttr(meta.url)}" />`, { html: true });
      },
    })
    .transform(page);
  // The static page's ETag would let a client keep an old player's stats after a 304.
  const res = new Response(out.body, out);
  res.headers.delete('ETag');
  return res;
}

const escapeAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

