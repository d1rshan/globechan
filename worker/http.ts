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

export async function body<T>(req: Request, maxBytes?: number): Promise<T> {
  try {
    if (maxBytes !== undefined && req.body) {
      let bytes = 0;
      const bounded = req.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, controller) {
          bytes += chunk.byteLength;
          if (bytes > maxBytes) throw new HttpError(413, 'This request is too large');
          controller.enqueue(chunk);
        },
      }));
      return (await new Response(bounded).json()) as T;
    }
    return (await req.json()) as T;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, 'Bad request');
  }
}

export async function limit(limiter: RateLimiter | undefined, req: Request, what: string, accountId?: string): Promise<void> {
  if (!limiter) return;
  const key = accountId ?? req.headers.get('CF-Connecting-IP') ?? 'local';
  const { success } = await limiter.limit({ key: `${what}:${key}` });
  if (!success) throw new HttpError(429, 'Slow down a little and try again in a minute');
}
