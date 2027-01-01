import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import * as dbModule from '../src/db/index.js';
import { documents } from '../src/db/schema/documents.schema.js';
import { auditLogs } from '../src/db/schema/system.schema.js';
import { transferApplications, transferParties } from '../src/db/schema/transfers.schema.js';
import { resetAuthUserLookup, setAuthUserLookup } from '../src/middleware/auth.middleware.js';
import { LocalStorageAdapter } from '../src/modules/documents/storage/local.storage.js';
import {
  resetStorageAdapter,
  setStorageAdapter,
} from '../src/modules/documents/storage/storage.factory.js';
import type {
  StorageProviderAdapter,
  StorageUploadInput,
  StorageUploadResult,
} from '../src/modules/documents/storage/storage.interface.js';
import {
  computeSha256FromBuffer,
  sanitizeDisplayFileName,
} from '../src/modules/documents/utils/file-hash.js';
import type { DocumentRecord } from '../src/services/document.service.js';
import type { AuthenticatedUser } from '../src/types/auth.types.js';
import { signAccessToken } from '../src/utils/tokens.js';

env.JWT_ACCESS_SECRET = 'test_only_jwt_access_secret_at_least_32_characters_long';

const VALID_PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.from('Sample PDF document body')]);
const VALID_PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('fake-png-body'),
]);
const VALID_JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('fake-jpeg')]);

const citizenUser: AuthenticatedUser = {
  id: '11111111-1111-4111-8111-111111111101',
  email: 'citizen@example.com',
  fullName: 'Citizen One',
  role: 'CITIZEN',
  status: 'ACTIVE',
  emailVerifiedAt: new Date(),
};

const otherCitizen: AuthenticatedUser = {
  id: '11111111-1111-4111-8111-111111111102',
  email: 'other@example.com',
  fullName: 'Citizen Two',
  role: 'CITIZEN',
  status: 'ACTIVE',
  emailVerifiedAt: new Date(),
};

const sroUser: AuthenticatedUser = {
  id: '22222222-2222-4222-8222-222222222201',
  email: 'sro@example.com',
  fullName: 'SRO Officer',
  role: 'SRO',
  status: 'ACTIVE',
  emailVerifiedAt: new Date(),
};

const adminUser: AuthenticatedUser = {
  id: '33333333-3333-4333-8333-333333333301',
  email: 'admin@example.com',
  fullName: 'Admin User',
  role: 'ADMIN',
  status: 'ACTIVE',
  emailVerifiedAt: new Date(),
};

function tokenFor(user: AuthenticatedUser): string {
  return signAccessToken({ sub: user.id, role: user.role });
}

// In-memory storage mock
class MemoryStorageAdapter implements StorageProviderAdapter {
  public readonly provider = 'LOCAL' as const;
  public files = new Map<string, Buffer>();
  public failNextUpload = false;
  public deletedRefs: string[] = [];

  async upload(input: StorageUploadInput): Promise<StorageUploadResult> {
    if (this.failNextUpload) {
      this.failNextUpload = false;
      throw new Error('Simulated storage write failure');
    }
    const ref = `documents/${randomUUID()}.${input.extension}`;
    this.files.set(ref, Buffer.from(input.buffer));
    return { provider: this.provider, storageReference: ref };
  }

  async download(storageReference: string): Promise<Readable> {
    const buf = this.files.get(storageReference);
    if (!buf) {
      throw new Error('File not found in memory storage');
    }
    return Readable.from([buf]);
  }

  async delete(storageReference: string): Promise<void> {
    this.deletedRefs.push(storageReference);
    this.files.delete(storageReference);
  }

  async exists(storageReference: string): Promise<boolean> {
    return this.files.has(storageReference);
  }
}

interface SqlCondition {
  column: string;
  op: '=' | 'isNull';
  value: unknown;
}

interface ConditionGroup {
  type: 'and' | 'or';
  items: Array<SqlCondition | ConditionGroup>;
}

