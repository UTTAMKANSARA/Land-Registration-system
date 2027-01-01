import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import multer, { MulterError } from 'multer';
import { env } from '../../config/env.js';
import { authenticate, authorizeRoles } from '../../middleware/auth.middleware.js';
import { AppError } from '../../middleware/error.middleware.js';
import {
  downloadDocumentHandler,
  getDocumentByIdHandler,
  listDocumentsHandler,
  listPendingDocumentsHandler,
  uploadDocumentHandler,
  verifyDocumentHandler,
  verifyDocumentIntegrityHandler,
} from './document.controller.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.DOCUMENT_MAX_FILE_SIZE,
    files: 1,
  },
});

function handleSingleFileUpload(req: Request, res: Response, next: NextFunction): void {
  upload.single('file')(req, res, (err: unknown) => {
    if (err instanceof MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(
          new AppError(
            `File size exceeds maximum allowed limit of ${env.DOCUMENT_MAX_FILE_SIZE} bytes`,
            400,
            'FILE_TOO_LARGE',
          ),
        );
        return;
      }
      next(new AppError(err.message, 400, 'UPLOAD_ERROR'));
      return;
    }

    if (err) {
      next(err);
      return;
    }

    next();
  });
}

const router = Router();

// All document endpoints require authentication.
router.use(authenticate);

// Verification queue MUST be declared before /:documentId
router.get(
  '/verification/pending',
  authorizeRoles('SRO', 'ADMIN'),
  listPendingDocumentsHandler,
);

router.post(
  '/upload',
  authorizeRoles('CITIZEN', 'SRO', 'ADMIN'),
  handleSingleFileUpload,
  uploadDocumentHandler,
);

router.get('/', listDocumentsHandler);
router.get('/:documentId', getDocumentByIdHandler);
router.get('/:documentId/download', downloadDocumentHandler);
router.get('/:documentId/integrity', verifyDocumentIntegrityHandler);
router.patch(
  '/:documentId/verification',
  authorizeRoles('SRO', 'ADMIN'),
  verifyDocumentHandler,
);

export default router;
