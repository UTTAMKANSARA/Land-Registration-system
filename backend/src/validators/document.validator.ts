import { z } from 'zod';
import { documentTypeEnum, storageProviderEnum } from '../db/schema/enums.js';

export const MAX_OTHER_DOCUMENT_NAME_LENGTH = 150;

export const documentTypeValues = documentTypeEnum.enumValues;
export const storageProviderValues = storageProviderEnum.enumValues;

export const documentMetadataSchema = z
  .object({
    documentType: z.enum(documentTypeValues, {
      errorMap: () => ({
        message: `documentType must be one of: ${documentTypeValues.join(', ')}`,
      }),
    }),
    otherDocumentName: z
      .string()
      .optional()
      .nullable()
      .transform((value) => (typeof value === 'string' ? value.trim() : value)),
    description: z
      .string()
      .optional()
      .nullable()
      .transform((value) => {
        if (typeof value !== 'string') {
          return null;
        }
        const trimmed = value.trim();
        return trimmed.length > 0 ? trimmed : null;
      }),
    transferId: z.string().uuid('transferId must be a valid UUID').optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.documentType === 'OTHER') {
      if (!data.otherDocumentName || data.otherDocumentName.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['otherDocumentName'],
          message: 'otherDocumentName is required when documentType is OTHER',
        });
        return;
      }

      if (data.otherDocumentName.length > MAX_OTHER_DOCUMENT_NAME_LENGTH) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['otherDocumentName'],
          message: `otherDocumentName must not exceed ${MAX_OTHER_DOCUMENT_NAME_LENGTH} characters`,
        });
      }
    }
  })
  .transform((data) => ({
    documentType: data.documentType,
    otherDocumentName: data.documentType === 'OTHER' ? (data.otherDocumentName ?? null) : null,
    description: data.description ?? null,
    transferId: data.transferId ?? null,
  }));

export const documentFileMetadataSchema = z.object({
  fileName: z.string().trim().min(1, 'fileName is required').max(255),
  mimeType: z.string().trim().min(1, 'mimeType is required').max(120),
  fileSize: z.number().int().positive('fileSize must be a positive integer'),
  storageProvider: z.enum(storageProviderValues),
  storageReference: z.string().trim().min(1, 'storageReference is required').max(500),
  sha256Hash: z
    .string()
    .trim()
    .regex(/^[a-fA-F0-9]{64}$/, 'sha256Hash must be a valid 64-character hexadecimal SHA-256 hash'),
});

export type ValidatedDocumentMetadata = z.infer<typeof documentMetadataSchema>;
export type ValidatedDocumentFileMetadata = z.infer<typeof documentFileMetadataSchema>;
