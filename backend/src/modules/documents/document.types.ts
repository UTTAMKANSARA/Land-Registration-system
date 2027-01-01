import type { Readable } from 'node:stream';
import type { DocumentRecord } from '../../services/document.service.js';

export interface DocumentPublicMetadata {
  id: string;
  transferId: string | null;
  uploadedBy: string;
  documentType: DocumentRecord['documentType'];
  otherDocumentName: string | null;
  description: string | null;
  fileName: string;
  mimeType: string;
  fileSize: number;
  sha256Hash: string;
  verificationStatus: DocumentRecord['verificationStatus'];
  createdAt: Date;
  updatedAt: Date;
}

export interface DocumentPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedDocumentsResult {
  items: DocumentPublicMetadata[];
  pagination: DocumentPaginationMeta;
}

export interface DocumentDownloadResult {
  document: DocumentPublicMetadata;
  stream: Readable;
}

export interface DocumentIntegrityResult {
  documentId: string;
  valid: boolean;
  storedHash: string;
  computedHash: string;
}

export interface DocumentVerificationResult {
  document: DocumentPublicMetadata;
  verification: {
    previousStatus: DocumentRecord['verificationStatus'];
    newStatus: 'VERIFIED' | 'REJECTED';
    verifiedBy: string;
    verifiedAt: Date;
    remarks: string | null;
  };
}
