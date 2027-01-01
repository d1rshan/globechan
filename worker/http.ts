/** Small HTTP helpers shared by the Worker's route modules. */

export interface RateLimiter {
  limit(o: { key: string }): Promise<{ success: boolean }>;
}

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

export function json(data: unknown, status = 200, extra?: HeadersInit): Response {
  const headers = new Headers(extra);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify(data), { status, headers });
}

export async function body<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new HttpError(400, 'Bad request');
  }
}

export async function limit(limiter: RateLimiter | undefined, req: Request, what: string, userId?: string): Promise<void> {
  if (!limiter) return;
  // Use a verified account where available so players on the same network get their own allowance.
  const caller = userId ? `user:${userId}` : `ip:${req.headers.get('CF-Connecting-IP') ?? 'local'}`;
  const { success } = await limiter.limit({ key: `${what}:${caller}` });
  if (!success) throw new HttpError(429, 'Slow down a little and try again in a minute');
}
