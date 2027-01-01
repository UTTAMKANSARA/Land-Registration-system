import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  check,
  date,
  index,
  integer,
  pgTable,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import {
  appointmentSlotStatusEnum,
  appointmentStatusEnum,
  transferStatusEnum,
  verificationStatusEnum,
  verificationTypeEnum,
} from './enums.js';
import { sroOffices } from './locations.schema.js';
import { transferApplications } from './transfers.schema.js';
import { users } from './users.schema.js';

export const appointmentSlots = pgTable(
  'appointment_slots',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    officeId: uuid('office_id')
      .notNull()
      .references(() => sroOffices.id, { onDelete: 'restrict' }),
    sroUserId: uuid('sro_user_id').references(() => users.id, { onDelete: 'restrict' }),
    slotDate: date('slot_date').notNull(),
    startTime: time('start_time').notNull(),
    endTime: time('end_time').notNull(),
    capacity: integer('capacity').default(1).notNull(),
    bookedCount: integer('booked_count').default(0).notNull(),
    status: appointmentSlotStatusEnum('status').default('AVAILABLE').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('appointment_slots_office_date_time_uidx').on(
      table.officeId,
      table.slotDate,
      table.startTime,
      table.endTime,
    ),
    index('appointment_slots_office_date_idx').on(table.officeId, table.slotDate),
    index('appointment_slots_sro_user_id_idx').on(table.sroUserId),
    index('appointment_slots_status_idx').on(table.status),
    check('appointment_slots_capacity_positive_chk', sql`${table.capacity} > 0`),
    check(
      'appointment_slots_booked_range_chk',
      sql`${table.bookedCount} >= 0 AND ${table.bookedCount} <= ${table.capacity}`,
    ),
    check('appointment_slots_time_order_chk', sql`${table.endTime} > ${table.startTime}`),
  ],
);

export const appointments = pgTable(
  'appointments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    transferId: uuid('transfer_id')
      .notNull()
      .references(() => transferApplications.id, { onDelete: 'restrict' }),
    slotId: uuid('slot_id')
      .notNull()
      .references(() => appointmentSlots.id, { onDelete: 'restrict' }),
    bookedBy: uuid('booked_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    status: appointmentStatusEnum('status').default('BOOKED').notNull(),
    bookingReference: varchar('booking_reference', { length: 60 }).notNull(),
    rescheduledFromId: uuid('rescheduled_from_id').references(
      (): AnyPgColumn => appointments.id,
      { onDelete: 'restrict' },
    ),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    cancelledBy: uuid('cancelled_by').references(() => users.id, { onDelete: 'restrict' }),
    cancellationReason: text('cancellation_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('appointments_booking_reference_uidx').on(table.bookingReference),
    index('appointments_transfer_id_idx').on(table.transferId),
    index('appointments_slot_id_idx').on(table.slotId),
    index('appointments_booked_by_idx').on(table.bookedBy),
    index('appointments_status_idx').on(table.status),
    index('appointments_rescheduled_from_id_idx').on(table.rescheduledFromId),
  ],
);

export const appointmentHistory = pgTable(
  'appointment_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    appointmentId: uuid('appointment_id')
      .notNull()
      .references(() => appointments.id, { onDelete: 'restrict' }),
    previousStatus: appointmentStatusEnum('previous_status'),
    newStatus: appointmentStatusEnum('new_status').notNull(),
    changedBy: uuid('changed_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    remarks: text('remarks'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('appointment_history_appointment_id_idx').on(table.appointmentId),
    index('appointment_history_changed_by_idx').on(table.changedBy),
  ],
);

export const verificationRecords = pgTable(
  'verification_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    transferId: uuid('transfer_id')
      .notNull()
      .references(() => transferApplications.id, { onDelete: 'restrict' }),
    verifiedBy: uuid('verified_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    verificationType: verificationTypeEnum('verification_type').notNull(),
    status: verificationStatusEnum('status').default('PENDING').notNull(),
    remarks: text('remarks'),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('verification_records_transfer_id_idx').on(table.transferId),
    index('verification_records_verified_by_idx').on(table.verifiedBy),
    index('verification_records_status_idx').on(table.status),
  ],
);

export const applicationVerificationHistory = pgTable(
  'application_verification_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    transferId: uuid('transfer_id')
      .notNull()
      .references(() => transferApplications.id, { onDelete: 'restrict' }),
    changedBy: uuid('changed_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    previousStatus: transferStatusEnum('previous_status'),
    newStatus: transferStatusEnum('new_status').notNull(),
    remarks: text('remarks'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('app_verification_history_transfer_id_idx').on(table.transferId),
    index('app_verification_history_changed_by_idx').on(table.changedBy),
  ],
);
