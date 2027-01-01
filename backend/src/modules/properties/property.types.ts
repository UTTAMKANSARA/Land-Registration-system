import type { properties, propertyOwnership, subdivisions } from '../../db/schema/properties.schema.js';
import type { ownershipHistory } from '../../db/schema/ownership.schema.js';

export type PropertyRecord = typeof properties.$inferSelect;
export type PropertyOwnershipRecord = typeof propertyOwnership.$inferSelect;
export type SubdivisionRecord = typeof subdivisions.$inferSelect;
export type OwnershipHistoryRecord = typeof ownershipHistory.$inferSelect;

export type AreaUnit = PropertyRecord['areaUnit'];
export type LandType = PropertyRecord['landType'];
export type PropertyStatus = PropertyRecord['status'];
export type PropertyVerificationStatus = PropertyRecord['verificationStatus'];
export type SubdivisionStatus = SubdivisionRecord['status'];

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: PaginationMeta;
}

export interface PropertySummary {
  id: string;
  propertyCode: string;
  surveyNumber: string;
  districtId: string;
  tehsilId: string;
  villageId: string;
  address: string;
  totalArea: string;
  areaUnit: AreaUnit;
  landType: LandType;
  latitude: string | null;
  longitude: string | null;
  parentPropertyId: string | null;
  status: PropertyStatus;
  verificationStatus: PropertyVerificationStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface SubdivisionResult {
  parentPropertyId: string;
  parentTotalArea: string;
  allocatedArea: string;
  remainingArea: string;
  areaUnit: AreaUnit;
  childProperty: PropertySummary;
  subdivision: SubdivisionRecord;
}

export interface VerificationResult {
  property: PropertySummary;
  verification: {
    previousStatus: PropertyVerificationStatus;
    newStatus: PropertyVerificationStatus;
    verifiedBy: string;
    verifiedAt: Date;
    remarks: string | null;
  };
}
