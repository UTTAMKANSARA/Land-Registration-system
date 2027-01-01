import { and, asc, desc, eq, sql, type SQL } from 'drizzle-orm';
import { env } from '../config/env.js';
import { getDb } from '../db/index.js';
import { documents } from '../db/schema/documents.schema.js';
import { auditLogs } from '../db/schema/system.schema.js';
import { transferApplications, transferParties } from '../db/schema/transfers.schema.js';
import { AppError } from '../middleware/error.middleware.js';
import type {
  DocumentDownloadResult,
  DocumentIntegrityResult,
  DocumentPublicMetadata,
  DocumentVerificationResult,
  PaginatedDocumentsResult,
} from '../modules/documents/document.types.js';
import { getStorageAdapter } from '../modules/documents/storage/storage.factory.js';
import {
  computeSha256FromBuffer,
  computeSha256FromStream,
  detectFileSignature,
  getExpectedMimeFromExtension,
  sanitizeDisplayFileName,
} from '../modules/documents/utils/file-hash.js';
import type { AuthenticatedUser } from '../types/auth.types.js';
import {
  documentFileMetadataSchema,
  documentMetadataSchema,
  documentUploadMetadataSchema,
  type ValidatedDocumentFileMetadata,
  type ValidatedDocumentMetadata,
} from '../validators/document.validator.js';

export type DocumentRecord = typeof documents.$inferSelect;
export type NewDocumentRecord = typeof documents.$inferInsert;

export interface SroDocumentResponse {
  id: string;
  documentType: DocumentRecord['documentType'];
  otherDocumentName: string | null;
  description: string | null;
  fileName: string;
  mimeType: string;
  fileSize: number;
  sha256Hash: string;
  verificationStatus: DocumentRecord['verificationStatus'];
  createdAt: Date;
}

export interface CreateDocumentInput {
  uploadedBy: string;
  metadata: unknown;
  file: unknown;
}

export interface UploadDocumentFileInput {
  buffer: Buffer;
  originalName: string;
  clientMimeType: string;
  size: number;
}

/**
 * Computes the SHA-256 hexadecimal digest for an uploaded document buffer.
 * Preserved export for Module 2 compatibility.
 */
export function computeSha256(buffer: Buffer): string {
  return computeSha256FromBuffer(buffer);
}

/**
 * Validates and builds the database insert payload for the existing `documents` table.
 * Preserved export for Module 2 compatibility.
 */
export function buildDocumentInsertPayload(input: CreateDocumentInput): {
  metadata: ValidatedDocumentMetadata;
  file: ValidatedDocumentFileMetadata;
  row: NewDocumentRecord;
} {
  const metadata = documentMetadataSchema.parse(input.metadata);
  const file = documentFileMetadataSchema.parse(input.file);

  const row: NewDocumentRecord = {
    transferId: metadata.transferId,
    uploadedBy: input.uploadedBy,
    documentType: metadata.documentType,
    otherDocumentName: metadata.documentType === 'OTHER' ? metadata.otherDocumentName : null,
    description: metadata.description,
    storageProvider: file.storageProvider,
    storageReference: file.storageReference,
    fileName: file.fileName,
    mimeType: file.mimeType,
    fileSize: file.fileSize,
    sha256Hash: file.sha256Hash.toLowerCase(),
    verificationStatus: 'PENDING',
  };

  return { metadata, file, row };
}

/**
 * Formats a `documents` row for SRO listing and verification APIs.
 * Preserved export for Module 2 compatibility.
 */
export function toSroDocumentResponse(record: DocumentRecord): SroDocumentResponse {
  return {
    id: record.id,
    documentType: record.documentType,
    otherDocumentName: record.documentType === 'OTHER' ? record.otherDocumentName : null,
    description: record.description ?? null,
    fileName: record.fileName,
    mimeType: record.mimeType,
    fileSize: record.fileSize,
    sha256Hash: record.sha256Hash,
    verificationStatus: record.verificationStatus,
    createdAt: record.createdAt,
  };
}

/**
 * Formats a `documents` row for API responses without exposing internal storage paths.
 */
