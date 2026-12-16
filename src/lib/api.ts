/** Browser client for the Worker API (worker/index.ts). */
import type { Board, FinishedRun, Me, Period, StartedRun } from './api-types';
import type { QuizId, RunAnswer } from './speedrun';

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
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string } | null)?.error ?? 'Something went wrong');
  return data as T;
}

export const api = {
  me: () => call<Me | null>('me'),
  signup: (username: string, password: string) => call<Me>('signup', { username, password }),
  login: (username: string, password: string) => call<Me>('login', { username, password }),
  logout: () => call<{ ok: true }>('logout', {}),
  /** Short timeout: a run must not wait long for the server before it starts. */
  startRun: (quiz: QuizId) => call<StartedRun>('runs', { quiz }, 4000),
  finishRun: (runId: string, answers: RunAnswer[], durationMs: number) =>
    call<FinishedRun>(`runs/${runId}/finish`, { answers, durationMs }),
  claimRun: (runId: string) => call<FinishedRun>(`runs/${runId}/claim`, {}),
  leaderboard: (quiz: QuizId, period: Period) => call<Board>(`leaderboard?quiz=${quiz}&period=${period}`),
};
