/** Browser client for the Worker API (worker/index.ts). */
import type {
  AdminUsers,
  Board,
  DailyDays,
  FinishedRun,
  FriendAction,
  FriendState,
  FriendsList,
  Me,
  Profile,
  ProfileDayDetail,
  Scope,
  StartedRun,
  UserSearch,
} from './api-types';
import type { QuizId, RunAnswer } from './blitz';
import type { DayRecord, RoundResult } from './scoring';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

async function call<T>(path: string, body?: unknown, timeoutMs = 10000): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new ApiError(0, 'Can’t reach the server. Check your connection?');
  }
  const data = await res.json().catch(() => null);
  // Our routes answer { error }, Better Auth's { message }.
  const err = data as { error?: string; message?: string } | null;
  if (!res.ok) throw new ApiError(res.status, err?.error ?? err?.message ?? 'Something went wrong');
  return data as T;
}

export const providerNames = { google: 'Google', discord: 'Discord', github: 'GitHub' } as const;
export type Provider = keyof typeof providerNames;
export type AvatarOptions = {
  providers: { id: Provider; avatar: string | null }[];
  selected: Provider | null;
};

export const api = {
  me: () => call<Me | null>('me'),
  /** Where to send the browser to sign in; it comes back to `returnTo`. */
  socialSignIn: (provider: Provider, returnTo: string) =>
    call<{ url: string }>('auth/sign-in/social', {
      provider,
      callbackURL: returnTo,
      errorCallbackURL: returnTo,
      disableRedirect: true,
    }),
  pickUsername: (username: string, avatarProvider: Provider | null) => call<Me>('username', { username, avatarProvider }),
  avatarOptions: () => call<AvatarOptions>('avatar-options'),
  setAvatar: (avatarProvider: Provider | null) => call<{ avatar: string | null }>('avatar', { avatarProvider }),
  /** Permanently deletes the player's daily games, blitz runs and bests. `confirm` is their username. */
  deleteData: (confirm: string) => call<{ deleted: true }>('delete-data', { confirm }),
  logout: () => call<{ success: boolean }>('auth/sign-out', {}),
  /** Short timeout: a run must not wait long for the server before it starts. */
  startRun: (quiz: QuizId) => call<StartedRun>('runs', { quiz }, 4000),
  finishRun: (runId: string, answers: RunAnswer[], durationMs: number) =>
    call<FinishedRun>(`runs/${runId}/finish`, { answers, durationMs }),
  claimRun: (runId: string) => call<FinishedRun>(`runs/${runId}/claim`, {}),
  dailyDays: () => call<DailyDays>('daily'),
  /** Returns the stored day, which is an earlier one if this date was already saved (first save wins). */
  saveDaily: (date: string, rounds: RoundResult[]) => call<DayRecord>('daily', { date, rounds }),
  /** `cursor`: the previous page's `next` (global only). */
  leaderboard: (quiz: QuizId, scope: Scope, cursor?: string) =>
    call<Board>(`leaderboard?quiz=${quiz}&scope=${scope}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`),
  friends: () => call<FriendsList>('friends'),
  searchUsers: (q: string) => call<UserSearch>(`friends/search?q=${encodeURIComponent(q)}`),
  friend: (action: FriendAction, username: string) => call<{ state: FriendState }>(`friends/${action}`, { username }),
  profile: (username: string) => call<Profile>(`profile/${encodeURIComponent(username)}`),
  profileDay: (username: string, date: string) => call<ProfileDayDetail>(`profile/${encodeURIComponent(username)}/day/${date}`),
  // Admin dashboard (docs/admin.md). The actions are Better Auth's admin plugin, owners only.
  adminUsers: (q: string, offset = 0) => call<AdminUsers>(`admin/users?q=${encodeURIComponent(q)}&offset=${offset}`),
  ban: (userId: string, banReason?: string) => call<unknown>('auth/admin/ban-user', banReason ? { userId, banReason } : { userId }),
  unban: (userId: string) => call<unknown>('auth/admin/unban-user', { userId }),
  impersonate: (userId: string) => call<unknown>('auth/admin/impersonate-user', { userId }),
  stopImpersonating: () => call<unknown>('auth/admin/stop-impersonating', {}),
};
