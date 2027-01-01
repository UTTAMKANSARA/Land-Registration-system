import { index, numeric, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { blockchainTransactions } from './blockchain.schema.js';
import { mutationStatusEnum, ownershipEventTypeEnum } from './enums.js';
import { properties } from './properties.schema.js';
import { transferApplications } from './transfers.schema.js';
import { users } from './users.schema.js';

export const mutationRequests = pgTable(
  'mutation_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    transferId: uuid('transfer_id')
      .notNull()
      .references(() => transferApplications.id, { onDelete: 'restrict' }),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'restrict' }),
    status: mutationStatusEnum('status').default('PENDING').notNull(),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    remarks: text('remarks'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('mutation_requests_transfer_id_idx').on(table.transferId),
    index('mutation_requests_property_id_idx').on(table.propertyId),
    index('mutation_requests_status_idx').on(table.status),
  ],
);

export const ownershipHistory = pgTable(
  'ownership_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'restrict' }),
    previousOwnerId: uuid('previous_owner_id').references(() => users.id, {
      onDelete: 'restrict',
    }),
    newOwnerId: uuid('new_owner_id').references(() => users.id, { onDelete: 'restrict' }),
    transferId: uuid('transfer_id').references(() => transferApplications.id, {
      onDelete: 'restrict',
    }),
    previousArea: numeric('previous_area', { precision: 18, scale: 4 }),
    newArea: numeric('new_area', { precision: 18, scale: 4 }).notNull(),
    eventType: ownershipEventTypeEnum('event_type').notNull(),
    blockchainTransactionId: uuid('blockchain_transaction_id').references(
      () => blockchainTransactions.id,
      { onDelete: 'restrict' },
    ),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('ownership_history_property_id_idx').on(table.propertyId),
    index('ownership_history_previous_owner_id_idx').on(table.previousOwnerId),
    index('ownership_history_new_owner_id_idx').on(table.newOwnerId),
    index('ownership_history_transfer_id_idx').on(table.transferId),
    index('ownership_history_blockchain_tx_id_idx').on(table.blockchainTransactionId),
  ],
);
