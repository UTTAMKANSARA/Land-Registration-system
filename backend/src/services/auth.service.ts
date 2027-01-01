import { randomUUID } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { env } from '../config/env.js';
import { getDb } from '../db/index.js';
import { auditLogs } from '../db/schema/system.schema.js';
import {
  citizenProfiles,
  emailVerificationTokens,
  passwordResetTokens,
  refreshTokens,
  users,
} from '../db/schema/users.schema.js';
import { AppError } from '../middleware/error.middleware.js';
import type { SafeUser } from '../types/auth.types.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import {
  generateOpaqueToken,
  hashToken,
  parseDurationToMs,
  signAccessToken,
} from '../utils/tokens.js';
import type { LoginInput, RegisterInput } from '../validators/auth.validator.js';
import { sendPasswordResetEmail, sendVerificationEmail } from './email.service.js';

export type UserEntity = typeof users.$inferSelect;

export function toSafeUser(user: UserEntity): SafeUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone ?? null,
    role: user.role,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt ?? null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function futureDateFromDuration(duration: string): Date {
  return new Date(Date.now() + parseDurationToMs(duration));
}

export interface AuthSessionResult {
  accessToken: string;
  refreshToken: string;
  user: SafeUser;
}

export async function registerUser(input: RegisterInput): Promise<{ user: SafeUser }> {
  const db = getDb();
  const passwordHash = await hashPassword(input.password);
  const rawVerificationToken = generateOpaqueToken();
  const verificationTokenHash = hashToken(rawVerificationToken);
  const verificationExpiresAt = futureDateFromDuration(env.EMAIL_VERIFICATION_EXPIRES_IN);

  let createdUser: UserEntity;
  try {
    createdUser = await db.transaction(async (tx) => {
      const [existingByEmail] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, input.email))
        .limit(1);

      if (existingByEmail) {
        throw new AppError('An account with this email already exists', 409, 'EMAIL_ALREADY_EXISTS');
      }

      if (input.phone) {
        const [existingByPhone] = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.phone, input.phone))
          .limit(1);

        if (existingByPhone) {
          throw new AppError(
            'An account with this phone number already exists',
            409,
            'PHONE_ALREADY_EXISTS',
          );
        }
      }

      // Public registration ALWAYS assigns CITIZEN and leaves emailVerifiedAt null.
      const [user] = await tx
        .insert(users)
        .values({
          fullName: input.fullName,
          email: input.email,
          phone: input.phone ?? null,
          passwordHash,
          role: 'CITIZEN',
          status: 'ACTIVE',
          emailVerifiedAt: null,
        })
        .returning();

      if (input.address && input.districtId) {
        await tx.insert(citizenProfiles).values({
          userId: user.id,
          dateOfBirth: input.dateOfBirth ?? null,
          address: input.address,
          districtId: input.districtId,
        });
      }

      await tx.insert(emailVerificationTokens).values({
        userId: user.id,
        tokenHash: verificationTokenHash,
        expiresAt: verificationExpiresAt,
      });

      return user;
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    const pgError = error as { code?: string; cause?: { code?: string; constraint_name?: string }; constraint_name?: string };
    const code = pgError.code ?? pgError.cause?.code;
    if (code === '23505') {
      const constraint = pgError.constraint_name ?? pgError.cause?.constraint_name ?? '';
      if (constraint.includes('phone')) {
        throw new AppError('An account with this phone number already exists', 409, 'PHONE_ALREADY_EXISTS');
      }
      throw new AppError('An account with this email already exists', 409, 'EMAIL_ALREADY_EXISTS');
    }

    throw error;
  }

  // Best-effort email dispatch after commit (never returns token in API response).
  await sendVerificationEmail(createdUser.email, rawVerificationToken).catch(() => {});

  return { user: toSafeUser(createdUser) };
}

