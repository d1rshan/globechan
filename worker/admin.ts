/**
 * The admin dashboard's user list (docs/admin.md). It goes through the admin plugin's own
 * list-users endpoint, which checks the caller's role on the server; this only shapes the
 * query and trims what goes back to the browser.
 */
import { publicAvatar } from './avatars';
import { isAPIError } from 'better-auth/api';
import type { AdminUser, AdminUsers } from '../src/lib/api-types';
import { getAuth, sessionUser, staffRole, type AuthEnv } from './auth';
import { HttpError } from './http';

export const ADMIN_PAGE = 50;

interface PluginUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  createdAt: Date | string;
  username?: string | null;
  country?: string | null;
  role?: string | null;
  banned?: boolean | null;
  banReason?: string | null;
}

/**
 * Accounts, newest first, 50 a page. `q` with an @ searches emails, otherwise usernames
 * (anywhere in them; it's a LIKE, so `_` and `%` are wildcards).
 */
export async function listUsers(env: AuthEnv, req: Request, q: string, offset: number): Promise<AdminUsers> {
  // A plain player (or guest) is turned away before Better Auth's list-users, which would refuse them too.
  const viewer = await sessionUser(env, req);
  if (!viewer) throw new HttpError(401, 'Sign in first');
  if (!viewer.role) throw new HttpError(403, 'Not allowed');

  const search = q.trim().replace(/^@/, '').slice(0, 64);
  const where = !search
    ? {}
    : search.includes('@')
      ? { searchField: 'email' as const, searchOperator: 'contains' as const, searchValue: search }
      : { filterField: 'username', filterOperator: 'contains' as const, filterValue: search };
  let res: { users: PluginUser[]; total: number };
  try {
    res = (await getAuth(env).api.listUsers({
      headers: req.headers,
      query: { limit: ADMIN_PAGE, offset, sortBy: 'createdAt', sortDirection: 'desc', ...where },
    })) as unknown as { users: PluginUser[]; total: number };
  } catch (e) {
    if (isAPIError(e)) throw new HttpError(e.statusCode, e.message || 'Not allowed');
    throw e;
  }
  // list-users answers a database error with an empty list. Unsearched, there's always at
  // least the viewer, so empty means it failed.
  if (!search && res.total === 0) {
    console.error('admin list-users came back empty');
    throw new HttpError(500, 'Couldn’t load accounts');
  }
  const users = res.users.map(
    (u): AdminUser => ({
      id: u.id,
      username: u.username ?? null,
      name: u.name,
      email: u.email,
      avatar: publicAvatar(u.image),
      createdAt: new Date(u.createdAt).getTime(),
      country: u.country ?? null,
      role: staffRole(u.role),
      banned: Boolean(u.banned),
      banReason: u.banned ? (u.banReason ?? null) : null,
    })
  );
  const end = offset + users.length;
  return { users, total: res.total, next: end < res.total && users.length > 0 ? end : null, viewer: viewer.role };
}
