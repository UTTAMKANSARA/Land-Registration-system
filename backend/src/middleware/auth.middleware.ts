import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { users } from '../db/schema/users.schema.js';
import type { AuthenticatedUser, UserRole } from '../types/auth.types.js';
import { sendError } from '../utils/api-response.js';
import { verifyAccessToken } from '../utils/tokens.js';

export type UserLookupFn = (userId: string) => Promise<AuthenticatedUser | null>;

const defaultLookupUser: UserLookupFn = async (userId: string) => {
  const db = getDb();
  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      role: users.role,
      status: users.status,
      emailVerifiedAt: users.emailVerifiedAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  return user ?? null;
};

let userLookup: UserLookupFn = defaultLookupUser;

export function setAuthUserLookup(customLookup: UserLookupFn): void {
  userLookup = customLookup;
}

export function resetAuthUserLookup(): void {
  userLookup = defaultLookupUser;
}

function extractBearerToken(authorizationHeader: string | undefined): string | null {
  if (!authorizationHeader) {
    return null;
  }

  const parts = authorizationHeader.trim().split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    return null;
  }

  return parts[1];
}

export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = extractBearerToken(req.headers.authorization);

  if (!token) {
    sendError(res, 'Authentication required', 'UNAUTHORIZED', 401);
    return;
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    sendError(res, 'Invalid or expired access token', 'INVALID_TOKEN', 401);
    return;
  }

  let user: AuthenticatedUser | null;
  try {
    user = await userLookup(payload.sub);
  } catch (error) {
    next(error);
    return;
  }

  if (!user) {
    sendError(res, 'Authentication required', 'UNAUTHORIZED', 401);
    return;
  }

  if (user.status === 'BLOCKED') {
    sendError(res, 'Your account has been blocked', 'ACCOUNT_BLOCKED', 403);
    return;
  }

  if (user.status !== 'ACTIVE') {
    sendError(res, 'Your account is inactive', 'ACCOUNT_INACTIVE', 403);
    return;
  }

  // Always trust the role loaded from the database rather than stale claims or client input.
  req.user = user;
  next();
}

export function authorizeRoles(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      sendError(res, 'Authentication required', 'UNAUTHORIZED', 401);
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      sendError(res, 'You do not have permission to perform this action', 'FORBIDDEN', 403);
      return;
    }

    next();
  };
}
