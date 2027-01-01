import { createHash } from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { documents } from '../db/schema/documents.schema.js';
import {
  documentFileMetadataSchema,
  documentMetadataSchema,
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

/**
 * Computes the SHA-256 hexadecimal digest for an uploaded document buffer.
 */
export function computeSha256(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex');
}

/**
 * Validates and builds the database insert payload for the existing `documents` table.
 * Always defaults `verificationStatus` to `PENDING` and normalizes `otherDocumentName` to `null`
 * for predefined document types.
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
 * Persists validated document metadata to PostgreSQL (`documents` table).
 * Actual file binaries are never stored in PostgreSQL.
 */
export async function createDocumentRecord(input: CreateDocumentInput): Promise<DocumentRecord> {
  const { row } = buildDocumentInsertPayload(input);
  const db = getDb();

  const [created] = await db.insert(documents).values(row).returning();
  return created;
}

/**
 * Lists documents for SRO verification, formatted with `otherDocumentName` and `description`.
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
