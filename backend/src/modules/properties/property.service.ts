import { and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from 'drizzle-orm';
import { getDb } from '../../db/index.js';
import { districts, tehsils, villages } from '../../db/schema/locations.schema.js';
import { ownershipHistory } from '../../db/schema/ownership.schema.js';
import { properties, propertyOwnership, subdivisions } from '../../db/schema/properties.schema.js';
import { auditLogs } from '../../db/schema/system.schema.js';
import { AppError } from '../../middleware/error.middleware.js';
import type { AuthenticatedUser } from '../../types/auth.types.js';
import type {
  OwnershipHistoryRecord,
  PaginatedResult,
  PropertyOwnershipRecord,
  PropertyRecord,
  PropertySummary,
  SubdivisionResult,
  VerificationResult,
} from './property.types.js';
import type {
  CreateSubdivisionInput,
  ListPropertiesQuery,
  PaginationQuery,
  RegisterPropertyInput,
  VerifyPropertyInput,
} from './property.validator.js';

const AREA_SCALE = 10_000n;

/**
 * Converts a decimal string (up to 4 fractional digits) into scaled BigInt
 * to guarantee exact area conservation without floating-point rounding drift.
 */
export function areaToScaledBigInt(value: string): bigint {
  const trimmed = value.trim();
  if (!/^\d+(\.\d{1,4})?$/.test(trimmed)) {
    throw new AppError(`Invalid area value: ${value}`, 400, 'INVALID_AREA');
  }
  const [whole, frac = ''] = trimmed.split('.');
  const paddedFrac = frac.padEnd(4, '0');
  return BigInt(whole) * AREA_SCALE + BigInt(paddedFrac);
}

export function scaledBigIntToArea(value: bigint): string {
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const whole = abs / AREA_SCALE;
  const frac = (abs % AREA_SCALE).toString().padStart(4, '0');
  return `${negative ? '-' : ''}${whole.toString()}.${frac}`;
}

export function toPropertySummary(record: PropertyRecord): PropertySummary {
  return {
    id: record.id,
    propertyCode: record.propertyCode,
    surveyNumber: record.surveyNumber,
    districtId: record.districtId,
    tehsilId: record.tehsilId,
    villageId: record.villageId,
    address: record.address,
    totalArea: record.totalArea,
    areaUnit: record.areaUnit,
    landType: record.landType,
    latitude: record.latitude ?? null,
    longitude: record.longitude ?? null,
    parentPropertyId: record.parentPropertyId ?? null,
    status: record.status,
    verificationStatus: record.verificationStatus,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function isPgUniqueViolation(error: unknown): boolean {
  const pgError = error as { code?: string; cause?: { code?: string } };
  return (pgError.code ?? pgError.cause?.code) === '23505';
}

function isPrivilegedRole(user: AuthenticatedUser): boolean {
  return user.role === 'SRO' || user.role === 'ADMIN';
}

async function isUserRelatedToProperty(
  propertyId: string,
  userId: string,
): Promise<{ anyOwnership: boolean; currentOwner: boolean }> {
  const db = getDb();
  const rows = await db
    .select({
      isCurrentOwner: propertyOwnership.isCurrentOwner,
    })
    .from(propertyOwnership)
    .where(and(eq(propertyOwnership.propertyId, propertyId), eq(propertyOwnership.ownerUserId, userId)));

  return {
    anyOwnership: rows.length > 0,
    currentOwner: rows.some((r) => r.isCurrentOwner),
  };
}

async function isUserRegistrantOfProperty(propertyId: string, userId: string): Promise<boolean> {
  const db = getDb();
  const [registrationLog] = await db
    .select({ id: auditLogs.id })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.action, 'PROPERTY_REGISTERED'),
        eq(auditLogs.entityType, 'property'),
        eq(auditLogs.entityId, propertyId),
        eq(auditLogs.actorUserId, userId),
      ),
    )
    .limit(1);

  return Boolean(registrationLog);
}

