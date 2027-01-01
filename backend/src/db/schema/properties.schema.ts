import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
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
  areaUnitEnum,
  landTypeEnum,
  propertyStatusEnum,
  propertyVerificationStatusEnum,
  subdivisionStatusEnum,
} from './enums.js';
import { districts, tehsils, villages } from './locations.schema.js';
import { transferApplications } from './transfers.schema.js';
import { users } from './users.schema.js';

export const properties = pgTable(
  'properties',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyCode: varchar('property_code', { length: 60 }).notNull(),
    surveyNumber: varchar('survey_number', { length: 80 }).notNull(),
    districtId: uuid('district_id')
      .notNull()
      .references(() => districts.id, { onDelete: 'restrict' }),
    tehsilId: uuid('tehsil_id')
      .notNull()
      .references(() => tehsils.id, { onDelete: 'restrict' }),
    villageId: uuid('village_id')
      .notNull()
      .references(() => villages.id, { onDelete: 'restrict' }),
    address: text('address').notNull(),
    totalArea: numeric('total_area', { precision: 18, scale: 4 }).notNull(),
    areaUnit: areaUnitEnum('area_unit').default('SQ_METRE').notNull(),
    landType: landTypeEnum('land_type').notNull(),
    latitude: numeric('latitude', { precision: 10, scale: 7 }),
    longitude: numeric('longitude', { precision: 10, scale: 7 }),
    parentPropertyId: uuid('parent_property_id').references(
      (): AnyPgColumn => properties.id,
      { onDelete: 'restrict' },
    ),
    status: propertyStatusEnum('status').default('ACTIVE').notNull(),
    verificationStatus: propertyVerificationStatusEnum('verification_status')
      .default('PENDING')
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('properties_property_code_uidx').on(table.propertyCode),
    index('properties_survey_number_idx').on(table.surveyNumber),
    index('properties_location_idx').on(table.districtId, table.tehsilId, table.villageId),
    index('properties_parent_property_id_idx').on(table.parentPropertyId),
    index('properties_status_idx').on(table.status),
    index('properties_verification_status_idx').on(table.verificationStatus),
    check('properties_total_area_positive_chk', sql`${table.totalArea} > 0`),
  ],
);

export const propertyOwnership = pgTable(
  'property_ownership',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'restrict' }),
    ownerUserId: uuid('owner_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    ownedArea: numeric('owned_area', { precision: 18, scale: 4 }).notNull(),
    ownershipPercentage: numeric('ownership_percentage', { precision: 7, scale: 4 }).notNull(),
    validFrom: timestamp('valid_from', { withTimezone: true }).defaultNow().notNull(),
    validTo: timestamp('valid_to', { withTimezone: true }),
    isCurrentOwner: boolean('is_current_owner').default(true).notNull(),
    sourceTransferId: uuid('source_transfer_id').references(
      (): AnyPgColumn => transferApplications.id,
      { onDelete: 'restrict' },
    ),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('property_ownership_property_id_idx').on(table.propertyId),
    index('property_ownership_owner_user_id_idx').on(table.ownerUserId),
    index('property_ownership_current_idx').on(table.propertyId, table.isCurrentOwner),
    index('property_ownership_source_transfer_id_idx').on(table.sourceTransferId),
    check('property_ownership_owned_area_positive_chk', sql`${table.ownedArea} > 0`),
    check(
      'property_ownership_percentage_range_chk',
      sql`${table.ownershipPercentage} > 0 AND ${table.ownershipPercentage} <= 100`,
    ),
  ],
);

export const subdivisions = pgTable(
  'subdivisions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    parentPropertyId: uuid('parent_property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'restrict' }),
    childPropertyId: uuid('child_property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'restrict' }),
    subdivisionCode: varchar('subdivision_code', { length: 60 }).notNull(),
    subdivisionArea: numeric('subdivision_area', { precision: 18, scale: 4 }).notNull(),
    status: subdivisionStatusEnum('status').default('PENDING').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('subdivisions_code_uidx').on(table.subdivisionCode),
    uniqueIndex('subdivisions_parent_child_uidx').on(table.parentPropertyId, table.childPropertyId),
    index('subdivisions_parent_property_id_idx').on(table.parentPropertyId),
    index('subdivisions_child_property_id_idx').on(table.childPropertyId),
    check('subdivisions_area_positive_chk', sql`${table.subdivisionArea} > 0`),
    check(
      'subdivisions_no_self_ref_chk',
      sql`${table.parentPropertyId} <> ${table.childPropertyId}`,
    ),
  ],
);