export async function loginUser(input: LoginInput): Promise<AuthSessionResult> {
  const db = getDb();

  const [user] = await db.select().from(users).where(eq(users.email, input.email)).limit(1);

  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const isPasswordValid = await verifyPassword(user.passwordHash, input.password);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (user.status === 'BLOCKED') {
    throw new AppError('Your account has been blocked', 403, 'ACCOUNT_BLOCKED');
  }

  if (user.status !== 'ACTIVE') {
    throw new AppError('Your account is inactive', 403, 'ACCOUNT_INACTIVE');
  }

  if (env.EMAIL_VERIFICATION_REQUIRED && !user.emailVerifiedAt) {
    throw new AppError(
      'Please verify your email address before signing in',
      403,
      'EMAIL_NOT_VERIFIED',
    );
  }

  const rawRefreshToken = generateOpaqueToken();
  const refreshTokenHash = hashToken(rawRefreshToken);
  const tokenFamilyId = randomUUID();
  const expiresAt = futureDateFromDuration(env.REFRESH_TOKEN_EXPIRES_IN);

  await db.insert(refreshTokens).values({
    userId: user.id,
    tokenHash: refreshTokenHash,
    tokenFamilyId,
    expiresAt,
  });

  const accessToken = signAccessToken({ sub: user.id, role: user.role });

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    user: toSafeUser(user),
  };
}

export async function rotateRefreshToken(
  rawRefreshToken: string,
  ipAddress?: string,
): Promise<AuthSessionResult> {
  const db = getDb();
  const tokenHash = hashToken(rawRefreshToken);
  const now = new Date();

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, tokenHash))
      .for('update')
      .limit(1);

    if (!existing) {
      throw new AppError('Invalid refresh token', 401, 'INVALID_REFRESH_TOKEN');
    }

    // Reuse detection: revoked or already-rotated token presented again.
    if (existing.revokedAt !== null || existing.replacedByTokenId !== null) {
      await tx
        .update(refreshTokens)
        .set({ revokedAt: now })
        .where(
          and(
            eq(refreshTokens.tokenFamilyId, existing.tokenFamilyId),
            isNull(refreshTokens.revokedAt),
          ),
        );

      await tx.insert(auditLogs).values({
        actorUserId: existing.userId,
        action: 'REFRESH_TOKEN_REUSE_DETECTED',
        entityType: 'refresh_token_family',
        entityId: existing.tokenFamilyId,
        ipAddress: ipAddress ?? null,
      });

      throw new AppError(
        'Refresh token reuse detected. Please sign in again.',
        401,
        'REFRESH_TOKEN_REUSED',
      );
    }

    if (existing.expiresAt <= now) {
      await tx
        .update(refreshTokens)
        .set({ revokedAt: now })
        .where(eq(refreshTokens.id, existing.id));

      throw new AppError('Refresh token has expired', 401, 'REFRESH_TOKEN_EXPIRED');
    }

    const [user] = await tx
      .select()
      .from(users)
      .where(eq(users.id, existing.userId))
      .limit(1);

    if (!user) {
      throw new AppError('Invalid refresh token', 401, 'INVALID_REFRESH_TOKEN');
    }

    if (user.status === 'BLOCKED') {
      throw new AppError('Your account has been blocked', 403, 'ACCOUNT_BLOCKED');
    }

    if (user.status !== 'ACTIVE') {
      throw new AppError('Your account is inactive', 403, 'ACCOUNT_INACTIVE');
    }

    const newRawRefreshToken = generateOpaqueToken();
    const newRefreshTokenHash = hashToken(newRawRefreshToken);
    const newExpiresAt = futureDateFromDuration(env.REFRESH_TOKEN_EXPIRES_IN);

    const [newToken] = await tx
      .insert(refreshTokens)
      .values({
        userId: user.id,
        tokenHash: newRefreshTokenHash,
        tokenFamilyId: existing.tokenFamilyId,
        expiresAt: newExpiresAt,
      })
      .returning();

    await tx
      .update(refreshTokens)
      .set({
        revokedAt: now,
        replacedByTokenId: newToken.id,
        lastUsedAt: now,
      })
      .where(eq(refreshTokens.id, existing.id));

    const accessToken = signAccessToken({ sub: user.id, role: user.role });

    return {
      accessToken,
      refreshToken: newRawRefreshToken,
      user: toSafeUser(user),
    };
  });
}