export async function listMyRegisteredProperties(
  query: PaginationQuery,
  actor: AuthenticatedUser,
): Promise<PaginatedResult<PropertySummary>> {
  const db = getDb();

  const logs = await db
    .select({ entityId: auditLogs.entityId })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.action, 'PROPERTY_REGISTERED'),
        eq(auditLogs.entityType, 'property'),
        eq(auditLogs.actorUserId, actor.id),
      ),
    );

  const propertyIds = Array.from(
    new Set(logs.map((l) => l.entityId).filter((id): id is string => typeof id === 'string')),
  );

  if (propertyIds.length === 0) {
    return {
      items: [],
      pagination: {
        page: query.page,
        limit: query.limit,
        total: 0,
        totalPages: 0,
      },
    };
  }

  const whereClause = inArray(properties.id, propertyIds);
  const offset = (query.page - 1) * query.limit;

  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(properties)
    .where(whereClause);

  const rows = await db
    .select()
    .from(properties)
    .where(whereClause)
    .orderBy(desc(properties.createdAt))
    .limit(query.limit)
    .offset(offset);

  return {
    items: rows.map(toPropertySummary),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };
}

export async function registerProperty(
  input: RegisterPropertyInput,
  actor: AuthenticatedUser,
  ipAddress?: string,
): Promise<PropertySummary> {
  const db = getDb();

  try {
    const created = await db.transaction(async (tx) => {
      // Validate location hierarchy: district -> tehsil -> village
      const [district] = await tx
        .select({ id: districts.id })
        .from(districts)
        .where(eq(districts.id, input.districtId))
        .limit(1);

      if (!district) {
        throw new AppError('Referenced district does not exist', 400, 'INVALID_DISTRICT');
      }

      const [tehsil] = await tx
        .select({ id: tehsils.id, districtId: tehsils.districtId })
        .from(tehsils)
        .where(eq(tehsils.id, input.tehsilId))
        .limit(1);

      if (!tehsil || tehsil.districtId !== input.districtId) {
        throw new AppError(
          'Referenced tehsil does not exist in the specified district',
          400,
          'INVALID_TEHSIL',
        );
      }

      const [village] = await tx
        .select({ id: villages.id, tehsilId: villages.tehsilId })
        .from(villages)
        .where(eq(villages.id, input.villageId))
        .limit(1);

      if (!village || village.tehsilId !== input.tehsilId) {
        throw new AppError(
          'Referenced village does not exist in the specified tehsil',
          400,
          'INVALID_VILLAGE',
        );
      }

      const [existing] = await tx
        .select({ id: properties.id })
        .from(properties)
        .where(eq(properties.propertyCode, input.propertyCode))
        .limit(1);

      if (existing) {
        throw new AppError(
          `A property with code ${input.propertyCode} already exists`,
          409,
          'PROPERTY_CODE_EXISTS',
        );
      }

      // Always force PENDING verification status and ACTIVE property status on registration.
      // Citizens cannot declare themselves verified owners during registration.
      const [property] = await tx
        .insert(properties)
        .values({
          propertyCode: input.propertyCode,
          surveyNumber: input.surveyNumber,
          districtId: input.districtId,
          tehsilId: input.tehsilId,
          villageId: input.villageId,
          address: input.address,
          totalArea: input.totalArea,
          areaUnit: input.areaUnit,
          landType: input.landType,
          latitude: input.latitude,
          longitude: input.longitude,
          parentPropertyId: null,
          status: 'ACTIVE',
          verificationStatus: 'PENDING',
        })
        .returning();

      await tx.insert(auditLogs).values({
        actorUserId: actor.id,
        action: 'PROPERTY_REGISTERED',
        entityType: 'property',
        entityId: property.id,
        newValues: {
          propertyCode: property.propertyCode,
          surveyNumber: property.surveyNumber,
          totalArea: property.totalArea,
          areaUnit: property.areaUnit,
          landType: property.landType,
          verificationStatus: property.verificationStatus,
        },
        ipAddress: ipAddress ?? null,
      });

      return property;
    });

    return toPropertySummary(created);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    if (isPgUniqueViolation(error)) {
      throw new AppError(
        `A property with code ${input.propertyCode} already exists`,
        409,
        'PROPERTY_CODE_EXISTS',
      );
    }

    throw error;
  }
}

