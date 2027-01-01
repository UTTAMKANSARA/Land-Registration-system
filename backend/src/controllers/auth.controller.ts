import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../middleware/error.middleware.js';
import {
  confirmPasswordReset,
  getCurrentUser,
  loginUser,
  logoutAllDevices,
  logoutUser,
  registerUser,
  requestPasswordReset,
  rotateRefreshToken,
  sendEmailVerification,
  verifyEmailToken,
} from '../services/auth.service.js';
import { sendError, sendSuccess } from '../utils/api-response.js';
import { getClearRefreshCookieOptions, getRefreshCookieOptions } from '../utils/cookies.js';
import {
  loginSchema,
  passwordResetConfirmSchema,
  passwordResetRequestSchema,
  registerSchema,
  sendEmailVerificationSchema,
  verifyEmailSchema,
} from '../validators/auth.validator.js';

function handleValidationError(res: Response, message: string): void {
  sendError(res, message, 'VALIDATION_ERROR', 400);
}

export async function registerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      handleValidationError(res, parsed.error.issues[0]?.message ?? 'Invalid registration data');
      return;
    }

    const result = await registerUser(parsed.data);

    sendSuccess(
      res,
      'Registration successful. Please verify your email address before signing in.',
      result,
      201,
    );
  } catch (error) {
    next(error);
  }
}

export async function loginHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      handleValidationError(res, parsed.error.issues[0]?.message ?? 'Invalid login data');
      return;
    }

    const session = await loginUser(parsed.data);

    res.cookie(env.REFRESH_COOKIE_NAME, session.refreshToken, getRefreshCookieOptions());

    sendSuccess(res, 'Login successful', {
      accessToken: session.accessToken,
      user: session.user,
    });
  } catch (error) {
    next(error);
  }
}

export async function refreshHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawRefreshToken = req.cookies?.[env.REFRESH_COOKIE_NAME] as string | undefined;

    if (!rawRefreshToken) {
      throw new AppError('Refresh token is missing', 401, 'MISSING_REFRESH_TOKEN');
    }

    const session = await rotateRefreshToken(rawRefreshToken, req.ip);

    res.cookie(env.REFRESH_COOKIE_NAME, session.refreshToken, getRefreshCookieOptions());

    sendSuccess(res, 'Token refreshed successfully', {
      accessToken: session.accessToken,
      user: session.user,
    });
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 401) {
      res.clearCookie(env.REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
    }
    next(error);
  }
}

export async function logoutHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawRefreshToken = req.cookies?.[env.REFRESH_COOKIE_NAME] as string | undefined;
    await logoutUser(rawRefreshToken);

    res.clearCookie(env.REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());

    sendSuccess(res, 'Logged out successfully', null);
  } catch (error) {
    next(error);
  }
}

export async function logoutAllHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      sendError(res, 'Authentication required', 'UNAUTHORIZED', 401);
      return;
    }

    await logoutAllDevices(req.user.id);
    res.clearCookie(env.REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());

    sendSuccess(res, 'Logged out from all devices successfully', null);
  } catch (error) {
    next(error);
  }
}

export async function meHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      sendError(res, 'Authentication required', 'UNAUTHORIZED', 401);
      return;
    }

    const user = await getCurrentUser(req.user.id);
    sendSuccess(res, 'Authenticated user retrieved', { user });
  } catch (error) {
    next(error);
  }
}

export async function sendEmailVerificationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = sendEmailVerificationSchema.safeParse(req.body);
    if (!parsed.success) {
      handleValidationError(res, parsed.error.issues[0]?.message ?? 'Invalid email address');
      return;
    }

    await sendEmailVerification(parsed.data.email);

    sendSuccess(
      res,
      'If an unverified account exists for this email, a verification link has been sent.',
      null,
    );
  } catch (error) {
    next(error);
  }
}

export async function verifyEmailHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = verifyEmailSchema.safeParse(req.body);
    if (!parsed.success) {
      handleValidationError(res, parsed.error.issues[0]?.message ?? 'Invalid verification token');
      return;
    }

    await verifyEmailToken(parsed.data.token);

    sendSuccess(res, 'Email verified successfully', null);
  } catch (error) {
    next(error);
  }
}

export async function requestPasswordResetHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = passwordResetRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      handleValidationError(res, parsed.error.issues[0]?.message ?? 'Invalid email address');
      return;
    }

    await requestPasswordReset(parsed.data.email);

    sendSuccess(
      res,
      'If an account exists for this email, a password reset link has been sent.',
      null,
    );
  } catch (error) {
    next(error);
  }
}

export async function confirmPasswordResetHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = passwordResetConfirmSchema.safeParse(req.body);
    if (!parsed.success) {
      handleValidationError(res, parsed.error.issues[0]?.message ?? 'Invalid password reset request');
      return;
    }

    await confirmPasswordReset(parsed.data.token, parsed.data.password);

    sendSuccess(res, 'Password reset successful. Please sign in with your new password.', null);
  } catch (error) {
    next(error);
  }
}
