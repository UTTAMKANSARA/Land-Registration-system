import type { Request, Response } from 'express';
import { sendError } from '../utils/api-response.js';

export function notFoundMiddleware(req: Request, res: Response): void {
  sendError(res, `Route not found: ${req.method} ${req.originalUrl}`, 'NOT_FOUND', 404);
}
