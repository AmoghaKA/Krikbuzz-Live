/**
 * Sliding-window rate limiter: max 5 messages per 10 seconds per user.
 * In-memory per backend process; keyed by authenticated user ID.
 */
export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

const MAX_MESSAGES = 5;
const WINDOW_MS = 10_000;

export class ChatRateLimiter {
  private readonly timestamps = new Map<string, number[]>();
  private readonly maxMessages: number;
  private readonly windowMs: number;

  constructor(maxMessages = MAX_MESSAGES, windowMs = WINDOW_MS) {
    this.maxMessages = maxMessages;
    this.windowMs = windowMs;
  }

  /** Check and consume one slot atomically (synchronous, no await between check and insert). */
  consume(userId: string, now = Date.now()): RateLimitResult {
    // Bound memory growth when many distinct users chat over long uptimes.
    if (this.timestamps.size > 1000) this.prune(now);
    const recent = (this.timestamps.get(userId) ?? []).filter((t) => now - t < this.windowMs);
    if (recent.length >= this.maxMessages) {
      const oldest = recent[0];
      const retryAfterSeconds = Math.max(1, Math.ceil((this.windowMs - (now - oldest)) / 1000));
      this.timestamps.set(userId, recent);
      return { allowed: false, retryAfterSeconds };
    }
    recent.push(now);
    this.timestamps.set(userId, recent);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  /** Remove stale entries periodically to avoid unbounded memory growth. */
  prune(now = Date.now()): void {
    for (const [userId, times] of this.timestamps) {
      const recent = times.filter((t) => now - t < this.windowMs);
      if (recent.length === 0) this.timestamps.delete(userId);
      else this.timestamps.set(userId, recent);
    }
  }
}

export const chatRateLimiter = new ChatRateLimiter();
