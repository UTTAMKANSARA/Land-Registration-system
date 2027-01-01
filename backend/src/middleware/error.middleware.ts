import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { sendError } from '../utils/api-response.js';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 500, code = 'INTERNAL_SERVER_ERROR') {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    Error.captureStackTrace?.(this, AppError);
  }
}

interface HttpError extends Error {
  statusCode?: number;
  status?: number;
  code?: string;
}

export function errorMiddleware(
  err: HttpError,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const statusCode = err instanceof AppError ? err.statusCode : (err.statusCode ?? err.status ?? 500);
  const code =
    err instanceof AppError
      ? err.code
      : (err.code ?? (statusCode >= 500 ? 'INTERNAL_SERVER_ERROR' : 'REQUEST_ERROR'));

  const isServerError = statusCode >= 500;
  const message =
    isServerError && env.NODE_ENV === 'production'
      ? 'An unexpected internal server error occurred'
      : err.message || 'An unexpected error occurred';

  if (isServerError && env.NODE_ENV !== 'test') {
    console.error('[Error]', err);
  }

  sendError(res, message, code, statusCode);
}
