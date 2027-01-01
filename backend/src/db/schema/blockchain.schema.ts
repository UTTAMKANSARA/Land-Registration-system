import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import {
  blockchainTransactionStatusEnum,
  blockchainTransactionTypeEnum,
  signatureStatusEnum,
} from './enums.js';
import { transferApplications } from './transfers.schema.js';
import { users } from './users.schema.js';

export const digitalSignatures = pgTable(
  'digital_signatures',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    transferId: uuid('transfer_id')
      .notNull()
      .references(() => transferApplications.id, { onDelete: 'restrict' }),
    signerUserId: uuid('signer_user_id').references(() => users.id, { onDelete: 'restrict' }),
    signerName: varchar('signer_name', { length: 150 }).notNull(),
    signatureProvider: varchar('signature_provider', { length: 80 }).notNull(),
    signatureReference: varchar('signature_reference', { length: 255 }).notNull(),
    documentHash: varchar('document_hash', { length: 64 }).notNull(),
    status: signatureStatusEnum('status').default('PENDING').notNull(),
    signedAt: timestamp('signed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('digital_signatures_transfer_id_idx').on(table.transferId),
    index('digital_signatures_signer_user_id_idx').on(table.signerUserId),
    index('digital_signatures_status_idx').on(table.status),
  ],
);

export const blockchainTransactions = pgTable(
  'blockchain_transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    transferId: uuid('transfer_id')
      .notNull()
      .references(() => transferApplications.id, { onDelete: 'restrict' }),
    networkName: varchar('network_name', { length: 100 }).notNull(),
    channelName: varchar('channel_name', { length: 100 }).notNull(),
    chaincodeName: varchar('chaincode_name', { length: 100 }).notNull(),
    transactionId: varchar('transaction_id', { length: 128 }).notNull(),
    documentHash: varchar('document_hash', { length: 64 }).notNull(),
    transactionType: blockchainTransactionTypeEnum('transaction_type').notNull(),
    status: blockchainTransactionStatusEnum('status').default('PENDING').notNull(),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).defaultNow().notNull(),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    errorMessage: text('error_message'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('blockchain_transactions_tx_id_uidx').on(table.transactionId),
    index('blockchain_transactions_transfer_id_idx').on(table.transferId),
    index('blockchain_transactions_status_idx').on(table.status),
  ],
);