function parseSqlExpr(expr: unknown): SqlCondition | ConditionGroup | null {
  if (!expr || typeof expr !== 'object') return null;
  const chunks = (expr as { queryChunks?: unknown[] }).queryChunks;
  if (!Array.isArray(chunks)) return null;

  const nested: Array<SqlCondition | ConditionGroup> = [];
  for (const chunk of chunks) {
    if (chunk && typeof chunk === 'object' && 'queryChunks' in chunk) {
      const p = parseSqlExpr(chunk);
      if (p) nested.push(p);
    }
  }
  if (nested.length > 0) return { type: 'and', items: nested };

  let column: string | null = null;
  let op: SqlCondition['op'] = '=';
  let value: unknown = undefined;

  for (const chunk of chunks) {
    if (
      chunk &&
      typeof chunk === 'object' &&
      'name' in chunk &&
      typeof (chunk as { name: unknown }).name === 'string'
    ) {
      column = (chunk as { name: string }).name;
    } else if (chunk && typeof chunk === 'object' && 'value' in chunk) {
      const val = (chunk as { value: unknown }).value;
      if (Array.isArray(val) && val.some((v) => typeof v === 'string' && v.toLowerCase().includes('is null'))) {
        op = 'isNull';
      } else if (!Array.isArray(val)) {
        value = val;
      }
    }
  }

  return column ? { column, op, value } : null;
}

const columnToKey: Record<string, string> = {
  id: 'id',
  transfer_id: 'transferId',
  uploaded_by: 'uploadedBy',
  document_type: 'documentType',
  verification_status: 'verificationStatus',
  seller_user_id: 'sellerUserId',
  user_id: 'userId',
};

function matchesCondition(row: Record<string, unknown>, cond: SqlCondition | ConditionGroup): boolean {
  if ('type' in cond) return cond.items.every((item) => matchesCondition(row, item));
  const key = columnToKey[cond.column] ?? cond.column;
  if (cond.op === 'isNull') return row[key] === null || row[key] === undefined;
  return row[key] === cond.value;
}

interface MockQueryBuilder {
  where: (expr: unknown) => MockQueryBuilder;
  orderBy: (expr: unknown) => MockQueryBuilder;
  for: (strength: 'update' | 'no key update' | 'share' | 'key share') => MockQueryBuilder;
  limit: (n: number) => MockQueryBuilder;
  offset: (n: number) => MockQueryBuilder;
  then: (resolve: (val: unknown) => unknown, reject: (err: unknown) => unknown) => Promise<unknown>;
}

interface MockInsertResult {
  returning: () => Promise<Array<Record<string, unknown>>>;
  then: (resolve: (val: unknown) => unknown, reject: (err: unknown) => unknown) => Promise<unknown>;
}

interface MockDb {
  select: (fields?: unknown) => { from: (table: unknown) => MockQueryBuilder };
  insert: (table: unknown) => { values: (values: Record<string, unknown>) => MockInsertResult };
  update: (table: unknown) => {
    set: (values: Record<string, unknown>) => {
      where: (expr: unknown) => {
        returning: () => Promise<Array<Record<string, unknown>>>;
        then: (resolve: (val: unknown) => unknown, reject: (err: unknown) => unknown) => Promise<unknown>;
      };
    };
  };
  transaction: <T>(fn: (tx: MockDb) => Promise<T>) => Promise<T>;
}

let docRows: DocumentRecord[] = [];
let auditRows: Array<Record<string, unknown>> = [];
let transferRows: Array<Record<string, unknown>> = [];
let transferPartyRows: Array<Record<string, unknown>> = [];
let failNextDocInsert = false;
let memoryStorage: MemoryStorageAdapter;

function getTableRows(table: unknown): Array<Record<string, unknown>> {
  if (table === documents) return docRows as unknown as Array<Record<string, unknown>>;
  if (table === auditLogs) return auditRows;
  if (table === transferApplications) return transferRows;
  if (table === transferParties) return transferPartyRows;
  throw new Error('Unexpected mock table');
}

