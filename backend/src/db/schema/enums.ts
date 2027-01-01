import { pgEnum } from 'drizzle-orm/pg-core';

// Users & Authentication
export const userRoleEnum = pgEnum('user_role', ['CITIZEN', 'SRO', 'ADMIN']);

export const userStatusEnum = pgEnum('user_status', ['ACTIVE', 'INACTIVE', 'BLOCKED']);

// Locations & Offices
export const sroOfficeStatusEnum = pgEnum('sro_office_status', ['ACTIVE', 'INACTIVE']);

// Properties & Subdivisions
export const areaUnitEnum = pgEnum('area_unit', [
  'SQ_METRE',
  'SQ_FEET',
  'ACRE',
  'HECTARE',
  'BIGHA',
  'KATHA',
  'DHUR',
]);

export const landTypeEnum = pgEnum('land_type', [
  'RESIDENTIAL',
  'COMMERCIAL',
  'AGRICULTURAL',
  'INDUSTRIAL',
  'MIXED_USE',
  'GOVERNMENT',
]);

export const propertyStatusEnum = pgEnum('property_status', [
  'ACTIVE',
  'SUBDIVIDED',
  'INACTIVE',
  'DISPUTED',
]);

export const propertyVerificationStatusEnum = pgEnum('property_verification_status', [
  'PENDING',
  'VERIFIED',
  'REJECTED',
]);

export const subdivisionStatusEnum = pgEnum('subdivision_status', [
  'PENDING',
  'COMPLETED',
  'CANCELLED',
]);

// Transfers & Parties
export const saleTypeEnum = pgEnum('sale_type', ['FULL', 'PARTIAL']);

export const transferStatusEnum = pgEnum('transfer_status', [
  'DRAFT',
  'SUBMITTED',
  'APPOINTMENT_BOOKED',
  'UNDER_VERIFICATION',
  'CORRECTION_REQUIRED',
  'APPROVED',
  'REJECTED',
  'DEED_GENERATED',
  'SIGNED',
  'BLOCKCHAIN_PENDING',
  'BLOCKCHAIN_CONFIRMED',
  'MUTATION_PENDING',
  'COMPLETED',
  'CANCELLED',
  'WITHDRAWAL_REQUESTED',
  'WITHDRAWN',
]);

export const partyTypeEnum = pgEnum('party_type', ['SELLER', 'BUYER']);

export const withdrawalReasonEnum = pgEnum('withdrawal_reason', [
  'BUYER_BACKED_OUT',
  'SELLER_CHANGED_MIND',
  'DOCUMENT_ISSUES',
  'PRICE_OR_TERMS_DISPUTE',
  'DUPLICATE_APPLICATION',
  'PERSONAL_REASONS',
  'OTHER',
]);

export const withdrawalStatusEnum = pgEnum('withdrawal_status', [
  'REQUESTED',
  'APPROVED',
  'REJECTED',
  'COMPLETED',
]);

// Documents & Deeds
export const documentTypeEnum = pgEnum('document_type', [
  'IDENTITY_PROOF',
  'OWNERSHIP_DEED',
  'LAND_RECORD',
  'TAX_RECEIPT',
  'ENCUMBRANCE_CERTIFICATE',
  'SURVEY_MAP',
  'WITNESS_ID_PROOF',
  'DRAFT_DEED',
  'FINAL_DEED',
  'OTHER',
]);

export const storageProviderEnum = pgEnum('storage_provider', ['IPFS', 'PRIVATE_STORAGE', 'LOCAL']);

export const documentVerificationStatusEnum = pgEnum('document_verification_status', [
  'PENDING',
  'VERIFIED',
  'REJECTED',
]);

export const deedStatusEnum = pgEnum('deed_status', [
  'DRAFT',
  'GENERATED',
  'SIGNED',
  'REGISTERED',
  'SUPERSEDED',
  'REVOKED',
]);

// Appointments & Verification
export const appointmentSlotStatusEnum = pgEnum('appointment_slot_status', [
  'AVAILABLE',
  'FULL',
  'BLOCKED',
  'CANCELLED',
]);

export const appointmentStatusEnum = pgEnum('appointment_status', [
  'BOOKED',
  'CANCELLED',
  'RESCHEDULED',
  'COMPLETED',
  'NO_SHOW',
]);

export const verificationTypeEnum = pgEnum('verification_type', [
  'IDENTITY',
  'OWNERSHIP',
  'DOCUMENT',
  'PROPERTY',
  'WITNESS',
  'FINAL_APPROVAL',
]);

export const verificationStatusEnum = pgEnum('verification_status', [
  'PENDING',
  'VERIFIED',
  'CORRECTION_REQUIRED',
  'REJECTED',
]);

// Digital Signatures & Blockchain
export const signatureStatusEnum = pgEnum('signature_status', [
  'PENDING',
  'SIGNED',
  'FAILED',
  'REVOKED',
]);

export const blockchainTransactionTypeEnum = pgEnum('blockchain_transaction_type', [
  'PROPERTY_REGISTRATION',
  'TRANSFER_COMPLETION',
  'SUBDIVISION',
  'MUTATION',
]);

export const blockchainTransactionStatusEnum = pgEnum('blockchain_transaction_status', [
  'PENDING',
  'SUBMITTED',
  'CONFIRMED',
  'FAILED',
]);

// Mutation & Ownership History
export const mutationStatusEnum = pgEnum('mutation_status', [
  'PENDING',
  'IN_PROGRESS',
  'COMPLETED',
  'FAILED',
]);

export const ownershipEventTypeEnum = pgEnum('ownership_event_type', [
  'INITIAL_REGISTRATION',
  'FULL_TRANSFER',
  'PARTIAL_TRANSFER',
  'SUBDIVISION_SPLIT',
  'CORRECTION',
]);

// Notifications
export const notificationTypeEnum = pgEnum('notification_type', [
  'INFO',
  'ACTION_REQUIRED',
  'TRANSFER_UPDATE',
  'APPOINTMENT_UPDATE',
  'WITHDRAWAL_UPDATE',
  'SYSTEM',
]);
