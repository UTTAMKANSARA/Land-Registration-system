import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const optionalDatabaseUrlSchema = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z
    .string()
    .refine(
      (value) => value.startsWith('postgres://') || value.startsWith('postgresql://'),
      'Database URL must start with postgres:// or postgresql://',
    )
    .optional(),
);

const optionalNonEmptyString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().optional(),
);

const booleanStringSchema = z.preprocess((value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === 'true' || lower === '1') return true;
    if (lower === 'false' || lower === '0') return false;
  }
  return value;
}, z.boolean());

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce
      .number()
      .int()
      .min(1, 'PORT must be at least 1')
      .max(65535, 'PORT must be at most 65535')
      .default(5000),
    FRONTEND_URL: z
      .string()
      .url('FRONTEND_URL must be a valid URL')
      .default('http://localhost:5173'),
    DATABASE_URL: optionalDatabaseUrlSchema,
    DIRECT_URL: optionalDatabaseUrlSchema,
    DB_SSL: z.enum(['true', 'false', 'require']).optional(),
    DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),

    // Authentication & JWT
    JWT_ACCESS_SECRET: optionalNonEmptyString,
    JWT_ACCESS_EXPIRES_IN: z.string().min(2).default('15m'),
    REFRESH_TOKEN_EXPIRES_IN: z.string().min(2).default('7d'),
    EMAIL_VERIFICATION_EXPIRES_IN: z.string().min(2).default('24h'),
    PASSWORD_RESET_EXPIRES_IN: z.string().min(2).default('1h'),
    EMAIL_VERIFICATION_REQUIRED: booleanStringSchema.default(true),
    REFRESH_COOKIE_NAME: z.string().min(1).default('eland_refresh_token'),
    COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).optional(),

    // Email / SMTP (optional in development)
    EMAIL_FROM: z.string().email().default('no-reply@eland.local'),
    SMTP_HOST: optionalNonEmptyString,
    SMTP_PORT: z.preprocess(
      (value) => (value === '' || value === undefined ? undefined : Number(value)),
      z.number().int().min(1).max(65535).optional(),
    ),
    SMTP_USER: optionalNonEmptyString,
    SMTP_PASSWORD: optionalNonEmptyString,

    // Document Storage Configuration
    DOCUMENT_STORAGE_PROVIDER: z.enum(['LOCAL', 'PRIVATE_STORAGE', 'IPFS']).default('LOCAL'),
    DOCUMENT_STORAGE_PATH: z.string().min(1).default('./private-storage'),
    DOCUMENT_MAX_FILE_SIZE: z.coerce
      .number()
      .int()
      .min(1024)
      .max(50 * 1024 * 1024)
      .default(10 * 1024 * 1024), // 10 MiB default
    DOCUMENT_ALLOWED_MIME_TYPES: z
      .string()
      .min(1)
      .default('application/pdf,image/jpeg,image/png'),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      if (!data.JWT_ACCESS_SECRET || data.JWT_ACCESS_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_ACCESS_SECRET'],
          message: 'JWT_ACCESS_SECRET must be set and at least 32 characters long in production',
        });
      }
    }
  });

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const formattedErrors = parsedEnv.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');

  throw new Error(`Invalid environment configuration:\n${formattedErrors}`);
}

export const env = parsedEnv.data;
export type Env = z.infer<typeof envSchema>;
