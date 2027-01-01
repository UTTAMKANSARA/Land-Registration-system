import type { NextFunction, Request, Response } from 'express';
import {
  getDocumentById,
  getDocumentForDownload,
  listDocuments,
  listPendingVerificationDocuments,
  uploadDocument,
  verifyDocument,
  verifyDocumentIntegrity,
} from '../../services/document.service.js';
import { sendError, sendSuccess } from '../../utils/api-response.js';
import {
  documentIdParamSchema,
  listDocumentsQuerySchema,
  verifyDocumentSchema,
} from '../../validators/document.validator.js';

function sendValidationError(res: Response, message: string): void {
  sendError(res, message, 'VALIDATION_ERROR', 400);
}

export async function uploadDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      sendError(res, 'Authentication required', 'UNAUTHORIZED', 401);
      return;
    }

    const file = req.file;
    if (!file) {
      sendError(res, 'A document file is required', 'FILE_REQUIRED', 400);
      return;
    }

    const document = await uploadDocument(
      {
        buffer: file.buffer,
        originalName: file.originalname,
        clientMimeType: file.mimetype,
        size: file.size,
      },
      req.body,
      req.user,
      req.ip,
    );

    sendSuccess(
      res,
      'Document uploaded successfully and is pending verification',
      { document },
      201,
    );
  } catch (error) {
    next(error);
  }
}

export async function listDocumentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      sendError(res, 'Authentication required', 'UNAUTHORIZED', 401);
      return;
    }

    const parsed = listDocumentsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error.issues[0]?.message ?? 'Invalid query parameters');
      return;
    }

    const result = await listDocuments(parsed.data, req.user);
    sendSuccess(res, 'Documents retrieved successfully', result);
  } catch (error) {
    next(error);
  }
}

export async function listPendingDocumentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = listDocumentsQuerySchema.pick({ page: true, limit: true }).safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error.issues[0]?.message ?? 'Invalid query parameters');
      return;
    }

    const result = await listPendingVerificationDocuments(parsed.data);
    sendSuccess(res, 'Pending verification documents retrieved successfully', result);
  } catch (error) {
    next(error);
  }
}

export async function getDocumentByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      sendError(res, 'Authentication required', 'UNAUTHORIZED', 401);
      return;
    }

    const params = documentIdParamSchema.safeParse(req.params);
    if (!params.success) {
      sendValidationError(res, params.error.issues[0]?.message ?? 'Invalid documentId');
      return;
    }

    const document = await getDocumentById(params.data.documentId, req.user);
    sendSuccess(res, 'Document retrieved successfully', { document });
  } catch (error) {
    next(error);
  }
}

export async function downloadDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      sendError(res, 'Authentication required', 'UNAUTHORIZED', 401);
      return;
    }

    const params = documentIdParamSchema.safeParse(req.params);
    if (!params.success) {
      sendValidationError(res, params.error.issues[0]?.message ?? 'Invalid documentId');
      return;
    }

    const { document, stream } = await getDocumentForDownload(params.data.documentId, req.user);

    const safeFileName = document.fileName.replace(/["\r\n]/g, '');
    res.setHeader('Content-Type', document.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');

    stream.on('error', (streamError) => {
      if (!res.headersSent) {
        next(streamError);
      } else {
        res.destroy(streamError);
      }
    });

    stream.pipe(res);
  } catch (error) {
    next(error);
  }
}

export async function verifyDocumentIntegrityHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      sendError(res, 'Authentication required', 'UNAUTHORIZED', 401);
      return;
    }

    const params = documentIdParamSchema.safeParse(req.params);
    if (!params.success) {
      sendValidationError(res, params.error.issues[0]?.message ?? 'Invalid documentId');
      return;
    }

    const integrity = await verifyDocumentIntegrity(params.data.documentId, req.user);
    sendSuccess(
      res,
      integrity.valid
        ? 'Document integrity verified successfully'
        : 'Document integrity mismatch detected',
      integrity,
    );
  } catch (error) {
    next(error);
  }
}

export async function verifyDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      sendError(res, 'Authentication required', 'UNAUTHORIZED', 401);
      return;
    }

    const params = documentIdParamSchema.safeParse(req.params);
    if (!params.success) {
      sendValidationError(res, params.error.issues[0]?.message ?? 'Invalid documentId');
      return;
    }

    const body = verifyDocumentSchema.safeParse(req.body);
    if (!body.success) {
      sendValidationError(res, body.error.issues[0]?.message ?? 'Invalid verification request');
      return;
    }

    const result = await verifyDocument(params.data.documentId, body.data, req.user, req.ip);
    sendSuccess(
      res,
      `Document ${body.data.verificationStatus === 'VERIFIED' ? 'verified' : 'rejected'} successfully`,
      result,
    );
  } catch (error) {
    next(error);
  }
}