export async function listProperties(
  query: ListPropertiesQuery,
  actor: AuthenticatedUser,
): Promise<PaginatedResult<PropertySummary>> {
  const db = getDb();
  const conditions: SQL[] = [];

  if (isPrivilegedRole(actor)) {
    if (query.verificationStatus) {
      conditions.push(eq(properties.verificationStatus, query.verificationStatus));
    }
  } else {
    // Citizens can only list verified properties publicly.
    conditions.push(eq(properties.verificationStatus, 'VERIFIED'));
  }

  if (query.districtId) {
    conditions.push(eq(properties.districtId, query.districtId));
  }
  if (query.tehsilId) {
    conditions.push(eq(properties.tehsilId, query.tehsilId));
  }
  if (query.villageId) {
    conditions.push(eq(properties.villageId, query.villageId));
  }
  if (query.landType) {
    conditions.push(eq(properties.landType, query.landType));
  }
  if (query.status) {
    conditions.push(eq(properties.status, query.status));
  }
  if (query.search) {
    const pattern = `%${query.search}%`;
    const searchCond = or(
      ilike(properties.propertyCode, pattern),
      ilike(properties.surveyNumber, pattern),
      ilike(properties.address, pattern),
    );
    if (searchCond) {
      conditions.push(searchCond);
    }
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const sortColumn =
    query.sortBy === 'totalArea'
      ? properties.totalArea
      : query.sortBy === 'propertyCode'
        ? properties.propertyCode
        : properties.createdAt;
  const orderExpr = query.sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn);

  const offset = (query.page - 1) * query.limit;

  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(properties)
    .where(whereClause);

  const rows = await db
    .select()
    .from(properties)
    .where(whereClause)
    .orderBy(orderExpr)
    .limit(query.limit)
    .offset(offset);

  return {
    items: rows.map(toPropertySummary),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };
}

export async function getPropertyById(
  propertyId: string,
  actor: AuthenticatedUser,
): Promise<PropertySummary> {
  const db = getDb();

  const [property] = await db
    .select()
    .from(properties)
    .where(eq(properties.id, propertyId))
    .limit(1);

  if (!property) {
    throw new AppError('Property not found', 404, 'PROPERTY_NOT_FOUND');
  }

  if (!isPrivilegedRole(actor) && property.verificationStatus !== 'VERIFIED') {
    const [rel, isRegistrant] = await Promise.all([
      isUserRelatedToProperty(property.id, actor.id),
      isUserRegistrantOfProperty(property.id, actor.id),
    ]);
    if (!rel.anyOwnership && !isRegistrant) {
      throw new AppError('You do not have permission to view this property', 403, 'FORBIDDEN');
    }
  }

  return toPropertySummary(property);
}

export async function getPropertyOwnership(
  propertyId: string,
  actor: AuthenticatedUser,
): Promise<{
  propertyId: string;
  verificationStatus: PropertySummary['verificationStatus'];
  owners: PropertyOwnershipRecord[];
  message: string;
}> {
  const db = getDb();

  const [property] = await db
    .select({
      id: properties.id,
      verificationStatus: properties.verificationStatus,
    })
    .from(properties)
    .where(eq(properties.id, propertyId))
    .limit(1);

  if (!property) {
    throw new AppError('Property not found', 404, 'PROPERTY_NOT_FOUND');
  }

  if (!isPrivilegedRole(actor)) {
    const rel = await isUserRelatedToProperty(property.id, actor.id);
    if (!rel.anyOwnership) {
      throw new AppError(
        'You do not have permission to view ownership details for this property',
        403,
        'FORBIDDEN',
      );
    }
  }

  const owners = await db
    .select()
    .from(propertyOwnership)
    .where(and(eq(propertyOwnership.propertyId, propertyId), eq(propertyOwnership.isCurrentOwner, true)))
    .orderBy(asc(propertyOwnership.validFrom));

  return {
    propertyId: property.id,
    verificationStatus: property.verificationStatus,
    owners,
    message:
      owners.length > 0
        ? 'Ownership records retrieved successfully'
        : 'No ownership records are currently available for this property',
  };
}