function createMockDb(): MockDb {
  const db: MockDb = {
    select: (fields?: unknown) => ({
      from: (table: unknown) => {
        const countMode = Boolean(fields && typeof fields === 'object' && 'total' in fields);
        let filtered = [...getTableRows(table)];
        let offsetVal = 0;
        let limitVal: number | null = null;

        const compute = () => {
          if (countMode) return [{ total: filtered.length }];
          return limitVal === null
            ? filtered.slice(offsetVal)
            : filtered.slice(offsetVal, offsetVal + limitVal);
        };

        const builder: MockQueryBuilder = {
          where: (expr: unknown) => {
            const parsed = parseSqlExpr(expr);
            if (parsed) filtered = filtered.filter((r) => matchesCondition(r, parsed));
            return builder;
          },
          orderBy: () => builder,
          for: () => builder,
          limit: (n: number) => {
            limitVal = n;
            return builder;
          },
          offset: (n: number) => {
            offsetVal = n;
            return builder;
          },
          then: (resolve, reject) => Promise.resolve(compute()).then(resolve, reject),
        };
        return builder;
      },
    }),
    insert: (table: unknown) => ({
      values: (values: Record<string, unknown>) => {
        if (table === documents && failNextDocInsert) {
          failNextDocInsert = false;
          const err = new Error('Simulated DB insert failure');
          return {
            returning: async () => {
              throw err;
            },
            then: (_r, reject) => Promise.reject(err).catch(reject),
          };
        }
        const now = new Date();
        const record: Record<string, unknown> = {
          id: randomUUID(),
          createdAt: now,
          updatedAt: now,
          ...values,
        };
        getTableRows(table).push(record);
        return {
          returning: async () => [record],
          then: (resolve, reject) => Promise.resolve([record]).then(resolve, reject),
        };
      },
    }),
    update: (table: unknown) => ({
      set: (values: Record<string, unknown>) => ({
        where: (expr: unknown) => {
          const parsed = parseSqlExpr(expr);
          const updated: Array<Record<string, unknown>> = [];
          for (const row of getTableRows(table)) {
            if (!parsed || matchesCondition(row, parsed)) {
              Object.assign(row, values);
              updated.push(row);
            }
          }
          return {
            returning: async () => updated,
            then: (resolve: (val: unknown) => unknown, reject: (err: unknown) => unknown) =>
              Promise.resolve(updated).then(resolve, reject),
          };
        },
      }),
    }),
    transaction: async <T>(fn: (tx: MockDb) => Promise<T>): Promise<T> => {
      const snapDocs = docRows.map((r) => ({ ...r }));
      const snapAudits = auditRows.map((r) => ({ ...r }));
      try {
        return await fn(db);
      } catch (err) {
        docRows = snapDocs;
        auditRows = snapAudits;
        throw err;
      }
    },
  };
  return db;
}

const { default: app } = await import('../src/app.js');

beforeEach(() => {
  docRows = [];
  auditRows = [];
  transferRows = [];
  transferPartyRows = [];
  failNextDocInsert = false;
  memoryStorage = new MemoryStorageAdapter();
  setStorageAdapter(memoryStorage);
  vi.spyOn(dbModule, 'getDb').mockReturnValue(createMockDb() as never);

  const users = new Map([
    [citizenUser.id, citizenUser],
    [otherCitizen.id, otherCitizen],
    [sroUser.id, sroUser],
    [adminUser.id, adminUser],
  ]);
  setAuthUserLookup(async (id) => users.get(id) ?? null);
});

afterEach(() => {
  resetStorageAdapter();
  resetAuthUserLookup();
});

