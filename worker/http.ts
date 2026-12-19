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

export function json(data: unknown, status = 200, extra?: Headers): Response {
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

export async function limit(limiter: RateLimiter | undefined, req: Request, what: string): Promise<void> {
  if (!limiter) return;
  const ip = req.headers.get('CF-Connecting-IP') ?? 'local';
  const { success } = await limiter.limit({ key: `${what}:${ip}` });
  if (!success) throw new HttpError(429, 'Slow down a little and try again in a minute');
}
