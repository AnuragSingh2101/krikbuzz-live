import { type Request, type Response, type NextFunction } from "express";

export interface RateLimitConfig {
  /** Maximum requests allowed within the window */
  max: number;
  /** Window duration in milliseconds */
  windowMs: number;
  /** Maximum tracked users before pruning stale entries (prevents unbounded memory growth) */
  maxTrackedUsers?: number;
}

/**
 * Default chat rate limit: 5 messages per 10 seconds per authenticated user.
 */
export const DEFAULT_RATE_LIMIT: RateLimitConfig = {
  max: 5,
  windowMs: 10_000,
  maxTrackedUsers: 10_000,
};

/**
 * In-memory sliding-window rate limiter.
 * Single-instance limitation: state is stored in process memory.
 * For multi-instance deployments, swap this store for Redis (e.g., INCR + PEXPIRE).
 */
export class InMemoryRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly config: Required<RateLimitConfig>;

  constructor(config: RateLimitConfig = DEFAULT_RATE_LIMIT) {
    this.config = {
      max: config.max,
      windowMs: config.windowMs,
      maxTrackedUsers: config.maxTrackedUsers ?? 10_000,
    };
  }

  check(
    key: string,
    now: number = Date.now()
  ): { allowed: boolean; retryAfterMs: number; remaining: number } {
    this.pruneIfNeeded(now);

    const windowStart = now - this.config.windowMs;
    const recent = (this.hits.get(key) ?? []).filter((ts) => ts > windowStart);

    if (recent.length >= this.config.max) {
      const oldest = recent[0] ?? now;
      const retryAfterMs = Math.max(1, oldest + this.config.windowMs - now);
      this.hits.set(key, recent);
      return { allowed: false, retryAfterMs, remaining: 0 };
    }

    recent.push(now);
    this.hits.set(key, recent);
    return {
      allowed: true,
      retryAfterMs: 0,
      remaining: Math.max(0, this.config.max - recent.length),
    };
  }

  reset(key?: string): void {
    if (key) {
      this.hits.delete(key);
    } else {
      this.hits.clear();
    }
  }

  private pruneIfNeeded(now: number): void {
    if (this.hits.size <= this.config.maxTrackedUsers) return;
    const windowStart = now - this.config.windowMs;
    for (const [key, timestamps] of this.hits.entries()) {
      const active = timestamps.filter((ts) => ts > windowStart);
      if (active.length === 0) {
        this.hits.delete(key);
      } else {
        this.hits.set(key, active);
      }
    }
  }
}

export const defaultChatLimiter = new InMemoryRateLimiter(DEFAULT_RATE_LIMIT);

/**
 * Express middleware enforcing per-authenticated-user rate limiting.
 * Must run AFTER `authenticate` so `req.user.id` is available.
 */
export function rateLimit(
  config: RateLimitConfig = DEFAULT_RATE_LIMIT,
  limiter?: InMemoryRateLimiter
): (req: Request, res: Response, next: NextFunction) => void {
  const store = limiter ?? new InMemoryRateLimiter(config);

  return (req: Request, res: Response, next: NextFunction): void => {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const result = store.check(userId);
    if (!result.allowed) {
      const retryAfterSeconds = Math.ceil(result.retryAfterMs / 1000);
      res.setHeader("Retry-After", String(retryAfterSeconds));
      res.status(429).json({
        error: "Rate limit exceeded. Please wait before sending another message.",
        retryAfterSeconds,
        retryAfterMs: result.retryAfterMs,
      });
      return;
    }

    next();
  };
}