export async function logoutUser(rawRefreshToken: string | undefined): Promise<void> {
  if (!rawRefreshToken) {
    return;
  }

  const db = getDb();
  const tokenHash = hashToken(rawRefreshToken);

  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(refreshTokens.tokenHash, tokenHash), isNull(refreshTokens.revokedAt)));
}

export async function logoutAllDevices(userId: string): Promise<void> {
  const db = getDb();

  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
}

export async function sendEmailVerification(email: string): Promise<void> {
  const db = getDb();

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

  // Avoid account enumeration
  if (!user || user.emailVerifiedAt || user.status !== 'ACTIVE') {
    return;
  }

  const rawToken = generateOpaqueToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = futureDateFromDuration(env.EMAIL_VERIFICATION_EXPIRES_IN);

  await db.insert(emailVerificationTokens).values({
    userId: user.id,
    tokenHash,
    expiresAt,
  });

  await sendVerificationEmail(user.email, rawToken).catch(() => {});
}

export async function verifyEmailToken(rawToken: string): Promise<void> {
  const db = getDb();
  const tokenHash = hashToken(rawToken);
  const now = new Date();

  await db.transaction(async (tx) => {
    const [tokenRecord] = await tx
      .select()
      .from(emailVerificationTokens)
      .where(eq(emailVerificationTokens.tokenHash, tokenHash))
      .for('update')
      .limit(1);

    if (!tokenRecord) {
      throw new AppError('Invalid verification token', 400, 'INVALID_VERIFICATION_TOKEN');
    }

    if (tokenRecord.usedAt !== null) {
      throw new AppError('Verification token has already been used', 400, 'VERIFICATION_TOKEN_USED');
    }

    if (tokenRecord.expiresAt <= now) {
      throw new AppError('Verification token has expired', 400, 'VERIFICATION_TOKEN_EXPIRED');
    }

    await tx
      .update(emailVerificationTokens)
      .set({ usedAt: now })
      .where(eq(emailVerificationTokens.id, tokenRecord.id));

    await tx
      .update(users)
      .set({ emailVerifiedAt: now, updatedAt: now })
      .where(eq(users.id, tokenRecord.userId));
  });
}

export async function requestPasswordReset(email: string): Promise<void> {
  const db = getDb();

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

  // Avoid revealing whether the account exists
  if (!user || user.status === 'BLOCKED') {
    return;
  }

  const rawToken = generateOpaqueToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = futureDateFromDuration(env.PASSWORD_RESET_EXPIRES_IN);

  await db.insert(passwordResetTokens).values({
    userId: user.id,
    tokenHash,
    expiresAt,
  });

  await sendPasswordResetEmail(user.email, rawToken).catch(() => {});
}

export async function confirmPasswordReset(rawToken: string, newPassword: string): Promise<void> {
  const db = getDb();
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const newPasswordHash = await hashPassword(newPassword);

  await db.transaction(async (tx) => {
    const [tokenRecord] = await tx
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.tokenHash, tokenHash))
      .for('update')
      .limit(1);

    if (!tokenRecord) {
      throw new AppError('Invalid password reset token', 400, 'INVALID_RESET_TOKEN');
    }

    if (tokenRecord.usedAt !== null) {
      throw new AppError('Password reset token has already been used', 400, 'RESET_TOKEN_USED');
    }

    if (tokenRecord.expiresAt <= now) {
      throw new AppError('Password reset token has expired', 400, 'RESET_TOKEN_EXPIRED');
    }

    await tx
      .update(users)
      .set({ passwordHash: newPasswordHash, updatedAt: now })
      .where(eq(users.id, tokenRecord.userId));

    await tx
      .update(passwordResetTokens)
      .set({ usedAt: now })
      .where(eq(passwordResetTokens.id, tokenRecord.id));

    // Revoke all active refresh tokens after password reset.
    await tx
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(
        and(eq(refreshTokens.userId, tokenRecord.userId), isNull(refreshTokens.revokedAt)),
      );
  });
}

export async function getCurrentUser(userId: string): Promise<SafeUser> {
  const db = getDb();

  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  return toSafeUser(user);
}
