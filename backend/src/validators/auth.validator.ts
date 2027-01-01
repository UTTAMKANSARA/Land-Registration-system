import { z } from 'zod';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export const passwordStrengthSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password must not exceed 128 characters')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .email('Invalid email address')
  .max(255, 'Email must not exceed 255 characters')
  .transform(normalizeEmail);

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters long')
      .max(150, 'Full name must not exceed 150 characters'),
    email: emailSchema,
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9]{10,15}$/, 'Phone must be a valid 10 to 15 digit number')
      .optional()
      .nullable(),
    password: passwordStrengthSchema,
    confirmPassword: z.string().min(1, 'confirmPassword is required'),
    // Optional citizen profile fields (persisted transactionally if both address & districtId are provided)
    dateOfBirth: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'dateOfBirth must be in YYYY-MM-DD format')
      .optional()
      .nullable(),
    address: z.string().trim().min(5).max(500).optional().nullable(),
    districtId: z.string().uuid('districtId must be a valid UUID').optional().nullable(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['confirmPassword'],
        message: 'Passwords do not match',
      });
    }

    const hasAddress = Boolean(data.address);
    const hasDistrict = Boolean(data.districtId);
    if (hasAddress !== hasDistrict) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [hasAddress ? 'districtId' : 'address'],
        message: 'Both address and districtId are required when providing citizen profile details',
      });
    }
  });

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, 'Password is required'),
  })
  .strict();

export const sendEmailVerificationSchema = z
  .object({
    email: emailSchema,
  })
  .strict();

export const verifyEmailSchema = z
  .object({
    token: z.string().trim().min(16, 'Invalid verification token'),
  })
  .strict();

export const passwordResetRequestSchema = z
  .object({
    email: emailSchema,
  })
  .strict();

export const passwordResetConfirmSchema = z
  .object({
    token: z.string().trim().min(16, 'Invalid password reset token'),
    password: passwordStrengthSchema,
    confirmPassword: z.string().min(1, 'confirmPassword is required'),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['confirmPassword'],
        message: 'Passwords do not match',
      });
    }
  });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
export type PasswordResetRequestInput = z.infer<typeof passwordResetRequestSchema>;
export type PasswordResetConfirmInput = z.infer<typeof passwordResetConfirmSchema>;