describe('POST /api/v1/documents/upload', () => {
  it('uploads a valid PDF, computes SHA-256, sets PENDING, and hides storageReference', async () => {
    const res = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .field('documentType', 'OWNERSHIP_DEED')
      .attach('file', VALID_PDF, { filename: 'deed.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(201);
    expect(res.body.data.document.documentType).toBe('OWNERSHIP_DEED');
    expect(res.body.data.document.verificationStatus).toBe('PENDING');
    expect(res.body.data.document.uploadedBy).toBe(citizenUser.id);
    expect(res.body.data.document.sha256Hash).toBe(computeSha256FromBuffer(VALID_PDF));
    expect(res.body.data.document.storageReference).toBeUndefined();
    expect(res.body.data.document.storageProvider).toBeUndefined();
    expect(memoryStorage.files.size).toBe(1);
  });

  it('uploads valid PNG and JPEG images', async () => {
    const pngRes = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .field('documentType', 'IDENTITY_PROOF')
      .attach('file', VALID_PNG, { filename: 'id.png', contentType: 'image/png' });
    expect(pngRes.status).toBe(201);
    expect(pngRes.body.data.document.mimeType).toBe('image/png');

    const jpgRes = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .field('documentType', 'SURVEY_MAP')
      .attach('file', VALID_JPEG, { filename: 'map.jpg', contentType: 'image/jpeg' });
    expect(jpgRes.status).toBe(201);
    expect(jpgRes.body.data.document.mimeType).toBe('image/jpeg');
  });

  it('rejects missing file', async () => {
    const res = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .field('documentType', 'OWNERSHIP_DEED');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('FILE_REQUIRED');
  });

  it('rejects unsupported file extension', async () => {
    const res = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .field('documentType', 'OWNERSHIP_DEED')
      .attach('file', Buffer.from('echo hi'), { filename: 'evil.sh', contentType: 'text/plain' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('UNSUPPORTED_FILE_TYPE');
  });

  it('rejects spoofed MIME type and invalid file signature', async () => {
    // Valid .pdf extension and claimed MIME, but executable/text bytes
    const badSig = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .field('documentType', 'OWNERSHIP_DEED')
      .attach('file', Buffer.from('MZ-fake-exe-payload'), {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      });
    expect(badSig.status).toBe(400);
    expect(badSig.body.code).toBe('INVALID_FILE_SIGNATURE');

    // Real PNG bytes disguised as .pdf
    const mismatch = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .field('documentType', 'OWNERSHIP_DEED')
      .attach('file', VALID_PNG, { filename: 'spoof.pdf', contentType: 'application/pdf' });
    expect(mismatch.status).toBe(400);
    expect(mismatch.body.code).toBe('MIME_TYPE_MISMATCH');
  });

  it('rejects invalid documentType and OTHER without otherDocumentName', async () => {
    const invalidType = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .field('documentType', 'NOT_A_TYPE')
      .attach('file', VALID_PDF, { filename: 'doc.pdf', contentType: 'application/pdf' });
    expect(invalidType.status).toBe(400);

    const missingOther = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .field('documentType', 'OTHER')
      .attach('file', VALID_PDF, { filename: 'doc.pdf', contentType: 'application/pdf' });
    expect(missingOther.status).toBe(400);
  });

  it('rejects client-supplied protected metadata', async () => {
    const res = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .field('documentType', 'OWNERSHIP_DEED')
      .field('verificationStatus', 'VERIFIED')
      .attach('file', VALID_PDF, { filename: 'doc.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(400);
    expect(memoryStorage.files.size).toBe(0);
  });

  it('handles storage failure without creating DB metadata', async () => {
    memoryStorage.failNextUpload = true;

    const res = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .field('documentType', 'OWNERSHIP_DEED')
      .attach('file', VALID_PDF, { filename: 'doc.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(500);
    expect(docRows).toHaveLength(0);
  });

  it('deletes stored file when DB insertion fails', async () => {
    failNextDocInsert = true;

    const res = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .field('documentType', 'OWNERSHIP_DEED')
      .attach('file', VALID_PDF, { filename: 'doc.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(500);
    expect(memoryStorage.deletedRefs).toHaveLength(1);
    expect(memoryStorage.files.size).toBe(0);
  });
});

describe('Document retrieval, download, integrity, and verification', () => {
  it('lists own documents with pagination and blocks unrelated citizen access', async () => {
    const up1 = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .field('documentType', 'OWNERSHIP_DEED')
      .attach('file', VALID_PDF, { filename: 'd1.pdf', contentType: 'application/pdf' });

    const docId = up1.body.data.document.id as string;

    const ownList = await request(app)
      .get('/api/v1/documents?page=1&limit=5&documentType=OWNERSHIP_DEED')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`);
    expect(ownList.status).toBe(200);
    expect(ownList.body.data.items).toHaveLength(1);

    const otherList = await request(app)
      .get('/api/v1/documents')
      .set('Authorization', `Bearer ${tokenFor(otherCitizen)}`);
    expect(otherList.status).toBe(200);
    expect(otherList.body.data.items).toHaveLength(0);

    const otherDetail = await request(app)
      .get(`/api/v1/documents/${docId}`)
      .set('Authorization', `Bearer ${tokenFor(otherCitizen)}`);
    expect(otherDetail.status).toBe(403);
  });

  it('streams authorized download and verifies SHA-256 integrity (valid + mismatch + missing)', async () => {
    const up = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .field('documentType', 'TAX_RECEIPT')
      .attach('file', VALID_PDF, { filename: 'receipt.pdf', contentType: 'application/pdf' });

    const docId = up.body.data.document.id as string;

    const dl = await request(app)
      .get(`/api/v1/documents/${docId}/download`)
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`);
    expect(dl.status).toBe(200);
    expect(dl.headers['content-type']).toContain('application/pdf');
    expect(dl.headers['content-disposition']).toContain('attachment');

    const okIntegrity = await request(app)
      .get(`/api/v1/documents/${docId}/integrity`)
      .set('Authorization', `Bearer ${tokenFor(sroUser)}`);
    expect(okIntegrity.status).toBe(200);
    expect(okIntegrity.body.data.valid).toBe(true);

    // Tamper with stored bytes -> mismatch detected
    const ref = docRows[0].storageReference;
    memoryStorage.files.set(ref, Buffer.from('%PDF-1.4\nTAMPERED'));
    const badIntegrity = await request(app)
      .get(`/api/v1/documents/${docId}/integrity`)
      .set('Authorization', `Bearer ${tokenFor(sroUser)}`);
    expect(badIntegrity.status).toBe(200);
    expect(badIntegrity.body.data.valid).toBe(false);

    // Delete stored object -> missing file handled cleanly
    memoryStorage.files.delete(ref);
    const missingDl = await request(app)
      .get(`/api/v1/documents/${docId}/download`)
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`);
    expect(missingDl.status).toBe(404);
    expect(missingDl.body.code).toBe('DOCUMENT_FILE_MISSING');
  });

  it('allows SRO/Admin verification, enforces rejection remarks, and forbids citizens', async () => {
    const up = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .field('documentType', 'OTHER')
      .field('otherDocumentName', 'Affidavit')
      .attach('file', VALID_PDF, { filename: 'aff.pdf', contentType: 'application/pdf' });
    const docId = up.body.data.document.id as string;

    // Citizen cannot view pending queue or verify
    expect(
      (
        await request(app)
          .get('/api/v1/documents/verification/pending')
          .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .patch(`/api/v1/documents/${docId}/verification`)
          .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
          .send({ verificationStatus: 'VERIFIED' })
      ).status,
    ).toBe(403);

    // Rejection requires remarks
    const missingRemarks = await request(app)
      .patch(`/api/v1/documents/${docId}/verification`)
      .set('Authorization', `Bearer ${tokenFor(sroUser)}`)
      .send({ verificationStatus: 'REJECTED' });
    expect(missingRemarks.status).toBe(400);

    // SRO approves
    const approve = await request(app)
      .patch(`/api/v1/documents/${docId}/verification`)
      .set('Authorization', `Bearer ${tokenFor(sroUser)}`)
      .send({ verificationStatus: 'VERIFIED', remarks: 'Clear scan' });
    expect(approve.status).toBe(200);
    expect(approve.body.data.document.verificationStatus).toBe('VERIFIED');

    // Repeated transition blocked
    const repeat = await request(app)
      .patch(`/api/v1/documents/${docId}/verification`)
      .set('Authorization', `Bearer ${tokenFor(adminUser)}`)
      .send({ verificationStatus: 'REJECTED', remarks: 'Late reject' });
    expect(repeat.status).toBe(409);
    expect(repeat.body.code).toBe('INVALID_STATUS_TRANSITION');
  });
});

describe('LocalStorageAdapter security', () => {
  it('blocks path traversal and avoids filename collisions', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'eland-doc-test-'));
    try {
      const adapter = new LocalStorageAdapter(tmpDir);

      await expect(adapter.download('../../etc/passwd')).rejects.toThrow();
      await expect(adapter.delete('documents/../../secret.txt')).rejects.toThrow();

      const first = await adapter.upload({ buffer: VALID_PDF, extension: 'pdf', mimeType: 'application/pdf' });
      const second = await adapter.upload({ buffer: VALID_PDF, extension: 'pdf', mimeType: 'application/pdf' });
      expect(first.storageReference).not.toBe(second.storageReference);
      expect(path.isAbsolute(first.storageReference)).toBe(false);

      expect(sanitizeDisplayFileName('..\\..\\evil"name.pdf')).toBe('evilname.pdf');
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('Module 5 Audit: rejection audit log, transfer-linked auth, and upload size limit', () => {
  it('records DOCUMENT_REJECTED with remarks in audit_logs when Admin rejects a PENDING document', async () => {
    const up = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .field('documentType', 'OWNERSHIP_DEED')
      .attach('file', VALID_PDF, { filename: 'blurry.pdf', contentType: 'application/pdf' });
    const docId = up.body.data.document.id as string;

    const rejectRes = await request(app)
      .patch(`/api/v1/documents/${docId}/verification`)
      .set('Authorization', `Bearer ${tokenFor(adminUser)}`)
      .send({ verificationStatus: 'REJECTED', remarks: 'Scan is unreadable' });

    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.document.verificationStatus).toBe('REJECTED');
    expect(rejectRes.body.data.verification.remarks).toBe('Scan is unreadable');

    const auditEntry = auditRows.find(
      (a) => a.action === 'DOCUMENT_REJECTED' && a.entityId === docId,
    );
    expect(auditEntry).toBeDefined();
    expect(auditEntry?.actorUserId).toBe(adminUser.id);
    expect((auditEntry?.newValues as Record<string, unknown>)?.remarks).toBe('Scan is unreadable');
  });

  it('enforces transfer existence and participation on upload, list, detail, download, and integrity', async () => {
    const missingTransferId = randomUUID();
    const missingUpload = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .field('documentType', 'OWNERSHIP_DEED')
      .field('transferId', missingTransferId)
      .attach('file', VALID_PDF, { filename: 'deed.pdf', contentType: 'application/pdf' });
    expect(missingUpload.status).toBe(404);
    expect(missingUpload.body.code).toBe('TRANSFER_NOT_FOUND');

    const transferId = randomUUID();
    transferRows.push({
      id: transferId,
      sellerUserId: citizenUser.id,
      status: 'DRAFT',
    });

    // Unrelated citizen cannot attach documents to citizenUser's transfer
    const unauthUpload = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(otherCitizen)}`)
      .field('documentType', 'OWNERSHIP_DEED')
      .field('transferId', transferId)
      .attach('file', VALID_PDF, { filename: 'deed.pdf', contentType: 'application/pdf' });
    expect(unauthUpload.status).toBe(403);

    // Seller uploads successfully
    const okUpload = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .field('documentType', 'OWNERSHIP_DEED')
      .field('transferId', transferId)
      .attach('file', VALID_PDF, { filename: 'transfer-deed.pdf', contentType: 'application/pdf' });
    expect(okUpload.status).toBe(201);
    const docId = okUpload.body.data.document.id as string;

    // Unrelated citizen cannot list, view, download, or check integrity of transfer document
    expect(
      (
        await request(app)
          .get(`/api/v1/documents?transferId=${transferId}`)
          .set('Authorization', `Bearer ${tokenFor(otherCitizen)}`)
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .get(`/api/v1/documents/${docId}`)
          .set('Authorization', `Bearer ${tokenFor(otherCitizen)}`)
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .get(`/api/v1/documents/${docId}/download`)
          .set('Authorization', `Bearer ${tokenFor(otherCitizen)}`)
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .get(`/api/v1/documents/${docId}/integrity`)
          .set('Authorization', `Bearer ${tokenFor(otherCitizen)}`)
      ).status,
    ).toBe(403);

    // Once linked as a buyer in transfer_parties, otherCitizen can list & view the transfer document
    transferPartyRows.push({
      id: randomUUID(),
      transferId,
      userId: otherCitizen.id,
      partyType: 'BUYER',
    });

    const buyerList = await request(app)
      .get(`/api/v1/documents?transferId=${transferId}`)
      .set('Authorization', `Bearer ${tokenFor(otherCitizen)}`);
    expect(buyerList.status).toBe(200);
    expect(buyerList.body.data.items).toHaveLength(1);

    const buyerDetail = await request(app)
      .get(`/api/v1/documents/${docId}`)
      .set('Authorization', `Bearer ${tokenFor(otherCitizen)}`);
    expect(buyerDetail.status).toBe(200);
  });

  it('rejects oversized uploads at the Multer middleware layer with 400 FILE_TOO_LARGE', async () => {
    const oversized = Buffer.concat([
      Buffer.from('%PDF-1.4\n'),
      Buffer.alloc(env.DOCUMENT_MAX_FILE_SIZE + 1024, 0x41),
    ]);

    const res = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .field('documentType', 'OWNERSHIP_DEED')
      .attach('file', oversized, { filename: 'huge.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('FILE_TOO_LARGE');
    expect(memoryStorage.files.size).toBe(0);
    expect(docRows).toHaveLength(0);
  });
});
