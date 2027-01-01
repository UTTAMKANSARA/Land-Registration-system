import { describe, expect, it } from 'vitest';
import {
  buildDocumentInsertPayload,
  computeSha256,
  toSroDocumentResponse,
  type DocumentRecord,
} from '../src/services/document.service.js';
import {
  documentMetadataSchema,
  MAX_OTHER_DOCUMENT_NAME_LENGTH,
} from '../src/validators/document.validator.js';

const validFile = {
  fileName: 'affidavit.pdf',
  mimeType: 'application/pdf',
  fileSize: 2048,
  storageProvider: 'PRIVATE_STORAGE' as const,
  storageReference: 'uploads/transfers/affidavit.pdf',
  sha256Hash: computeSha256(Buffer.from('sample-pdf-content')),
};

const uploadedBy = '11111111-1111-4111-8111-111111111111';

describe('Document metadata validation (OTHER support)', () => {
  it('accepts OTHER with a valid document name and trims whitespace', () => {
    const result = documentMetadataSchema.safeParse({
      documentType: 'OTHER',
      otherDocumentName: '  Power of Attorney  ',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.documentType).toBe('OTHER');
      expect(result.data.otherDocumentName).toBe('Power of Attorney');
      expect(result.data.description).toBeNull();
    }
  });

  it('rejects OTHER without a document name', () => {
    const result = documentMetadataSchema.safeParse({
      documentType: 'OTHER',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toContain('otherDocumentName');
    }
  });

  it('rejects OTHER with an empty document name', () => {
    const result = documentMetadataSchema.safeParse({
      documentType: 'OTHER',
      otherDocumentName: '',
    });

    expect(result.success).toBe(false);
  });

  it('rejects OTHER with a whitespace-only document name', () => {
    const result = documentMetadataSchema.safeParse({
      documentType: 'OTHER',
      otherDocumentName: '     ',
    });

    expect(result.success).toBe(false);
  });

  it('rejects OTHER with a name longer than 150 characters', () => {
    const result = documentMetadataSchema.safeParse({
      documentType: 'OTHER',
      otherDocumentName: 'A'.repeat(MAX_OTHER_DOCUMENT_NAME_LENGTH + 1),
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain('150');
    }
  });

  it('accepts OTHER with an optional description', () => {
    const result = documentMetadataSchema.safeParse({
      documentType: 'OTHER',
      otherDocumentName: 'No Objection Certificate',
      description: '  Issued by local municipal authority  ',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.description).toBe('Issued by local municipal authority');
    }
  });

  it('accepts predefined document types and normalizes otherDocumentName to null', () => {
    const result = documentMetadataSchema.safeParse({
      documentType: 'OWNERSHIP_DEED',
      otherDocumentName: 'Should be cleared',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.documentType).toBe('OWNERSHIP_DEED');
      expect(result.data.otherDocumentName).toBeNull();
    }
  });

  it('rejects invalid document types', () => {
    const result = documentMetadataSchema.safeParse({
      documentType: 'PASSPORT',
    });

    expect(result.success).toBe(false);
  });
});

describe('Document service payload & SRO verification formatting', () => {
  it('sets verificationStatus to PENDING by default on new documents', () => {
    const { row } = buildDocumentInsertPayload({
      uploadedBy,
      metadata: {
        documentType: 'OTHER',
        otherDocumentName: 'Affidavit of Heirship',
        description: 'Supporting document for mutation',
      },
      file: validFile,
    });

    expect(row.verificationStatus).toBe('PENDING');
    expect(row.otherDocumentName).toBe('Affidavit of Heirship');
    expect(row.description).toBe('Supporting document for mutation');
    expect(row.sha256Hash).toHaveLength(64);
  });

  it('formats OTHER and predefined documents cleanly for SRO verification', () => {
    const now = new Date();
    const otherRecord: DocumentRecord = {
      id: '22222222-2222-4222-8222-222222222222',
      transferId: null,
      uploadedBy,
      documentType: 'OTHER',
      otherDocumentName: 'Court Order',
      description: 'Partition order reference',
      storageProvider: 'PRIVATE_STORAGE',
      storageReference: 'uploads/court-order.pdf',
      fileName: 'court-order.pdf',
      mimeType: 'application/pdf',
      fileSize: 4096,
      sha256Hash: validFile.sha256Hash,
      verificationStatus: 'PENDING',
      createdAt: now,
      updatedAt: now,
    };

    expect(toSroDocumentResponse(otherRecord)).toEqual({
      id: otherRecord.id,
      documentType: 'OTHER',
      otherDocumentName: 'Court Order',
      description: 'Partition order reference',
      fileName: 'court-order.pdf',
      mimeType: 'application/pdf',
      fileSize: 4096,
      sha256Hash: validFile.sha256Hash,
      verificationStatus: 'PENDING',
      createdAt: now,
    });

    const predefinedRecord: DocumentRecord = {
      ...otherRecord,
      documentType: 'TAX_RECEIPT',
      otherDocumentName: 'Ignored value',
      description: null,
    };

    expect(toSroDocumentResponse(predefinedRecord).otherDocumentName).toBeNull();
  });
});
