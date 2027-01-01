import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  check,
  index,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import {
  partyTypeEnum,
  saleTypeEnum,
  transferStatusEnum,
  withdrawalReasonEnum,
  withdrawalStatusEnum,
} from './enums.js';
import { properties } from './properties.schema.js';
import { users } from './users.schema.js';

export const transferApplications = pgTable(
  'transfer_applications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    applicationNumber: varchar('application_number', { length: 60 }).notNull(),
    propertyId: uuid('property_id')
      .notNull()
      .references((): AnyPgColumn => properties.id, { onDelete: 'restrict' }),
    sellerUserId: uuid('seller_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    saleArea: numeric('sale_area', { precision: 18, scale: 4 }).notNull(),
    saleType: saleTypeEnum('sale_type').notNull(),
    status: transferStatusEnum('status').default('DRAFT').notNull(),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    withdrawnAt: timestamp('withdrawn_at', { withTimezone: true }),
    withdrawalReason: withdrawalReasonEnum('withdrawal_reason'),
    withdrawnBy: uuid('withdrawn_by').references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('transfer_applications_number_uidx').on(table.applicationNumber),
    index('transfer_applications_property_id_idx').on(table.propertyId),
    index('transfer_applications_seller_user_id_idx').on(table.sellerUserId),
    index('transfer_applications_status_idx').on(table.status),
    check('transfer_applications_sale_area_positive_chk', sql`${table.saleArea} > 0`),
  ],
);

export const transferParties = pgTable(
  'transfer_parties',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    transferId: uuid('transfer_id')
      .notNull()
      .references(() => transferApplications.id, { onDelete: 'restrict' }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'restrict' }),
    partyType: partyTypeEnum('party_type').notNull(),
    fullName: varchar('full_name', { length: 150 }).notNull(),
    phone: varchar('phone', { length: 20 }).notNull(),
    email: varchar('email', { length: 255 }),
    address: text('address').notNull(),
    identityReference: varchar('identity_reference', { length: 100 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('transfer_parties_transfer_id_idx').on(table.transferId),
    index('transfer_parties_user_id_idx').on(table.userId),
    index('transfer_parties_party_type_idx').on(table.transferId, table.partyType),
  ],
);

export const witnesses = pgTable(
  'witnesses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    transferId: uuid('transfer_id')
      .notNull()
      .references(() => transferApplications.id, { onDelete: 'restrict' }),
    fullName: varchar('full_name', { length: 150 }).notNull(),
    phone: varchar('phone', { length: 20 }).notNull(),
    address: text('address').notNull(),
    identityReference: varchar('identity_reference', { length: 100 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('witnesses_transfer_id_idx').on(table.transferId)],
);

export const withdrawalRequests = pgTable(
  'withdrawal_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    transferId: uuid('transfer_id')
      .notNull()
      .references(() => transferApplications.id, { onDelete: 'restrict' }),
    requestedBy: uuid('requested_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    reason: withdrawalReasonEnum('reason').notNull(),
    remarks: text('remarks'),
    status: withdrawalStatusEnum('status').default('REQUESTED').notNull(),
    reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'restrict' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('withdrawal_requests_transfer_id_idx').on(table.transferId),
    index('withdrawal_requests_requested_by_idx').on(table.requestedBy),
    index('withdrawal_requests_status_idx').on(table.status),
  ],
);
