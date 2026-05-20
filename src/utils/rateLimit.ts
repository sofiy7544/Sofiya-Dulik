/**
 * Per-key sliding window rate limiter (in-memory).
 * Enough for a single-instance bot. For HA, replace with Redis.
 */
export class RateLimiter {
  private readonly windowMs: number;
  private readonly limit: number;
  private readonly hits: Map<string, number[]> = new Map();

  constructor(limit: number, windowMs = 60_000) {
    this.limit = limit;
    this.windowMs = windowMs;
  }

  tryConsume(key: string): { allowed: boolean; retryAfterMs: number } {
    const now = Date.now();
    const cutoff = now - this.windowMs;
    const arr = (this.hits.get(key) ?? []).filter((t) => t > cutoff);

    if (arr.length >= this.limit) {
      const retryAfterMs = arr[0] + this.windowMs - now;
      this.hits.set(key, arr);
      return { allowed: false, retryAfterMs: Math.max(0, retryAfterMs) };
    }

    arr.push(now);
    this.hits.set(key, arr);
    return { allowed: true, retryAfterMs: 0 };
  }
}
