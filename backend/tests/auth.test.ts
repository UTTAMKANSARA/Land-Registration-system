import { randomUUID } from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import * as dbModule from '../src/db/index.js';
import {
  auditLogs,
} from '../src/db/schema/system.schema.js';
import {
  citizenProfiles,
  emailVerificationTokens,
  passwordResetTokens,
  refreshTokens,
  users,
} from '../src/db/schema/users.schema.js';
import {
  authenticate,
  authorizeRoles,
  resetAuthUserLookup,
  setAuthUserLookup,
} from '../src/middleware/auth.middleware.js';
import { setEmailService } from '../src/services/email.service.js';
import type { UserRole, UserStatus } from '../src/types/auth.types.js';
import { hashPassword } from '../src/utils/password.js';
import { hashToken, signAccessToken } from '../src/utils/tokens.js';

// Ensure test JWT secret is configured without touching any real .env
const TEST_JWT_SECRET = 'test_only_jwt_access_secret_at_least_32_characters_long';
env.JWT_ACCESS_SECRET = TEST_JWT_SECRET;
env.EMAIL_VERIFICATION_REQUIRED = true;

interface MockUser {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MockRefreshToken {
  id: string;
  userId: string;
  tokenHash: string;
  tokenFamilyId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedByTokenId: string | null;
  createdAt: Date;
  lastUsedAt: Date | null;
}

interface MockOneTimeToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

interface MockAuditLog {
  id: string;
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  ipAddress: string | null;
  createdAt: Date;
}

// In-memory store simulating Drizzle ORM tables for isolated unit/integration tests
let userRows: MockUser[] = [];
let refreshRows: MockRefreshToken[] = [];
let emailTokenRows: MockOneTimeToken[] = [];
let resetTokenRows: MockOneTimeToken[] = [];
let auditRows: MockAuditLog[] = [];
let lastSentEmailToken: string | null = null;

function extractConditions(expr: unknown): Array<{ column: string; op: string; value: unknown }> {
  const results: Array<{ column: string; op: string; value: unknown }> = [];
  if (!expr || typeof expr !== 'object') return results;

  const chunks = (expr as { queryChunks?: unknown[] }).queryChunks;
  if (!Array.isArray(chunks)) return results;

  // Check if this is an `and(...)` wrapper containing nested SQL expressions
  let hasNestedSql = false;
  for (const chunk of chunks) {
    if (chunk && typeof chunk === 'object' && 'queryChunks' in chunk) {
      hasNestedSql = true;
      results.push(...extractConditions(chunk));
    }
  }
  if (hasNestedSql) return results;

  // Extract simple column comparison: [StringChunk, Column, StringChunk(' = ' | ' is null'), Param?]
  let columnName: string | null = null;
  let op = '=';
  let paramValue: unknown = undefined;

  for (const chunk of chunks) {
    if (chunk && typeof chunk === 'object' && 'name' in chunk && typeof (chunk as { name: unknown }).name === 'string') {
      columnName = (chunk as { name: string }).name;
    } else if (chunk && typeof chunk === 'object' && 'value' in chunk) {
      const val = (chunk as { value: unknown }).value;
      if (Array.isArray(val) && val.some((v) => typeof v === 'string' && v.toLowerCase().includes('is null'))) {
        op = 'isNull';
      } else if (!Array.isArray(val)) {
        paramValue = val;
      }
    }
  }

  if (columnName) {
    results.push({ column: columnName, op, value: paramValue });
  }
  return results;
}

const columnToKey: Record<string, string> = {
  id: 'id',
  email: 'email',
  phone: 'phone',
  user_id: 'userId',
  token_hash: 'tokenHash',
  token_family_id: 'tokenFamilyId',
  revoked_at: 'revokedAt',
  used_at: 'usedAt',
};

function matchesWhere<T extends object>(row: T, expr: unknown): boolean {
  const conds = extractConditions(expr);
  if (conds.length === 0) return true;
  const rec = row as Record<string, unknown>;
  return conds.every(({ column, op, value }) => {
    const key = columnToKey[column] ?? column;
    if (op === 'isNull') {
      return rec[key] === null || rec[key] === undefined;
    }
    return rec[key] === value;
  });
}

function getTableArray(table: unknown): unknown[] {
  if (table === users) return userRows;
  if (table === refreshTokens) return refreshRows;
  if (table === emailVerificationTokens) return emailTokenRows;
  if (table === passwordResetTokens) return resetTokenRows;
  if (table === auditLogs) return auditRows;
  if (table === citizenProfiles) return [];
  throw new Error('Unexpected mock table');
}

interface MockSelectBuilder {
  where: (expr: unknown) => MockSelectBuilder;
  for: (strength: 'update' | 'no key update' | 'share' | 'key share') => MockSelectBuilder;
  limit: (n: number) => Promise<object[]>;
  then: (resolve: (val: unknown) => unknown, reject: (err: unknown) => unknown) => Promise<unknown>;
}

interface MockInsertResult {
  returning: () => Promise<Array<Record<string, unknown>>>;
  then: (resolve: (val: unknown) => unknown, reject: (err: unknown) => unknown) => Promise<unknown>;
}

interface MockDb {
  select: () => {
    from: (table: unknown) => MockSelectBuilder;
  };
  insert: (table: unknown) => {
    values: (values: Record<string, unknown>) => MockInsertResult;
  };
  update: (table: unknown) => {
    set: (values: Record<string, unknown>) => {
      where: (expr: unknown) => Promise<void>;
    };
  };
  transaction: <T>(fn: (tx: MockDb) => Promise<T>) => Promise<T>;
}

function createMockDb(): MockDb {
  const db: MockDb = {
    select: () => ({
      from: (table: unknown) => {
        const rows = getTableArray(table) as object[];
        let filtered = rows;
        const builder: MockSelectBuilder = {
          where: (expr: unknown) => {
            filtered = rows.filter((r) => matchesWhere(r, expr));
            return builder;
          },
          for: () => builder,
          limit: async (n: number) => filtered.slice(0, n),
          then: (resolve: (val: unknown) => unknown, reject: (err: unknown) => unknown) =>
            Promise.resolve(filtered).then(resolve, reject),
        };
        return builder;
      },
    }),
    insert: (table: unknown) => ({
      values: (values: Record<string, unknown>) => {
        const now = new Date();
        const record: Record<string, unknown> = {
          id: randomUUID(),
          createdAt: now,
          updatedAt: now,
          revokedAt: null,
          replacedByTokenId: null,
          lastUsedAt: null,
          usedAt: null,
          emailVerifiedAt: null,
          phone: null,
          ...values,
        };
        getTableArray(table).push(record);
        return {
          returning: async () => [record],
          then: (resolve: (val: unknown) => unknown, reject: (err: unknown) => unknown) =>
            Promise.resolve([record]).then(resolve, reject),
        };
      },
    }),
    update: (table: unknown) => ({
      set: (values: Record<string, unknown>) => ({
        where: async (expr: unknown) => {
          const rows = getTableArray(table) as Array<Record<string, unknown>>;
          for (const row of rows) {
            if (matchesWhere(row, expr)) {
              Object.assign(row, values);
            }
          }
        },
      }),
    }),
    transaction: async <T>(fn: (tx: MockDb) => Promise<T>): Promise<T> => fn(db),
  };
  return db;
}

const { default: app } = await import('../src/app.js');

const STRONG_PASSWORD = 'StrongPassword@123';

function extractCookieValue(setCookieHeader: string[] | string | undefined, name: string): string | null {
  if (!setCookieHeader) return null;
  const headers = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  for (const h of headers) {
    const match = h.match(new RegExp(`${name}=([^;]+)`));
    if (match) return decodeURIComponent(match[1]);
  }
  return null;
}

beforeEach(() => {
  userRows = [];
  refreshRows = [];
  emailTokenRows = [];
  resetTokenRows = [];
  auditRows = [];
  lastSentEmailToken = null;

  vi.spyOn(dbModule, 'getDb').mockReturnValue(createMockDb() as never);
  setAuthUserLookup(async (userId) => {
    const u = userRows.find((r) => r.id === userId);
    if (!u) return null;
    return {
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      status: u.status,
      emailVerifiedAt: u.emailVerifiedAt,
    };
  });
  setEmailService({
    send: async (message) => {
      const match = message.text.match(/token=([^\s&.]+)/);
      if (match) {
        lastSentEmailToken = decodeURIComponent(match[1]);
      }
      return { delivered: false, mode: 'dev_log' };
    },
  });
});

async function seedVerifiedUser(overrides: Partial<MockUser> = {}): Promise<MockUser> {
  const passwordHash = await hashPassword(STRONG_PASSWORD);
  const now = new Date();
  const user: MockUser = {
    id: randomUUID(),
    fullName: 'Test Citizen',
    email: 'citizen@example.com',
    phone: null,
    passwordHash,
    role: 'CITIZEN',
    status: 'ACTIVE',
    emailVerifiedAt: now,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
  userRows.push(user);
  return user;
}

describe('POST /api/v1/auth/register', () => {
  it('registers a valid citizen and initiates email verification', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Asha Kumari',
      email: '  Asha@Example.COM ',
      phone: '+919876543210',
      password: STRONG_PASSWORD,
      confirmPassword: STRONG_PASSWORD,
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('asha@example.com');
    expect(res.body.data.user.role).toBe('CITIZEN');
    expect(res.body.data.user.emailVerifiedAt).toBeNull();
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(emailTokenRows).toHaveLength(1);
    expect(lastSentEmailToken).toBeTruthy();
    expect(emailTokenRows[0].tokenHash).not.toBe(lastSentEmailToken);
  });

  it('rejects duplicate email', async () => {
    await seedVerifiedUser({ email: 'dup@example.com' });

    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Dup User',
      email: 'dup@example.com',
      password: STRONG_PASSWORD,
      confirmPassword: STRONG_PASSWORD,
    });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('rejects invalid email', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Bad Email',
      email: 'not-an-email',
      password: STRONG_PASSWORD,
      confirmPassword: STRONG_PASSWORD,
    });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('rejects weak password', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Weak Pass',
      email: 'weak@example.com',
      password: 'password',
      confirmPassword: 'password',
    });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('rejects attempt to register as ADMIN', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Attacker',
      email: 'admin-attempt@example.com',
      password: STRONG_PASSWORD,
      confirmPassword: STRONG_PASSWORD,
      role: 'ADMIN',
    });

    expect(res.status).toBe(400);
    expect(userRows).toHaveLength(0);
  });

  it('rejects attempt to register as SRO', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Attacker',
      email: 'sro-attempt@example.com',
      password: STRONG_PASSWORD,
      confirmPassword: STRONG_PASSWORD,
      role: 'SRO',
    });

    expect(res.status).toBe(400);
    expect(userRows).toHaveLength(0);
  });
});