export function toPublicDocumentMetadata(record: DocumentRecord): DocumentPublicMetadata {
  return {
    id: record.id,
    transferId: record.transferId ?? null,
    uploadedBy: record.uploadedBy,
    documentType: record.documentType,
    otherDocumentName: record.documentType === 'OTHER' ? record.otherDocumentName : null,
    description: record.description ?? null,
    fileName: record.fileName,
    mimeType: record.mimeType,
    fileSize: record.fileSize,
    sha256Hash: record.sha256Hash,
    verificationStatus: record.verificationStatus,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

/**
 * Persists validated document metadata to PostgreSQL (`documents` table).
 * Preserved export for Module 2 compatibility.
 */
export async function createDocumentRecord(input: CreateDocumentInput): Promise<DocumentRecord> {
  const { row } = buildDocumentInsertPayload(input);
  const db = getDb();

  const [created] = await db.insert(documents).values(row).returning();
  return created;
}

/**
 * Lists documents for SRO verification, formatted with `otherDocumentName` and `description`.
 * Preserved export for Module 2 compatibility.
 */
export async function listDocumentsForVerification(
  transferId?: string,
): Promise<SroDocumentResponse[]> {
  const db = getDb();

  const query = db.select().from(documents);
  const rows = transferId
    ? await query.where(eq(documents.transferId, transferId)).orderBy(desc(documents.createdAt))
    : await query.orderBy(desc(documents.createdAt));

  return rows.map(toSroDocumentResponse);
}

function getAllowedMimeTypes(): Set<string> {
  return new Set(
    env.DOCUMENT_ALLOWED_MIME_TYPES.split(',')
      .map((m) => m.trim().toLowerCase())
      .filter(Boolean),
  );
}

function isPrivilegedRole(user: AuthenticatedUser): boolean {
  return user.role === 'SRO' || user.role === 'ADMIN';
}

async function isAuthorizedForTransfer(
  transferId: string,
  actor: AuthenticatedUser,
): Promise<{ exists: boolean; authorized: boolean }> {
  const db = getDb();

  const [transfer] = await db
    .select({ id: transferApplications.id, sellerUserId: transferApplications.sellerUserId })
    .from(transferApplications)
    .where(eq(transferApplications.id, transferId))
    .limit(1);

  if (!transfer) {
    return { exists: false, authorized: false };
  }

  if (isPrivilegedRole(actor) || transfer.sellerUserId === actor.id) {
    return { exists: true, authorized: true };
  }

  const [party] = await db
    .select({ id: transferParties.id })
    .from(transferParties)
    .where(
      and(eq(transferParties.transferId, transferId), eq(transferParties.userId, actor.id)),
    )
    .limit(1);

  return { exists: true, authorized: Boolean(party) };
}

/**
 * Validates and uploads a document file to private storage, computes SHA-256 on the backend,
 * and saves metadata in PostgreSQL. Cleans up stored file if DB insertion fails.
 */
export async function uploadDocument(
  file: UploadDocumentFileInput,
  rawMetadata: unknown,
  actor: AuthenticatedUser,
  ipAddress?: string,
): Promise<DocumentPublicMetadata> {
  const parsedMetadata = documentUploadMetadataSchema.safeParse(rawMetadata);
  if (!parsedMetadata.success) {
    throw new AppError(
      parsedMetadata.error.issues[0]?.message ?? 'Invalid document metadata',
      400,
      'VALIDATION_ERROR',
    );
  }
  const metadata = parsedMetadata.data;

  if (!file.buffer || file.buffer.length === 0 || file.size <= 0) {
    throw new AppError('Uploaded file is empty', 400, 'EMPTY_FILE');
  }

  if (file.size > env.DOCUMENT_MAX_FILE_SIZE) {
    throw new AppError(
      `File size exceeds maximum allowed limit of ${env.DOCUMENT_MAX_FILE_SIZE} bytes`,
      400,
      'FILE_TOO_LARGE',
    );
  }

  const sanitizedName = sanitizeDisplayFileName(file.originalName);
  const expectedMimeFromExt = getExpectedMimeFromExtension(sanitizedName);
  if (!expectedMimeFromExt) {
    throw new AppError('Unsupported file extension', 400, 'UNSUPPORTED_FILE_TYPE');
  }

  const detected = detectFileSignature(file.buffer);
  if (!detected) {
    throw new AppError(
      'File signature does not match any supported document format',
      400,
      'INVALID_FILE_SIGNATURE',
    );
  }

  const allowedMimes = getAllowedMimeTypes();
  if (!allowedMimes.has(detected.mimeType)) {
    throw new AppError('File type is not permitted', 400, 'UNSUPPORTED_FILE_TYPE');
  }

  if (detected.mimeType !== expectedMimeFromExt) {
    throw new AppError(
      'File extension does not match actual file contents',
      400,
      'MIME_TYPE_MISMATCH',
    );
  }

  if (file.clientMimeType && file.clientMimeType.toLowerCase() !== detected.mimeType) {
    throw new AppError(
      'Client-provided MIME type does not match actual file contents',
      400,
      'MIME_TYPE_MISMATCH',
    );
  }

  const db = getDb();

  // Verify transfer ownership/existence when transferId is provided.
  if (metadata.transferId) {
    const [transfer] = await db
      .select({ id: transferApplications.id, sellerUserId: transferApplications.sellerUserId })
      .from(transferApplications)
      .where(eq(transferApplications.id, metadata.transferId))
      .limit(1);

    if (!transfer) {
      throw new AppError('Referenced transfer application not found', 404, 'TRANSFER_NOT_FOUND');
    }

    if (!isPrivilegedRole(actor) && transfer.sellerUserId !== actor.id) {
      throw new AppError(
        'You do not have permission to attach documents to this transfer application',
        403,
        'FORBIDDEN',
      );
    }
  }

  const sha256Hash = computeSha256FromBuffer(file.buffer);
  const storage = getStorageAdapter();

  const uploadResult = await storage.upload({
    buffer: file.buffer,
    extension: detected.extension,
    mimeType: detected.mimeType,
  });

  try {
    const created = await db.transaction(async (tx) => {
      const [doc] = await tx
        .insert(documents)
        .values({
          transferId: metadata.transferId,
          uploadedBy: actor.id,
          documentType: metadata.documentType,
          otherDocumentName: metadata.documentType === 'OTHER' ? metadata.otherDocumentName : null,
          description: metadata.description,
          storageProvider: uploadResult.provider,
          storageReference: uploadResult.storageReference,
          fileName: sanitizedName,
          mimeType: detected.mimeType,
          fileSize: file.buffer.length,
          sha256Hash,
          verificationStatus: 'PENDING',
        })
        .returning();

      await tx.insert(auditLogs).values({
        actorUserId: actor.id,
        action: 'DOCUMENT_UPLOADED',
        entityType: 'document',
        entityId: doc.id,
        newValues: {
          documentType: doc.documentType,
          otherDocumentName: doc.otherDocumentName,
          fileName: doc.fileName,
          mimeType: doc.mimeType,
          fileSize: doc.fileSize,
          sha256Hash: doc.sha256Hash,
          verificationStatus: doc.verificationStatus,
        },
        ipAddress: ipAddress ?? null,
      });

      return doc;
    });

    return toPublicDocumentMetadata(created);
  } catch (dbError) {
    // Roll back stored file if database insert fails so no orphaned files remain.
    await storage.delete(uploadResult.storageReference).catch(() => {});
    throw dbError;
  }
}

export async function listDocuments(
  query: {
    page: number;
    limit: number;
    documentType?: DocumentRecord['documentType'];
    verificationStatus?: DocumentRecord['verificationStatus'];
    transferId?: string;
  },
  actor: AuthenticatedUser,
): Promise<PaginatedDocumentsResult> {
  const db = getDb();
  const conditions: SQL[] = [];

  if (query.transferId && !isPrivilegedRole(actor)) {
    const access = await isAuthorizedForTransfer(query.transferId, actor);
    if (!access.exists) {
      throw new AppError('Referenced transfer application not found', 404, 'TRANSFER_NOT_FOUND');
    }
    if (!access.authorized) {
      throw new AppError(
        'You do not have permission to view documents for this transfer application',
        403,
        'FORBIDDEN',
      );
    }
  }

  if (!isPrivilegedRole(actor) && !query.transferId) {
    conditions.push(eq(documents.uploadedBy, actor.id));
  }
  if (query.documentType) {
    conditions.push(eq(documents.documentType, query.documentType));
  }
  if (query.verificationStatus) {
    conditions.push(eq(documents.verificationStatus, query.verificationStatus));
  }
  if (query.transferId) {
    conditions.push(eq(documents.transferId, query.transferId));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const offset = (query.page - 1) * query.limit;

  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(documents)
    .where(whereClause);

  const rows = await db
    .select()
    .from(documents)
    .where(whereClause)
    .orderBy(desc(documents.createdAt))
    .limit(query.limit)
    .offset(offset);

  return {
    items: rows.map(toPublicDocumentMetadata),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };
}

async function fetchAuthorizedDocument(
  documentId: string,
  actor: AuthenticatedUser,
): Promise<DocumentRecord> {
  const db = getDb();
  const [doc] = await db
    .select()
    .from(documents)
    .where(eq(documents.id, documentId))
    .limit(1);

  if (!doc) {
    throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
  }

  if (isPrivilegedRole(actor)) {
    return doc;
  }

  // Transfer-linked documents ALWAYS enforce transfer authorization (seller or linked party),
  // never granting access solely because the caller knows the document ID.
  if (doc.transferId) {
    const access = await isAuthorizedForTransfer(doc.transferId, actor);
    if (!access.authorized) {
      throw new AppError('You do not have permission to access this document', 403, 'FORBIDDEN');
    }
    return doc;
  }

  if (doc.uploadedBy !== actor.id) {
    throw new AppError('You do not have permission to access this document', 403, 'FORBIDDEN');
  }

  return doc;
}

export async function getDocumentById(
  documentId: string,
  actor: AuthenticatedUser,
): Promise<DocumentPublicMetadata> {
  const doc = await fetchAuthorizedDocument(documentId, actor);
  return toPublicDocumentMetadata(doc);
}

export async function getDocumentForDownload(
  documentId: string,
  actor: AuthenticatedUser,
): Promise<DocumentDownloadResult> {
  const doc = await fetchAuthorizedDocument(documentId, actor);
  const storage = getStorageAdapter();

  const exists = await storage.exists(doc.storageReference);
  if (!exists) {
    throw new AppError('Stored document file could not be found', 404, 'DOCUMENT_FILE_MISSING');
  }

  const stream = await storage.download(doc.storageReference);
  return {
    document: toPublicDocumentMetadata(doc),
    stream,
  };
}

export async function verifyDocumentIntegrity(
  documentId: string,
  actor: AuthenticatedUser,
): Promise<DocumentIntegrityResult> {
  const doc = await fetchAuthorizedDocument(documentId, actor);
  const storage = getStorageAdapter();

  const exists = await storage.exists(doc.storageReference);
  if (!exists) {
    throw new AppError('Stored document file could not be found', 404, 'DOCUMENT_FILE_MISSING');
  }

  const stream = await storage.download(doc.storageReference);
  const computedHash = await computeSha256FromStream(stream);

  return {
    documentId: doc.id,
    valid: computedHash.toLowerCase() === doc.sha256Hash.toLowerCase(),
    storedHash: doc.sha256Hash.toLowerCase(),
    computedHash: computedHash.toLowerCase(),
  };
}

export async function listPendingVerificationDocuments(query: {
  page: number;
  limit: number;
}): Promise<PaginatedDocumentsResult> {
  const db = getDb();
  const whereClause = eq(documents.verificationStatus, 'PENDING');
  const offset = (query.page - 1) * query.limit;

  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(documents)
    .where(whereClause);

  const rows = await db
    .select()
    .from(documents)
    .where(whereClause)
    .orderBy(asc(documents.createdAt))
    .limit(query.limit)
    .offset(offset);

  return {
    items: rows.map(toPublicDocumentMetadata),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };
}

export async function verifyDocument(
  documentId: string,
  input: { verificationStatus: 'VERIFIED' | 'REJECTED'; remarks: string | null },
  officer: AuthenticatedUser,
  ipAddress?: string,
): Promise<DocumentVerificationResult> {
  const db = getDb();
  const now = new Date();

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(documents)
      .where(eq(documents.id, documentId))
      .for('update')
      .limit(1);

    if (!existing) {
      throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
    }

    if (existing.verificationStatus !== 'PENDING') {
      throw new AppError(
        `Cannot transition document verification status from ${existing.verificationStatus} to ${input.verificationStatus}`,
        409,
        'INVALID_STATUS_TRANSITION',
      );
    }

    const [updated] = await tx
      .update(documents)
      .set({
        verificationStatus: input.verificationStatus,
        updatedAt: now,
      })
      .where(eq(documents.id, documentId))
      .returning();

    await tx.insert(auditLogs).values({
      actorUserId: officer.id,
      action:
        input.verificationStatus === 'VERIFIED' ? 'DOCUMENT_VERIFIED' : 'DOCUMENT_REJECTED',
      entityType: 'document',
      entityId: updated.id,
      oldValues: { verificationStatus: existing.verificationStatus },
      newValues: {
        verificationStatus: input.verificationStatus,
        remarks: input.remarks ?? null,
      },
      ipAddress: ipAddress ?? null,
    });

    return {
      document: toPublicDocumentMetadata(updated),
      verification: {
        previousStatus: existing.verificationStatus,
        newStatus: input.verificationStatus,
        verifiedBy: officer.id,
        verifiedAt: now,
        remarks: input.remarks ?? null,
      },
    };
  });
}
