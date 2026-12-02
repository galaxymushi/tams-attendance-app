// Simple per-instance sliding-window rate limiter for login and kiosk endpoints.

interface Bucket {
  count: number;
  resetAt: number;
}

const globalForRl = globalThis as typeof globalThis & {
  __tamsRateLimitMap?: Map<string, Bucket>;
};

const buckets =
  globalForRl.__tamsRateLimitMap ?? (globalForRl.__tamsRateLimitMap = new Map<string, Bucket>());

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { ok: true } | { ok: false; retryAfterSeconds: number } {
  const now = Date.now();
  if (buckets.size > 2000) {
    for (const [k, b] of buckets.entries()) {
      if (b.resetAt <= now) buckets.delete(k);
    }
  }
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true };
  }
  if (existing.count >= limit) {
    return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
  }
  existing.count += 1;
  return { ok: true };
}

export function resetRateLimit(key: string) {
  buckets.delete(key);
}