export async function getPropertyHistory(
  propertyId: string,
  actor: AuthenticatedUser,
): Promise<{
  propertyId: string;
  history: OwnershipHistoryRecord[];
  message: string;
}> {
  const db = getDb();

  const [property] = await db
    .select({ id: properties.id })
    .from(properties)
    .where(eq(properties.id, propertyId))
    .limit(1);

  if (!property) {
    throw new AppError('Property not found', 404, 'PROPERTY_NOT_FOUND');
  }

  if (!isPrivilegedRole(actor)) {
    const rel = await isUserRelatedToProperty(property.id, actor.id);
    if (!rel.anyOwnership) {
      throw new AppError(
        'You do not have permission to view ownership history for this property',
        403,
        'FORBIDDEN',
      );
    }
  }

  const history = await db
    .select()
    .from(ownershipHistory)
    .where(eq(ownershipHistory.propertyId, propertyId))
    .orderBy(asc(ownershipHistory.createdAt));

  return {
    propertyId: property.id,
    history,
    message:
      history.length > 0
        ? 'Ownership history retrieved successfully'
        : 'No ownership history records are available for this property',
  };
}

export async function createSubdivision(
  parentPropertyId: string,
  input: CreateSubdivisionInput,
  actor: AuthenticatedUser,
  ipAddress?: string,
): Promise<SubdivisionResult> {
  const db = getDb();
  const requestedScaled = areaToScaledBigInt(input.subdivisionArea);

  if (requestedScaled <= 0n) {
    throw new AppError('Subdivision area must be greater than zero', 400, 'INVALID_AREA');
  }

  return db.transaction(async (tx) => {
    // Lock parent property row to prevent concurrent over-subdivision.
    const [parent] = await tx
      .select()
      .from(properties)
      .where(eq(properties.id, parentPropertyId))
      .for('update')
      .limit(1);

    if (!parent) {
      throw new AppError('Parent property not found', 404, 'PROPERTY_NOT_FOUND');
    }

    if (parent.status === 'INACTIVE') {
      throw new AppError('Cannot subdivide an inactive property', 409, 'PROPERTY_INACTIVE');
    }

    if (!isPrivilegedRole(actor)) {
      const [ownership] = await tx
        .select({ id: propertyOwnership.id })
        .from(propertyOwnership)
        .where(
          and(
            eq(propertyOwnership.propertyId, parent.id),
            eq(propertyOwnership.ownerUserId, actor.id),
            eq(propertyOwnership.isCurrentOwner, true),
          ),
        )
        .limit(1);

      if (!ownership) {
        throw new AppError(
          'Only a current owner, SRO, or Admin can subdivide this property',
          403,
          'FORBIDDEN',
        );
      }
    }

    // Fetch ALL subdivisions for this parent (including CANCELLED) so cancelled codes are never reused.
    const allSubdivisions = await tx
      .select({
        id: subdivisions.id,
        subdivisionCode: subdivisions.subdivisionCode,
        subdivisionArea: subdivisions.subdivisionArea,
        status: subdivisions.status,
      })
      .from(subdivisions)
      .where(eq(subdivisions.parentPropertyId, parent.id));

    const parentTotalScaled = areaToScaledBigInt(parent.totalArea);
    const allocatedScaled = allSubdivisions
      .filter((row) => row.status !== 'CANCELLED')
      .reduce((sum, row) => sum + areaToScaledBigInt(row.subdivisionArea), 0n);
    const availableScaled = parentTotalScaled - allocatedScaled;

    if (requestedScaled > availableScaled) {
      throw new AppError(
        `Subdivision area (${scaledBigIntToArea(requestedScaled)}) exceeds available parent area (${scaledBigIntToArea(availableScaled)})`,
        400,
        'INSUFFICIENT_AVAILABLE_AREA',
      );
    }

    // Collision-safe sequence: take max existing trailing sequence across ALL rows (including CANCELLED).
    const existingCodes = new Set(allSubdivisions.map((row) => row.subdivisionCode));
    let maxSequence = 0;
    for (const row of allSubdivisions) {
      const match = row.subdivisionCode.match(/-(\d+)$/);
      if (match) {
        const parsed = Number.parseInt(match[1], 10);
        if (Number.isFinite(parsed) && parsed > maxSequence) {
          maxSequence = parsed;
        }
      }
    }

    let nextNum = maxSequence + 1;
    let nextSequence = String(nextNum).padStart(2, '0');
    let childPropertyCode = `${parent.propertyCode}-SUB-${nextSequence}`;
    let subdivisionCode = `SUB-${parent.propertyCode}-${nextSequence}`;
    while (existingCodes.has(subdivisionCode)) {
      nextNum += 1;
      nextSequence = String(nextNum).padStart(2, '0');
      childPropertyCode = `${parent.propertyCode}-SUB-${nextSequence}`;
      subdivisionCode = `SUB-${parent.propertyCode}-${nextSequence}`;
    }

    const [childProperty] = await tx
      .insert(properties)
      .values({
        propertyCode: childPropertyCode,
        surveyNumber: input.surveyNumber ?? parent.surveyNumber,
        districtId: parent.districtId,
        tehsilId: parent.tehsilId,
        villageId: parent.villageId,
        address: input.address ?? parent.address,
        totalArea: scaledBigIntToArea(requestedScaled),
        areaUnit: parent.areaUnit,
        landType: input.landType ?? parent.landType,
        latitude: parent.latitude,
        longitude: parent.longitude,
        parentPropertyId: parent.id,
        status: 'ACTIVE',
        verificationStatus: 'PENDING',
      })
      .returning();

    const [subdivision] = await tx
      .insert(subdivisions)
      .values({
        parentPropertyId: parent.id,
        childPropertyId: childProperty.id,
        subdivisionCode,
        subdivisionArea: scaledBigIntToArea(requestedScaled),
        status: 'PENDING',
      })
      .returning();

    const allocatedAfterScaled = allocatedScaled + requestedScaled;
    const remainingScaled = parentTotalScaled - allocatedAfterScaled;

    await tx.insert(auditLogs).values({
      actorUserId: actor.id,
      action: 'PROPERTY_SUBDIVIDED',
      entityType: 'subdivision',
      entityId: subdivision.id,
      newValues: {
        parentPropertyId: parent.id,
        childPropertyId: childProperty.id,
        subdivisionCode,
        subdivisionArea: subdivision.subdivisionArea,
        remainingArea: scaledBigIntToArea(remainingScaled),
      },
      ipAddress: ipAddress ?? null,
    });

    return {
      parentPropertyId: parent.id,
      parentTotalArea: parent.totalArea,
      allocatedArea: scaledBigIntToArea(allocatedAfterScaled),
      remainingArea: scaledBigIntToArea(remainingScaled),
      areaUnit: parent.areaUnit,
      childProperty: toPropertySummary(childProperty),
      subdivision,
    };
  });
}