describe('POST /api/v1/auth/login', () => {
  it('logs in with valid credentials and sets HttpOnly refresh cookie', async () => {
    await seedVerifiedUser();

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'CITIZEN@EXAMPLE.COM',
      password: STRONG_PASSWORD,
    });

    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.refreshToken).toBeUndefined();
    expect(res.body.data.user.passwordHash).toBeUndefined();

    const cookie = extractCookieValue(res.headers['set-cookie'], env.REFRESH_COOKIE_NAME);
    expect(cookie).toBeTruthy();
    expect(res.headers['set-cookie']?.[0]).toMatch(/HttpOnly/i);
    expect(refreshRows).toHaveLength(1);
    expect(refreshRows[0].tokenHash).toBe(hashToken(cookie!));
  });

  it('rejects invalid password with generic error', async () => {
    await seedVerifiedUser();

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'citizen@example.com',
      password: 'WrongPassword@999',
    });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects non-existent email with generic error', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'nobody@example.com',
      password: STRONG_PASSWORD,
    });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects blocked account', async () => {
    await seedVerifiedUser({ status: 'BLOCKED' });

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'citizen@example.com',
      password: STRONG_PASSWORD,
    });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCOUNT_BLOCKED');
  });

  it('rejects inactive account', async () => {
    await seedVerifiedUser({ status: 'INACTIVE' });

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'citizen@example.com',
      password: STRONG_PASSWORD,
    });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCOUNT_INACTIVE');
  });

  it('rejects unverified email when EMAIL_VERIFICATION_REQUIRED is true', async () => {
    await seedVerifiedUser({ emailVerifiedAt: null });

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'citizen@example.com',
      password: STRONG_PASSWORD,
    });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
  });
});

