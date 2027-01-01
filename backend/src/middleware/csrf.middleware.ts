import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { sendError } from '../utils/api-response.js';

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '').toLowerCase();
}

/**
 * Verifies the Origin header (when present) matches the configured FRONTEND_URL
 * on cookie-authenticated endpoints (refresh, logout) as defense-in-depth against CSRF.
 */
export function verifyTrustedOrigin(req: Request, res: Response, next: NextFunction): void {
  const originHeader = req.headers.origin;
  if (!originHeader) {
    next();
    return;
  }

  const allowedOrigin = normalizeOrigin(env.FRONTEND_URL);
  const requestOrigin = normalizeOrigin(originHeader);

  if (requestOrigin !== allowedOrigin) {
    sendError(res, 'Cross-site request origin is not allowed', 'CSRF_ORIGIN_MISMATCH', 403);
    return;
  }

  next();
}
