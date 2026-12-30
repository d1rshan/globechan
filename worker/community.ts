import {
  IDEA_LIMITS, isCategory, isIdeaStatus,
  type BoardQuery, type CommunityBoard, type Idea,
} from '../src/lib/community';
import { HttpError, body } from './http';

const PAGE_SIZE = 20;
export const IDEA_ID = '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const requestIdPattern = new RegExp(`^${IDEA_ID}$`);

type IdeaRow = Omit<Idea, 'question' | 'pinned' | 'voted'> & { question: number; pinned: number; voted: number };
type Vote = Pick<Idea, 'votes' | 'voted'>;
type VoteRow = { votes: number; voted: number };

const voteFields = `
  (SELECT count(*) FROM community_votes v WHERE v.idea_id = i.id) AS votes,
  EXISTS(SELECT 1 FROM community_votes v WHERE v.idea_id = i.id AND v.user_id = ?) AS voted`;

export function boardQuery(url: URL): BoardQuery {
  const category = url.searchParams.get('category');
  const page = Number(url.searchParams.get('page') ?? 0);
  if (category !== null && !isCategory(category)) throw new HttpError(400, 'Unknown category');
  if (!Number.isSafeInteger(page) || page < 0 || page > Math.floor(Number.MAX_SAFE_INTEGER / PAGE_SIZE)) {
    throw new HttpError(400, 'Unknown page');
  }
  return { category, page, sort: url.searchParams.get('sort') === 'new' ? 'new' : 'top', hidden: url.searchParams.get('hidden') === '1' };
}

export async function listIdeas(db: D1Database, userId: string | null, query: BoardQuery): Promise<CommunityBoard> {
  const category = query.category === null ? '' : 'AND i.category = ?';
  const order = query.sort === 'new' ? '' : 'votes DESC,';
  const { results } = await db.prepare(`
    SELECT i.id, i.category, i.title, i.description, i.status, i.question, i.pinned, ${voteFields}
    FROM community_ideas i
    WHERE i.hidden = ? ${category}
    ORDER BY i.pinned DESC, ${order} i.created_at DESC, i.id DESC
    LIMIT ? OFFSET ?
  `).bind(userId, Number(query.hidden), ...(query.category === null ? [] : [query.category]), PAGE_SIZE + 1, query.page * PAGE_SIZE).all<IdeaRow>();
  return {
    ideas: results.slice(0, PAGE_SIZE).map(i => ({ ...i, question: Boolean(i.question), pinned: Boolean(i.pinned), voted: Boolean(i.voted) })),
    more: results.length > PAGE_SIZE,
  };
}

export async function createIdea(db: D1Database, userId: string, owner: boolean, req: Request): Promise<{ id: string }> {
  const fields = (await body<Partial<Record<'category' | 'title' | 'description' | 'question' | 'requestId', unknown>>>(req, 8192)) ?? {};
  if (!isCategory(fields.category)) throw new HttpError(400, 'Choose a category');
  if (typeof fields.requestId !== 'string' || !requestIdPattern.test(fields.requestId)) throw new HttpError(400, 'Invalid request ID');
  if (typeof fields.question !== 'boolean') throw new HttpError(400, 'Invalid idea type');
  if (fields.question && !owner) throw new HttpError(403, 'Only the owner can post a community question');
  const title = typeof fields.title === 'string' ? fields.title.trim() : '';
  const description = typeof fields.description === 'string' ? fields.description.trim() : '';
  if ([...title].length < IDEA_LIMITS.titleMin || title.length > IDEA_LIMITS.titleMax || /[\u0000-\u001f]/.test(title)) {
    throw new HttpError(400, 'Give your idea a title of 5–90 characters');
  }
  if ([...description].length < IDEA_LIMITS.descriptionMin || description.length > IDEA_LIMITS.descriptionMax ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(description)) {
    throw new HttpError(400, 'Describe your idea in 10–1,000 characters');
  }
  // A retry after a lost response returns the same idea; the key belongs to this account.
  const [, matched] = await db.batch<{ id: string; category: string; title: string; description: string; question: number }>([
    db.prepare(`INSERT INTO community_ideas (id, author_id, request_id, category, title, description, question, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (author_id, request_id) DO NOTHING`)
      .bind(crypto.randomUUID(), userId, fields.requestId, fields.category, title, description, Number(fields.question), Date.now()),
    db.prepare('SELECT id, category, title, description, question FROM community_ideas WHERE author_id = ? AND request_id = ?')
      .bind(userId, fields.requestId),
  ]);
  const idea = matched.results[0];
  if (idea.category !== fields.category || idea.title !== title || idea.description !== description || Boolean(idea.question) !== fields.question) {
    throw new HttpError(409, 'This draft has already been posted. Change it and try again.');
  }
  return { id: idea.id };
}

export async function voteOnIdea(db: D1Database, userId: string, id: string, req: Request): Promise<Vote> {
  const { voted } = (await body<{ voted?: unknown }>(req, 1024)) ?? {};
  if (typeof voted !== 'boolean') throw new HttpError(400, 'Choose whether to upvote');
  const write = voted
    ? db.prepare(`INSERT INTO community_votes (idea_id, user_id)
        SELECT id, ? FROM community_ideas WHERE id = ? AND hidden = 0
        ON CONFLICT (idea_id, user_id) DO NOTHING`).bind(userId, id)
    : db.prepare(`DELETE FROM community_votes WHERE user_id = ? AND idea_id IN
        (SELECT id FROM community_ideas WHERE id = ? AND hidden = 0)`).bind(userId, id);
  const [, read] = await db.batch<VoteRow>([
    write,
    db.prepare(`SELECT ${voteFields} FROM community_ideas i WHERE i.id = ? AND i.hidden = 0`).bind(userId, id),
  ]);
  const row = read.results[0];
  if (!row) throw new HttpError(404, 'This idea is no longer on the board');
  return { votes: row.votes, voted: Boolean(row.voted) };
}

export async function moderateIdea(db: D1Database, id: string, req: Request): Promise<void> {
  const action = (await body<Partial<Record<'status' | 'hidden' | 'pinned', unknown>>>(req, 1024)) ?? {};
  if (Object.keys(action).length !== 1) throw new HttpError(400, 'Choose one moderation action');

  if (action.pinned === true) {
    // Replace the old pin only if the requested idea can be pinned, in the same transaction.
    const [, pin] = await db.batch<{ id: string }>([
      db.prepare(`UPDATE community_ideas SET pinned = 0 WHERE pinned = 1 AND id <> ?
        AND EXISTS (SELECT 1 FROM community_ideas WHERE id = ? AND question = 1 AND hidden = 0)`).bind(id, id),
      db.prepare('UPDATE community_ideas SET pinned = 1 WHERE id = ? AND question = 1 AND hidden = 0 RETURNING id').bind(id),
    ]);
    if (!pin.results.length) throw new HttpError(409, 'Only a visible community question can be pinned');
    return;
  }

  let update: D1PreparedStatement;
  if (action.pinned === false) {
    update = db.prepare('UPDATE community_ideas SET pinned = 0 WHERE id = ?').bind(id);
  } else if (typeof action.hidden === 'boolean') {
    update = db.prepare('UPDATE community_ideas SET hidden = ?, pinned = 0 WHERE id = ?').bind(Number(action.hidden), id);
  } else if (isIdeaStatus(action.status)) {
    update = db.prepare('UPDATE community_ideas SET status = ? WHERE id = ?').bind(action.status, id);
  } else {
    throw new HttpError(400, 'Unknown moderation action');
  }
  if (!(await update.run()).meta.changes) throw new HttpError(404, 'Idea not found');
}
