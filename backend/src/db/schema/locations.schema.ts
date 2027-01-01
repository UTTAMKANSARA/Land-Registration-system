import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { sroOfficeStatusEnum } from './enums.js';

export const districts = pgTable(
  'districts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 120 }).notNull(),
    state: varchar('state', { length: 100 }).notNull(),
    districtCode: varchar('district_code', { length: 30 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('districts_district_code_uidx').on(table.districtCode),
    index('districts_state_idx').on(table.state),
  ],
);

export const tehsils = pgTable(
  'tehsils',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    districtId: uuid('district_id')
      .notNull()
      .references(() => districts.id, { onDelete: 'restrict' }),
    name: varchar('name', { length: 120 }).notNull(),
    tehsilCode: varchar('tehsil_code', { length: 30 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('tehsils_tehsil_code_uidx').on(table.tehsilCode),
    index('tehsils_district_id_idx').on(table.districtId),
  ],
);

export const villages = pgTable(
  'villages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tehsilId: uuid('tehsil_id')
      .notNull()
      .references(() => tehsils.id, { onDelete: 'restrict' }),
    name: varchar('name', { length: 120 }).notNull(),
    villageCode: varchar('village_code', { length: 30 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('villages_village_code_uidx').on(table.villageCode),
    index('villages_tehsil_id_idx').on(table.tehsilId),
  ],
);

export const sroOffices = pgTable(
  'sro_offices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    officeCode: varchar('office_code', { length: 40 }).notNull(),
    officeName: varchar('office_name', { length: 180 }).notNull(),
    districtId: uuid('district_id')
      .notNull()
      .references(() => districts.id, { onDelete: 'restrict' }),
    address: text('address').notNull(),
    contactNumber: varchar('contact_number', { length: 20 }).notNull(),
    status: sroOfficeStatusEnum('status').default('ACTIVE').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('sro_offices_office_code_uidx').on(table.officeCode),
    index('sro_offices_district_id_idx').on(table.districtId),
    index('sro_offices_status_idx').on(table.status),
  ],
);