describe('Access tokens, refresh rotation, reuse detection, and logout', () => {
  it('accepts valid access token on /api/v1/auth/me', async () => {
    const user = await seedVerifiedUser();
    const token = signAccessToken({ sub: user.id, role: user.role });

    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user.id).toBe(user.id);
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  it('rejects expired access token', async () => {
    const user = await seedVerifiedUser();
    const expired = jwt.sign({ role: user.role }, TEST_JWT_SECRET, {
      subject: user.id,
      expiresIn: -10,
    });

    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expired}`);

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_TOKEN');
  });

  it('rejects invalid access token', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer malformed.token.value');

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_TOKEN');
  });

  it('rotates a valid refresh token and revokes the previous one', async () => {
    await seedVerifiedUser();

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'citizen@example.com',
      password: STRONG_PASSWORD,
    });
    const firstRefresh = extractCookieValue(loginRes.headers['set-cookie'], env.REFRESH_COOKIE_NAME)!;

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${env.REFRESH_COOKIE_NAME}=${firstRefresh}`);

    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    const secondRefresh = extractCookieValue(refreshRes.headers['set-cookie'], env.REFRESH_COOKIE_NAME)!;
    expect(secondRefresh).not.toBe(firstRefresh);
    expect(refreshRows).toHaveLength(2);
    expect(refreshRows[0].revokedAt).not.toBeNull();
    expect(refreshRows[0].replacedByTokenId).toBe(refreshRows[1].id);
    expect(refreshRows[1].tokenFamilyId).toBe(refreshRows[0].tokenFamilyId);
  });

  it('detects refresh token reuse, revokes the entire token family, and logs an audit event', async () => {
    await seedVerifiedUser();

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'citizen@example.com',
      password: STRONG_PASSWORD,
    });
    const firstRefresh = extractCookieValue(loginRes.headers['set-cookie'], env.REFRESH_COOKIE_NAME)!;

    // Rotate once (firstRefresh becomes revoked)
    await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${env.REFRESH_COOKIE_NAME}=${firstRefresh}`);

    // Reuse firstRefresh -> triggers reuse detection
    const reuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${env.REFRESH_COOKIE_NAME}=${firstRefresh}`);

    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.code).toBe('REFRESH_TOKEN_REUSED');
    expect(refreshRows.every((r) => r.revokedAt !== null)).toBe(true);
    expect(auditRows.some((a) => a.action === 'REFRESH_TOKEN_REUSE_DETECTED')).toBe(true);
  });

  it('revokes refresh token on logout and rejects subsequent refresh', async () => {
    await seedVerifiedUser();

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'citizen@example.com',
      password: STRONG_PASSWORD,
    });
    const refreshCookie = extractCookieValue(loginRes.headers['set-cookie'], env.REFRESH_COOKIE_NAME)!;

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', `${env.REFRESH_COOKIE_NAME}=${refreshCookie}`);

    expect(logoutRes.status).toBe(200);
    expect(refreshRows[0].revokedAt).not.toBeNull();

    const afterLogoutRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${env.REFRESH_COOKIE_NAME}=${refreshCookie}`);

    expect(afterLogoutRefresh.status).toBe(401);
  });

  it('rejects untrusted cross-site Origin on /api/v1/auth/refresh (CSRF defense)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', 'https://evil-attacker.example');

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CSRF_ORIGIN_MISMATCH');
  });
});

describe('Email verification and password reset', () => {
  it('verifies a valid email verification token and rejects reuse', async () => {
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Verify Me',
      email: 'verify@example.com',
      password: STRONG_PASSWORD,
      confirmPassword: STRONG_PASSWORD,
    });

    const token = lastSentEmailToken!;
    const okRes = await request(app).post('/api/v1/auth/email-verification/verify').send({ token });
    expect(okRes.status).toBe(200);
    expect(userRows[0].emailVerifiedAt).not.toBeNull();

    const reuseRes = await request(app)
      .post('/api/v1/auth/email-verification/verify')
      .send({ token });
    expect(reuseRes.status).toBe(400);
    expect(reuseRes.body.code).toBe('VERIFICATION_TOKEN_USED');
  });

  it('rejects expired email verification token', async () => {
    const user = await seedVerifiedUser({ emailVerifiedAt: null });
    const rawToken = 'expired-verification-token-1234567890';
    emailTokenRows.push({
      id: randomUUID(),
      userId: user.id,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() - 60_000),
      usedAt: null,
      createdAt: new Date(),
    });

    const res = await request(app)
      .post('/api/v1/auth/email-verification/verify')
      .send({ token: rawToken });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VERIFICATION_TOKEN_EXPIRED');
  });

  it('resets password with valid token and revokes existing refresh tokens', async () => {
    const user = await seedVerifiedUser();
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: user.email,
      password: STRONG_PASSWORD,
    });
    expect(loginRes.status).toBe(200);
    expect(refreshRows).toHaveLength(1);
    expect(refreshRows[0].revokedAt).toBeNull();

    await request(app).post('/api/v1/auth/password-reset/request').send({ email: user.email });
    const resetToken = lastSentEmailToken!;
    const newPassword = 'NewStrongPassword@456';

    const confirmRes = await request(app).post('/api/v1/auth/password-reset/confirm').send({
      token: resetToken,
      password: newPassword,
      confirmPassword: newPassword,
    });

    expect(confirmRes.status).toBe(200);
    expect(refreshRows[0].revokedAt).not.toBeNull();

    const newLoginRes = await request(app).post('/api/v1/auth/login').send({
      email: user.email,
      password: newPassword,
    });
    expect(newLoginRes.status).toBe(200);
  });

  it('rejects expired password reset token', async () => {
    const user = await seedVerifiedUser();
    const rawToken = 'expired-reset-token-1234567890';
    resetTokenRows.push({
      id: randomUUID(),
      userId: user.id,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() - 60_000),
      usedAt: null,
      createdAt: new Date(),
    });

    const res = await request(app).post('/api/v1/auth/password-reset/confirm').send({
      token: rawToken,
      password: 'NewStrongPassword@456',
      confirmPassword: 'NewStrongPassword@456',
    });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('RESET_TOKEN_EXPIRED');
  });
});

describe('Role-Based Access Control (RBAC)', () => {
  const rbacApp = express();
  rbacApp.get('/sro-only', authenticate, authorizeRoles('SRO', 'ADMIN'), (_req, res) => {
    res.json({ success: true });
  });

  it('returns 401 for unauthenticated access', async () => {
    const res = await request(rbacApp).get('/sro-only');
    expect(res.status).toBe(401);
  });

  it('returns 403 for unauthorized role', async () => {
    const citizen = await seedVerifiedUser({ role: 'CITIZEN' });
    const token = signAccessToken({ sub: citizen.id, role: 'CITIZEN' });

    const res = await request(rbacApp).get('/sro-only').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  it('allows authorized role and ignores forged role claim in JWT', async () => {
    const citizen = await seedVerifiedUser({ email: 'c@example.com', role: 'CITIZEN' });
    const forgedToken = signAccessToken({ sub: citizen.id, role: 'ADMIN' });
    const forgedRes = await request(rbacApp)
      .get('/sro-only')
      .set('Authorization', `Bearer ${forgedToken}`);
    expect(forgedRes.status).toBe(403);

    const sro = await seedVerifiedUser({ email: 'sro@example.com', role: 'SRO' });
    const sroToken = signAccessToken({ sub: sro.id, role: 'SRO' });
    const sroRes = await request(rbacApp).get('/sro-only').set('Authorization', `Bearer ${sroToken}`);
    expect(sroRes.status).toBe(200);

    resetAuthUserLookup();
  });
});
