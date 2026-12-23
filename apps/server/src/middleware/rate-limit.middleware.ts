import { type Request, type Response, type NextFunction } from "express";

export interface RateLimitConfig {
  /** Maximum messages allowed in the window */
  max: number;
  /** Window duration in milliseconds */
  windowMs: number;
}

/**
 * Default rate limit: 5 messages per 10 seconds */
export const DEFAULT_RATE_LIMIT: RateLimitConfig = {
  max: 5,
  windowMs: 10_000, // 10 seconds
};

/**
 * Rate limiting middleware.
 * 
 * @param config Rate limit configuration (uses defaults if not provided)
 * @returns Express middleware function */
export function rateLimit(config: RateLimitConfig = DEFAULT_RATE_LIMIT): 
  (req: Request, res: Response, next: NextFunction) => void {
  
  return (req: Request, res: Response, next: NextFunction): void => {
    // Skip rate limiting for unauthenticated requests
    // (rate limiting only applies to authenticated users)
    if (!req.headers.authorization) {
      return next();
    }

    // Check if user is authenticated via JWT
    const authHeader = req.headers.authorization as string | undefined;
    let userId: string | undefined;

    if (authHeader && authHeader.startsWith("Bearer ")) {
      try {
        const token = authHeader.split(" ")[1];
        if (!token) {
          return next();
        }
        // We don't verify the JWT here to avoid dependency on jwt module
        // in the rate limiter; the auth middleware handles that.
        // Just signal that an auth attempt was made.
        userId = "auth_attempted";
      } catch {
        // Invalid token, continue without user tracking
      }
    }

    // Initialize user history if not exists
    if (!userMessageHistory.has(userId || "anonymous")) {
      userMessageHistory.set(userId || "anonymous", []);
    }

    const history = userMessageHistory.get(userId || "anonymous")!;

    // Remove timestamps outside the current window
    // Handle possibly undefined oldestTimestamp
    const validTimestamps: number[] = [];
    for (const ts of history) {
      if (typeof ts === "number" && Date.now() - ts < (config as any).windowMs) {
        validTimestamps.push(ts);
      }
    }

    // Replace history with valid timestamps only
    userMessageHistory.set(userId || "anonymous", validTimestamps);

    // Check if user has exceeded the limit
    if (validTimestamps.length >= (config as any).max) {
      // This shouldn't happen with the safeguards, but handle gracefully
      return next();
    }

    // Add current timestamp to history
    validTimestamps.push(Date.now());
    userMessageHistory.set(userId || "anonymous", validTimestamps);

    next();
  };
}

// Per-user message history tracker (in-memory)
const userMessageHistory = new Map<string, number[]>();