export async function listPendingVerificationProperties(
  query: PaginationQuery,
): Promise<PaginatedResult<PropertySummary>> {
  const db = getDb();
  const whereClause = eq(properties.verificationStatus, 'PENDING');
  const offset = (query.page - 1) * query.limit;

  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(properties)
    .where(whereClause);

  const rows = await db
    .select()
    .from(properties)
    .where(whereClause)
    .orderBy(asc(properties.createdAt))
    .limit(query.limit)
    .offset(offset);

  return {
    items: rows.map(toPropertySummary),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };
}

export async function verifyProperty(
  propertyId: string,
  input: VerifyPropertyInput,
  officer: AuthenticatedUser,
  ipAddress?: string,
): Promise<VerificationResult> {
  const db = getDb();
  const now = new Date();

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(properties)
      .where(eq(properties.id, propertyId))
      .for('update')
      .limit(1);

    if (!existing) {
      throw new AppError('Property not found', 404, 'PROPERTY_NOT_FOUND');
    }

    if (existing.verificationStatus !== 'PENDING') {
      throw new AppError(
        `Cannot transition property verification status from ${existing.verificationStatus} to ${input.verificationStatus}`,
        409,
        'INVALID_STATUS_TRANSITION',
      );
    }

    const [updated] = await tx
      .update(properties)
      .set({
        verificationStatus: input.verificationStatus,
        updatedAt: now,
      })
      .where(eq(properties.id, propertyId))
      .returning();

    await tx.insert(auditLogs).values({
      actorUserId: officer.id,
      action:
        input.verificationStatus === 'VERIFIED' ? 'PROPERTY_VERIFIED' : 'PROPERTY_REJECTED',
      entityType: 'property',
      entityId: updated.id,
      oldValues: { verificationStatus: existing.verificationStatus },
      newValues: {
        verificationStatus: input.verificationStatus,
        remarks: input.remarks ?? null,
      },
      ipAddress: ipAddress ?? null,
    });

    return {
      property: toPropertySummary(updated),
      verification: {
        previousStatus: existing.verificationStatus,
        newStatus: input.verificationStatus,
        verifiedBy: officer.id,
        verifiedAt: now,
        remarks: input.remarks ?? null,
      },
    };
  });
}
