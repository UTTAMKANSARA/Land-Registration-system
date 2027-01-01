import { createHash, randomBytes } from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { UserRole } from '../types/auth.types.js';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
}

const DURATION_UNITS_MS: Record<string, number> = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

export function parseDurationToMs(duration: string): number {
  const match = duration.trim().match(/^(\d+)([smhd])$/);
  if (!match) {
    throw new Error(`Invalid duration format: "${duration}". Expected formats like 15m, 1h, 7d.`);
  }
  const value = Number(match[1]);
  const unit = match[2];
  return value * DURATION_UNITS_MS[unit];
}

function getJwtAccessSecret(): string {
  const secret = env.JWT_ACCESS_SECRET;
  if (!secret || secret.trim().length < 16) {
    throw new Error('JWT_ACCESS_SECRET is not configured or is too short');
  }
  return secret;
}

export function generateOpaqueToken(byteLength = 48): string {
  return randomBytes(byteLength).toString('base64url');
}

export function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export function signAccessToken(payload: AccessTokenPayload): string {
  const secret = getJwtAccessSecret();
  const options: SignOptions = {
    algorithm: 'HS256',
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
    subject: payload.sub,
  };

  return jwt.sign({ role: payload.role }, secret, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const secret = getJwtAccessSecret();
  const decoded = jwt.verify(token, secret, { algorithms: ['HS256'] });

  if (typeof decoded !== 'object' || decoded === null) {
    throw new Error('Invalid token payload');
  }

  const sub = decoded.sub;
  const role = decoded.role;

  if (typeof sub !== 'string' || !sub) {
    throw new Error('Invalid token subject');
  }

  if (role !== 'CITIZEN' && role !== 'SRO' && role !== 'ADMIN') {
    throw new Error('Invalid token role');
  }

  return { sub, role };
}
