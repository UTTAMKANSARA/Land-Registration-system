import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import {
  deedStatusEnum,
  documentTypeEnum,
  documentVerificationStatusEnum,
  storageProviderEnum,
} from './enums.js';
import { transferApplications } from './transfers.schema.js';
import { users } from './users.schema.js';

export const documents = pgTable(
  'documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    transferId: uuid('transfer_id').references(() => transferApplications.id, {
      onDelete: 'restrict',
    }),
    uploadedBy: uuid('uploaded_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    documentType: documentTypeEnum('document_type').notNull(),
    otherDocumentName: varchar('other_document_name', { length: 150 }),
    description: text('description'),
    storageProvider: storageProviderEnum('storage_provider').notNull(),
    storageReference: varchar('storage_reference', { length: 500 }).notNull(),
    fileName: varchar('file_name', { length: 255 }).notNull(),
    mimeType: varchar('mime_type', { length: 120 }).notNull(),
    fileSize: bigint('file_size', { mode: 'number' }).notNull(),
    sha256Hash: varchar('sha256_hash', { length: 64 }).notNull(),
    verificationStatus: documentVerificationStatusEnum('verification_status')
      .default('PENDING')
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('documents_transfer_id_idx').on(table.transferId),
    index('documents_uploaded_by_idx').on(table.uploadedBy),
    index('documents_document_type_idx').on(table.documentType),
    index('documents_sha256_hash_idx').on(table.sha256Hash),
    index('documents_verification_status_idx').on(table.verificationStatus),
    check('documents_file_size_positive_chk', sql`${table.fileSize} > 0`),
    check(
      'documents_other_name_chk',
      sql`(${table.documentType} = 'OTHER' AND ${table.otherDocumentName} IS NOT NULL AND length(trim(${table.otherDocumentName})) > 0) OR (${table.documentType} <> 'OTHER' AND ${table.otherDocumentName} IS NULL)`,
    ),
  ],
);

export const draftDeeds = pgTable(
  'draft_deeds',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    transferId: uuid('transfer_id')
      .notNull()
      .references(() => transferApplications.id, { onDelete: 'restrict' }),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'restrict' }),
    version: integer('version').notNull(),
    generatedAt: timestamp('generated_at', { withTimezone: true }).defaultNow().notNull(),
    status: deedStatusEnum('status').default('DRAFT').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('draft_deeds_transfer_version_uidx').on(table.transferId, table.version),
    index('draft_deeds_document_id_idx').on(table.documentId),
    check('draft_deeds_version_positive_chk', sql`${table.version} > 0`),
  ],
);

export const registryDeeds = pgTable(
  'registry_deeds',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    transferId: uuid('transfer_id')
      .notNull()
      .references(() => transferApplications.id, { onDelete: 'restrict' }),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'restrict' }),
    deedNumber: varchar('deed_number', { length: 80 }).notNull(),
    finalHash: varchar('final_hash', { length: 64 }).notNull(),
    registeredAt: timestamp('registered_at', { withTimezone: true }).defaultNow().notNull(),
    status: deedStatusEnum('status').default('REGISTERED').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('registry_deeds_transfer_id_uidx').on(table.transferId),
    uniqueIndex('registry_deeds_deed_number_uidx').on(table.deedNumber),
    index('registry_deeds_document_id_idx').on(table.documentId),
  ],
);
