import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { sendError } from '../utils/api-response.js';

interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
}

interface BucketEntry {
  count: number;
  resetAt: number;
}

/**
 * Lightweight zero-dependency fixed-window rate limiter for auth endpoints.
 * Automatically bypassed in NODE_ENV=test so automated test suites stay deterministic.
 */
export function createRateLimiter(options: RateLimitOptions) {
  const store = new Map<string, BucketEntry>();

  return (req: Request, res: Response, next: NextFunction): void => {
    if (env.NODE_ENV === 'test') {
      next();
      return;
    }

    const now = Date.now();
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${options.keyPrefix}:${clientIp}`;

    const existing = store.get(key);
    if (!existing || existing.resetAt <= now) {
      store.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSeconds = Math.ceil((existing.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfterSeconds));
      sendError(res, 'Too many requests. Please try again later.', 'RATE_LIMITED', 429);
      return;
    }

    existing.count += 1;
    next();
  };
}
