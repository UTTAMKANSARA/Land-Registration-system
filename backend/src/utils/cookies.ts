import type { CookieOptions } from 'express';
import { env } from '../config/env.js';
import { parseDurationToMs } from './tokens.js';

export const REFRESH_COOKIE_PATH = '/api/v1/auth';

export function getRefreshCookieOptions(): CookieOptions {
  const isProduction = env.NODE_ENV === 'production';
  const sameSite = env.COOKIE_SAME_SITE ?? (isProduction ? 'strict' : 'lax');

  return {
    httpOnly: true,
    // Modern browsers reject SameSite=None cookies without Secure=true.
    secure: isProduction || sameSite === 'none',
    sameSite,
    path: REFRESH_COOKIE_PATH,
    maxAge: parseDurationToMs(env.REFRESH_TOKEN_EXPIRES_IN),
  };
}

export function getClearRefreshCookieOptions(): CookieOptions {
  const { maxAge: _maxAge, ...rest } = getRefreshCookieOptions();
  return rest;
}
