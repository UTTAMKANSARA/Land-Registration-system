import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import * as dbModule from '../src/db/index.js';
import { districts, tehsils, villages } from '../src/db/schema/locations.schema.js';
import { ownershipHistory } from '../src/db/schema/ownership.schema.js';
import { properties, propertyOwnership, subdivisions } from '../src/db/schema/properties.schema.js';
import { auditLogs } from '../src/db/schema/system.schema.js';
import { resetAuthUserLookup, setAuthUserLookup } from '../src/middleware/auth.middleware.js';
import type {
  AreaUnit,
  LandType,
  PropertyStatus,
  PropertyVerificationStatus,
  SubdivisionStatus,
} from '../src/modules/properties/property.types.js';
import {
  areaToScaledBigInt,
  scaledBigIntToArea,
} from '../src/modules/properties/property.service.js';
import type { AuthenticatedUser } from '../src/types/auth.types.js';
import { signAccessToken } from '../src/utils/tokens.js';

env.JWT_ACCESS_SECRET = 'test_only_jwt_access_secret_at_least_32_characters_long';

interface MockDistrict {
  id: string;
  name: string;
  state: string;
  districtCode: string;
  createdAt: Date;
}

interface MockTehsil {
  id: string;
  districtId: string;
  name: string;
  tehsilCode: string;
  createdAt: Date;
}

interface MockVillage {
  id: string;
  tehsilId: string;
  name: string;
  villageCode: string;
  createdAt: Date;
}

interface MockProperty {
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

interface MockOwnership {
  id: string;
  propertyId: string;
  ownerUserId: string;
  ownedArea: string;
  ownershipPercentage: string;
  validFrom: Date;
  validTo: Date | null;
  isCurrentOwner: boolean;
  sourceTransferId: string | null;
  createdAt: Date;
}

interface MockSubdivision {
  id: string;
  parentPropertyId: string;
  childPropertyId: string;
  subdivisionCode: string;
  subdivisionArea: string;
  status: SubdivisionStatus;
  createdAt: Date;
}

interface MockHistory {
  id: string;
  propertyId: string;
  previousOwnerId: string | null;
  newOwnerId: string | null;
  transferId: string | null;
  previousArea: string | null;
  newArea: string;
  eventType: string;
  blockchainTransactionId: string | null;
  createdAt: Date;
}

interface MockAudit {
  id: string;
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  oldValues: unknown;
  newValues: unknown;
  ipAddress: string | null;
  createdAt: Date;
}

let userStore: Map<string, AuthenticatedUser>;
let districtRows: MockDistrict[];
let tehsilRows: MockTehsil[];
let villageRows: MockVillage[];
let propertyRows: MockProperty[];
let ownershipRows: MockOwnership[];
let subdivisionRows: MockSubdivision[];
let historyRows: MockHistory[];
let auditRows: MockAudit[];
let failNextSubdivisionInsert = false;

interface SqlCondition {
  column: string;
  op: '=' | '!=' | 'ilike' | 'isNull' | 'inArray';
  value: unknown;
}

interface ConditionGroup {
  type: 'and' | 'or';
  items: Array<SqlCondition | ConditionGroup>;
}

function parseSqlExpr(expr: unknown): SqlCondition | ConditionGroup | null {
  if (!expr || typeof expr !== 'object') return null;
  const chunks = (expr as { queryChunks?: unknown[] }).queryChunks;
  if (!Array.isArray(chunks)) return null;

  // Check for top-level string joiner indicating `and` / `or`
  const nestedItems: Array<SqlCondition | ConditionGroup> = [];
  let isOr = false;
  for (const chunk of chunks) {
    if (chunk && typeof chunk === 'object' && 'queryChunks' in chunk) {
      const parsed = parseSqlExpr(chunk);
      if (parsed) nestedItems.push(parsed);
    } else if (chunk && typeof chunk === 'object' && 'value' in chunk) {
      const val = (chunk as { value: unknown }).value;
      if (Array.isArray(val) && val.some((v) => typeof v === 'string' && v.toLowerCase().includes(' or '))) {
        isOr = true;
      }
    }
  }
  if (nestedItems.length > 0) {
    return { type: isOr ? 'or' : 'and', items: nestedItems };
  }

  let column: string | null = null;
  let op: SqlCondition['op'] = '=';
  let value: unknown = undefined;

  for (const chunk of chunks) {
    if (
      chunk &&
      typeof chunk === 'object' &&
      'name' in chunk &&
      typeof (chunk as { name: unknown }).name === 'string'
    ) {
      column = (chunk as { name: string }).name;
    } else if (chunk && typeof chunk === 'object' && 'value' in chunk) {
      const val = (chunk as { value: unknown }).value;
      if (Array.isArray(val)) {
        const joined = val.join(' ').toLowerCase();
        if (joined.includes('is null')) op = 'isNull';
        else if (joined.includes('ilike')) op = 'ilike';
        else if (joined.includes('<>') || joined.includes('!=')) op = '!=';
        else if (joined.includes(' in ')) op = 'inArray';
      } else {
        value = val;
      }
    } else if (chunk && typeof chunk === 'object' && 'encoder' in chunk && 'value' in chunk === false) {
      // noop
    }
  }

  // Extract array values for Drizzle `inArray(col, [...])` (stored as Param array or nested Param chunks)
  if (op === 'inArray' && value === undefined) {
    const arrValues: unknown[] = [];
    for (const chunk of chunks) {
      if (Array.isArray(chunk)) {
        for (const item of chunk) {
          if (item && typeof item === 'object' && 'value' in item) {
            arrValues.push((item as { value: unknown }).value);
          } else {
            arrValues.push(item);
          }
        }
      }
    }
    value = arrValues;
  }

  if (!column) return null;
  return { column, op, value };
}

const columnToKey: Record<string, string> = {
  id: 'id',
  property_code: 'propertyCode',
  survey_number: 'surveyNumber',
  district_id: 'districtId',
  tehsil_id: 'tehsilId',
  village_id: 'villageId',
  address: 'address',
  total_area: 'totalArea',
  area_unit: 'areaUnit',
  land_type: 'landType',
  parent_property_id: 'parentPropertyId',
  child_property_id: 'childPropertyId',
  status: 'status',
  verification_status: 'verificationStatus',
  property_id: 'propertyId',
  owner_user_id: 'ownerUserId',
  is_current_owner: 'isCurrentOwner',
  subdivision_code: 'subdivisionCode',
  subdivision_area: 'subdivisionArea',
  actor_user_id: 'actorUserId',
  action: 'action',
  entity_type: 'entityType',
  entity_id: 'entityId',
};

function matchesCondition(row: Record<string, unknown>, cond: SqlCondition | ConditionGroup): boolean {
  if ('type' in cond) {
    return cond.type === 'or'
      ? cond.items.some((item) => matchesCondition(row, item))
      : cond.items.every((item) => matchesCondition(row, item));
  }

  const key = columnToKey[cond.column] ?? cond.column;
  const rowVal = row[key];

  if (cond.op === 'isNull') return rowVal === null || rowVal === undefined;
  if (cond.op === '!=') return rowVal !== cond.value;
  if (cond.op === 'inArray') {
    return Array.isArray(cond.value) && cond.value.includes(rowVal);
  }
  if (cond.op === 'ilike') {
    const pattern = String(cond.value ?? '')
      .replace(/^%/, '')
      .replace(/%$/, '')
      .toLowerCase();
    return String(rowVal ?? '').toLowerCase().includes(pattern);
  }
  return rowVal === cond.value;
}

function getTableRows(table: unknown): Array<Record<string, unknown>> {
  if (table === districts) return districtRows as unknown as Array<Record<string, unknown>>;
  if (table === tehsils) return tehsilRows as unknown as Array<Record<string, unknown>>;
  if (table === villages) return villageRows as unknown as Array<Record<string, unknown>>;
  if (table === properties) return propertyRows as unknown as Array<Record<string, unknown>>;
  if (table === propertyOwnership) return ownershipRows as unknown as Array<Record<string, unknown>>;
  if (table === subdivisions) return subdivisionRows as unknown as Array<Record<string, unknown>>;
  if (table === ownershipHistory) return historyRows as unknown as Array<Record<string, unknown>>;
  if (table === auditLogs) return auditRows as unknown as Array<Record<string, unknown>>;
  throw new Error('Unexpected mock table');
}

function isCountSelect(fields: unknown): boolean {
  if (!fields || typeof fields !== 'object') return false;
  return 'total' in (fields as Record<string, unknown>);
}

interface MockQueryBuilder {
  where: (expr: unknown) => MockQueryBuilder;
  orderBy: (expr: unknown) => MockQueryBuilder;
  for: (strength: 'update' | 'no key update' | 'share' | 'key share') => MockQueryBuilder;
  limit: (n: number) => MockQueryBuilder;
  offset: (n: number) => MockQueryBuilder;
  then: (resolve: (val: unknown) => unknown, reject: (err: unknown) => unknown) => Promise<unknown>;
}

interface MockInsertResult {
  returning: () => Promise<Array<Record<string, unknown>>>;
  then: (resolve: (val: unknown) => unknown, reject: (err: unknown) => unknown) => Promise<unknown>;
}

interface MockDb {
  select: (fields?: unknown) => {
    from: (table: unknown) => MockQueryBuilder;
  };
  insert: (table: unknown) => {
    values: (values: Record<string, unknown>) => MockInsertResult;
  };
  update: (table: unknown) => {
    set: (values: Record<string, unknown>) => {
      where: (expr: unknown) => {
        returning: () => Promise<Array<Record<string, unknown>>>;
        then: (resolve: (val: unknown) => unknown, reject: (err: unknown) => unknown) => Promise<unknown>;
      };
    };
  };
  transaction: <T>(fn: (tx: MockDb) => Promise<T>) => Promise<T>;
}

function snapshotState() {
  return {
    properties: propertyRows.map((r) => ({ ...r })),
    ownership: ownershipRows.map((r) => ({ ...r })),
    subdivisions: subdivisionRows.map((r) => ({ ...r })),
    history: historyRows.map((r) => ({ ...r })),
    audit: auditRows.map((r) => ({ ...r })),
  };
}

function restoreState(snap: ReturnType<typeof snapshotState>) {
  propertyRows = snap.properties;
  ownershipRows = snap.ownership;
  subdivisionRows = snap.subdivisions;
  historyRows = snap.history;
  auditRows = snap.audit;
}

function createMockDb(): MockDb {
  const db: MockDb = {
    select: (fields?: unknown) => ({
      from: (table: unknown) => {
        const countMode = isCountSelect(fields);
        let filtered = [...getTableRows(table)];
        let offsetVal = 0;
        let limitVal: number | null = null;

        const compute = (): unknown => {
          if (countMode) {
            return [{ total: filtered.length }];
          }
          const sliced =
            limitVal === null
              ? filtered.slice(offsetVal)
              : filtered.slice(offsetVal, offsetVal + limitVal);
          return sliced;
        };

        const builder: MockQueryBuilder = {
          where: (expr: unknown) => {
            const parsed = parseSqlExpr(expr);
            if (parsed) {
              filtered = filtered.filter((row) => matchesCondition(row, parsed));
            }
            return builder;
          },
          orderBy: (expr: unknown) => {
            if (expr && typeof expr === 'object' && 'queryChunks' in expr) {
              const chunks = (expr as { queryChunks?: unknown[] }).queryChunks ?? [];
              const isDesc = chunks.some((chunk) => {
                if (chunk && typeof chunk === 'object' && 'value' in chunk) {
                  const val = (chunk as { value: unknown }).value;
                  return Array.isArray(val) && val.some((v) => typeof v === 'string' && v.toLowerCase().includes('desc'));
                }
                return false;
              });
              filtered.sort((a, b) => {
                const aTime = (a.createdAt as Date | undefined)?.getTime() ?? 0;
                const bTime = (b.createdAt as Date | undefined)?.getTime() ?? 0;
                return isDesc ? bTime - aTime : aTime - bTime;
              });
            }
            return builder;
          },
          for: () => builder,
          limit: (n: number) => {
            limitVal = n;
            return builder;
          },
          offset: (n: number) => {
            offsetVal = n;
            return builder;
          },
          then: (resolve, reject) => Promise.resolve(compute()).then(resolve, reject),
        };
        return builder;
      },
    }),
    insert: (table: unknown) => ({
      values: (values: Record<string, unknown>) => {
        if (table === subdivisions && failNextSubdivisionInsert) {
          failNextSubdivisionInsert = false;
          const err = new Error('Simulated subdivision insert failure');
          return {
            returning: async () => {
              throw err;
            },
            then: (_resolve, reject) => Promise.reject(err).catch(reject),
          };
        }

        const now = new Date();
        const record: Record<string, unknown> = {
          id: randomUUID(),
          createdAt: now,
          updatedAt: now,
          ...values,
        };
        getTableRows(table).push(record);
        return {
          returning: async () => [record],
          then: (resolve, reject) => Promise.resolve([record]).then(resolve, reject),
        };
      },
    }),
    update: (table: unknown) => ({
      set: (values: Record<string, unknown>) => ({
        where: (expr: unknown) => {
          const parsed = parseSqlExpr(expr);
          const updated: Array<Record<string, unknown>> = [];
          for (const row of getTableRows(table)) {
            if (!parsed || matchesCondition(row, parsed)) {
              Object.assign(row, values);
              updated.push(row);
            }
          }
          return {
            returning: async () => updated,
            then: (resolve: (val: unknown) => unknown, reject: (err: unknown) => unknown) =>
              Promise.resolve(updated).then(resolve, reject),
          };
        },
      }),
    }),
    transaction: async <T>(fn: (tx: MockDb) => Promise<T>): Promise<T> => {
      const snap = snapshotState();
      try {
        return await fn(db);
      } catch (err) {
        restoreState(snap);
        throw err;
      }
    },
  };
  return db;
}

const { default: app } = await import('../src/app.js');

const districtId = '11111111-1111-4111-8111-111111111101';
const otherDistrictId = '11111111-1111-4111-8111-111111111102';
const tehsilId = '22222222-2222-4222-8222-222222222201';
const villageId = '33333333-3333-4333-8333-333333333301';

const citizenUser: AuthenticatedUser = {
  id: '44444444-4444-4444-8444-444444444401',
  email: 'citizen@example.com',
  fullName: 'Citizen One',
  role: 'CITIZEN',
  status: 'ACTIVE',
  emailVerifiedAt: new Date(),
};

const otherCitizen: AuthenticatedUser = {
  id: '44444444-4444-4444-8444-444444444402',
  email: 'other@example.com',
  fullName: 'Citizen Two',
  role: 'CITIZEN',
  status: 'ACTIVE',
  emailVerifiedAt: new Date(),
};

const sroUser: AuthenticatedUser = {
  id: '55555555-5555-4555-8555-555555555501',
  email: 'sro@example.com',
  fullName: 'SRO Officer',
  role: 'SRO',
  status: 'ACTIVE',
  emailVerifiedAt: new Date(),
};

const adminUser: AuthenticatedUser = {
  id: '66666666-6666-4666-8666-666666666601',
  email: 'admin@example.com',
  fullName: 'Admin User',
  role: 'ADMIN',
  status: 'ACTIVE',
  emailVerifiedAt: new Date(),
};

function tokenFor(user: AuthenticatedUser): string {
  return signAccessToken({ sub: user.id, role: user.role });
}

function validRegistrationPayload(overrides: Record<string, unknown> = {}) {
  return {
    propertyCode: 'BR-PTN-2027-001',
    surveyNumber: 'SRV-101/A',
    districtId,
    tehsilId,
    villageId,
    address: 'Plot 12, Kankarbagh Main Road, Patna',
    totalArea: 10,
    areaUnit: 'ACRE',
    landType: 'AGRICULTURAL',
    latitude: 25.5941,
    longitude: 85.1376,
    ...overrides,
  };
}

function seedProperty(overrides: Partial<MockProperty> = {}): MockProperty {
  const now = new Date();
  const prop: MockProperty = {
    id: randomUUID(),
    propertyCode: `PROP-${randomUUID().slice(0, 8).toUpperCase()}`,
    surveyNumber: 'SRV-200',
    districtId,
    tehsilId,
    villageId,
    address: 'Sample Land Parcel, Patna',
    totalArea: '10.0000',
    areaUnit: 'ACRE',
    landType: 'AGRICULTURAL',
    latitude: null,
    longitude: null,
    parentPropertyId: null,
    status: 'ACTIVE',
    verificationStatus: 'VERIFIED',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
  propertyRows.push(prop);
  return prop;
}

beforeEach(() => {
  userStore = new Map([
    [citizenUser.id, citizenUser],
    [otherCitizen.id, otherCitizen],
    [sroUser.id, sroUser],
    [adminUser.id, adminUser],
  ]);
  districtRows = [
    { id: districtId, name: 'Patna', state: 'Bihar', districtCode: 'BR-PTN', createdAt: new Date() },
    { id: otherDistrictId, name: 'Gaya', state: 'Bihar', districtCode: 'BR-GYA', createdAt: new Date() },
  ];
  tehsilRows = [
    { id: tehsilId, districtId, name: 'Patna Sadar', tehsilCode: 'BR-PTN-SDR', createdAt: new Date() },
  ];
  villageRows = [
    { id: villageId, tehsilId, name: 'Kankarbagh', villageCode: 'BR-PTN-SDR-001', createdAt: new Date() },
  ];
  propertyRows = [];
  ownershipRows = [];
  subdivisionRows = [];
  historyRows = [];
  auditRows = [];
  failNextSubdivisionInsert = false;

  vi.spyOn(dbModule, 'getDb').mockReturnValue(createMockDb() as never);
  setAuthUserLookup(async (id) => userStore.get(id) ?? null);
});

describe('Area calculation precision helpers', () => {
  it('conserves exact decimal area using scaled BigInt', () => {
    const total = areaToScaledBigInt('10.0000');
    const partA = areaToScaledBigInt('4.0000');
    const partB = areaToScaledBigInt('3.0000');
    expect(scaledBigIntToArea(total - partA - partB)).toBe('3.0000');
  });
});

describe('POST /api/v1/properties (Registration)', () => {
  it('registers a property as PENDING verification and records audit log', async () => {
    const res = await request(app)
      .post('/api/v1/properties')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .send(validRegistrationPayload());

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.property.verificationStatus).toBe('PENDING');
    expect(res.body.data.property.status).toBe('ACTIVE');
    expect(res.body.data.property.totalArea).toBe('10.0000');
    expect(auditRows.some((a) => a.action === 'PROPERTY_REGISTERED')).toBe(true);
  });

  it('rejects missing required fields', async () => {
    const res = await request(app)
      .post('/api/v1/properties')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .send({ propertyCode: 'BR-001' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('rejects invalid property area', async () => {
    const res = await request(app)
      .post('/api/v1/properties')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .send(validRegistrationPayload({ totalArea: -5 }));

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('rejects invalid location reference hierarchy', async () => {
    const res = await request(app)
      .post('/api/v1/properties')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .send(validRegistrationPayload({ districtId: otherDistrictId }));

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_TEHSIL');
  });

  it('rejects duplicate property identifier', async () => {
    seedProperty({ propertyCode: 'BR-PTN-2027-001' });

    const res = await request(app)
      .post('/api/v1/properties')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .send(validRegistrationPayload());

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('PROPERTY_CODE_EXISTS');
  });

  it('rejects unauthenticated registration', async () => {
    const res = await request(app).post('/api/v1/properties').send(validRegistrationPayload());
    expect(res.status).toBe(401);
  });

  it('prevents citizen from registering a property as already verified', async () => {
    const res = await request(app)
      .post('/api/v1/properties')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .send(validRegistrationPayload({ verificationStatus: 'VERIFIED' }));

    expect(res.status).toBe(400);
    expect(propertyRows).toHaveLength(0);
  });
});

describe('GET /api/v1/properties & /:propertyId (Retrieval & Search)', () => {
  it('lists verified properties with pagination for citizens', async () => {
    seedProperty({ propertyCode: 'P-001', verificationStatus: 'VERIFIED' });
    seedProperty({ propertyCode: 'P-002', verificationStatus: 'VERIFIED' });
    seedProperty({ propertyCode: 'P-003', verificationStatus: 'PENDING' });

    const res = await request(app)
      .get('/api/v1/properties?page=1&limit=1')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.pagination).toEqual({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2,
    });
  });

  it('supports search and filters', async () => {
    seedProperty({ propertyCode: 'ALPHA-1', surveyNumber: 'S-777', landType: 'RESIDENTIAL' });
    seedProperty({ propertyCode: 'BETA-2', surveyNumber: 'S-888', landType: 'COMMERCIAL' });

    const res = await request(app)
      .get('/api/v1/properties?search=S-777&landType=RESIDENTIAL')
      .set('Authorization', `Bearer ${tokenFor(sroUser)}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].propertyCode).toBe('ALPHA-1');
  });

  it('returns 404 when property is not found', async () => {
    const res = await request(app)
      .get(`/api/v1/properties/${randomUUID()}`)
      .set('Authorization', `Bearer ${tokenFor(sroUser)}`);

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('PROPERTY_NOT_FOUND');
  });

  it('rejects invalid query parameters', async () => {
    const res = await request(app)
      .get('/api/v1/properties?limit=500')
      .set('Authorization', `Bearer ${tokenFor(sroUser)}`);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('rejects unauthenticated access', async () => {
    const res = await request(app).get('/api/v1/properties');
    expect(res.status).toBe(401);
  });
});

describe('Ownership and History endpoints', () => {
  it('retrieves current ownership and chronological history for owner', async () => {
    const prop = seedProperty();
    ownershipRows.push({
      id: randomUUID(),
      propertyId: prop.id,
      ownerUserId: citizenUser.id,
      ownedArea: '10.0000',
      ownershipPercentage: '100.0000',
      validFrom: new Date('2026-01-01T00:00:00Z'),
      validTo: null,
      isCurrentOwner: true,
      sourceTransferId: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    });
    historyRows.push(
      {
        id: randomUUID(),
        propertyId: prop.id,
        previousOwnerId: null,
        newOwnerId: citizenUser.id,
        transferId: null,
        previousArea: null,
        newArea: '10.0000',
        eventType: 'INITIAL_REGISTRATION',
        blockchainTransactionId: null,
        createdAt: new Date('2026-01-01T00:00:00Z'),
      },
      {
        id: randomUUID(),
        propertyId: prop.id,
        previousOwnerId: citizenUser.id,
        newOwnerId: citizenUser.id,
        transferId: null,
        previousArea: '10.0000',
        newArea: '10.0000',
        eventType: 'CORRECTION',
        blockchainTransactionId: null,
        createdAt: new Date('2026-02-01T00:00:00Z'),
      },
    );

    const ownRes = await request(app)
      .get(`/api/v1/properties/${prop.id}/ownership`)
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`);
    expect(ownRes.status).toBe(200);
    expect(ownRes.body.data.owners).toHaveLength(1);

    const histRes = await request(app)
      .get(`/api/v1/properties/${prop.id}/history`)
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`);
    expect(histRes.status).toBe(200);
    expect(histRes.body.data.history).toHaveLength(2);
    expect(histRes.body.data.history[0].eventType).toBe('INITIAL_REGISTRATION');
    expect(histRes.body.data.history[1].eventType).toBe('CORRECTION');
  });

  it('returns clear empty message for SRO viewing property without ownership records', async () => {
    const prop = seedProperty();

    const res = await request(app)
      .get(`/api/v1/properties/${prop.id}/ownership`)
      .set('Authorization', `Bearer ${tokenFor(sroUser)}`);

    expect(res.status).toBe(200);
    expect(res.body.data.owners).toEqual([]);
    expect(res.body.message).toContain('No ownership records');
  });

  it('denies unrelated citizen from viewing private ownership records', async () => {
    const prop = seedProperty();

    const res = await request(app)
      .get(`/api/v1/properties/${prop.id}/ownership`)
      .set('Authorization', `Bearer ${tokenFor(otherCitizen)}`);

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });
});

describe('POST /api/v1/properties/:propertyId/subdivisions', () => {
  it('conserves area across multiple subdivisions (10 - 4 - 3 = 3 acres remaining)', async () => {
    const parent = seedProperty({ propertyCode: 'PAR-10', totalArea: '10.0000', areaUnit: 'ACRE' });
    ownershipRows.push({
      id: randomUUID(),
      propertyId: parent.id,
      ownerUserId: citizenUser.id,
      ownedArea: '10.0000',
      ownershipPercentage: '100.0000',
      validFrom: new Date(),
      validTo: null,
      isCurrentOwner: true,
      sourceTransferId: null,
      createdAt: new Date(),
    });

    const subA = await request(app)
      .post(`/api/v1/properties/${parent.id}/subdivisions`)
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .send({ subdivisionArea: 4 });

    expect(subA.status).toBe(201);
    expect(subA.body.data.remainingArea).toBe('6.0000');
    expect(subA.body.data.childProperty.parentPropertyId).toBe(parent.id);
    expect(subA.body.data.childProperty.propertyCode).toBe('PAR-10-SUB-01');
    expect(subA.body.data.childProperty.verificationStatus).toBe('PENDING');

    const subB = await request(app)
      .post(`/api/v1/properties/${parent.id}/subdivisions`)
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .send({ subdivisionArea: 3 });

    expect(subB.status).toBe(201);
    expect(subB.body.data.allocatedArea).toBe('7.0000');
    expect(subB.body.data.remainingArea).toBe('3.0000');
    expect(subB.body.data.childProperty.propertyCode).toBe('PAR-10-SUB-02');
    // Ownership is NOT automatically changed
    expect(ownershipRows).toHaveLength(1);
  });

  it('rejects subdivision exceeding available parent area', async () => {
    const parent = seedProperty({ totalArea: '10.0000' });

    const res = await request(app)
      .post(`/api/v1/properties/${parent.id}/subdivisions`)
      .set('Authorization', `Bearer ${tokenFor(sroUser)}`)
      .send({ subdivisionArea: 11 });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INSUFFICIENT_AVAILABLE_AREA');
  });

  it('rejects invalid subdivision area', async () => {
    const parent = seedProperty({ totalArea: '10.0000' });

    const res = await request(app)
      .post(`/api/v1/properties/${parent.id}/subdivisions`)
      .set('Authorization', `Bearer ${tokenFor(sroUser)}`)
      .send({ subdivisionArea: 0 });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('returns 404 when parent property is not found', async () => {
    const res = await request(app)
      .post(`/api/v1/properties/${randomUUID()}/subdivisions`)
      .set('Authorization', `Bearer ${tokenFor(sroUser)}`)
      .send({ subdivisionArea: 2 });

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('PROPERTY_NOT_FOUND');
  });

  it('rolls back child property insert if subdivision record creation fails', async () => {
    const parent = seedProperty({ totalArea: '10.0000' });
    failNextSubdivisionInsert = true;

    const res = await request(app)
      .post(`/api/v1/properties/${parent.id}/subdivisions`)
      .set('Authorization', `Bearer ${tokenFor(adminUser)}`)
      .send({ subdivisionArea: 4 });

    expect(res.status).toBe(500);
    // Only parent property should remain after rollback
    expect(propertyRows).toHaveLength(1);
    expect(subdivisionRows).toHaveLength(0);
  });
});

describe('SRO/Admin Property Verification', () => {
  it('allows SRO to approve a pending property and blocks repeated transitions', async () => {
    const prop = seedProperty({ verificationStatus: 'PENDING' });

    const pendingRes = await request(app)
      .get('/api/v1/properties/verification/pending')
      .set('Authorization', `Bearer ${tokenFor(sroUser)}`);
    expect(pendingRes.status).toBe(200);
    expect(pendingRes.body.data.items).toHaveLength(1);

    const approveRes = await request(app)
      .patch(`/api/v1/properties/${prop.id}/verification`)
      .set('Authorization', `Bearer ${tokenFor(sroUser)}`)
      .send({ verificationStatus: 'VERIFIED', remarks: 'Documents verified' });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.property.verificationStatus).toBe('VERIFIED');
    expect(approveRes.body.data.verification.verifiedBy).toBe(sroUser.id);
    expect(auditRows.some((a) => a.action === 'PROPERTY_VERIFIED')).toBe(true);

    // Repeated transition must fail
    const repeatRes = await request(app)
      .patch(`/api/v1/properties/${prop.id}/verification`)
      .set('Authorization', `Bearer ${tokenFor(adminUser)}`)
      .send({ verificationStatus: 'REJECTED', remarks: 'Late rejection' });

    expect(repeatRes.status).toBe(409);
    expect(repeatRes.body.code).toBe('INVALID_STATUS_TRANSITION');
  });

  it('allows Admin to reject with a required reason and rejects missing reason', async () => {
    const prop = seedProperty({ verificationStatus: 'PENDING' });

    const missingReason = await request(app)
      .patch(`/api/v1/properties/${prop.id}/verification`)
      .set('Authorization', `Bearer ${tokenFor(adminUser)}`)
      .send({ verificationStatus: 'REJECTED' });
    expect(missingReason.status).toBe(400);
    expect(missingReason.body.code).toBe('VALIDATION_ERROR');

    const rejectRes = await request(app)
      .patch(`/api/v1/properties/${prop.id}/verification`)
      .set('Authorization', `Bearer ${tokenFor(adminUser)}`)
      .send({ verificationStatus: 'REJECTED', remarks: 'Survey number mismatch' });

    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.property.verificationStatus).toBe('REJECTED');
    expect(rejectRes.body.data.verification.remarks).toBe('Survey number mismatch');
  });

  it('forbids citizens from viewing pending queue or approving/rejecting', async () => {
    const prop = seedProperty({ verificationStatus: 'PENDING' });

    const queueRes = await request(app)
      .get('/api/v1/properties/verification/pending')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`);
    expect(queueRes.status).toBe(403);

    const verifyRes = await request(app)
      .patch(`/api/v1/properties/${prop.id}/verification`)
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .send({ verificationStatus: 'VERIFIED' });
    expect(verifyRes.status).toBe(403);
  });

  it('returns 404 when verifying a non-existent property', async () => {
    const res = await request(app)
      .patch(`/api/v1/properties/${randomUUID()}/verification`)
      .set('Authorization', `Bearer ${tokenFor(sroUser)}`)
      .send({ verificationStatus: 'VERIFIED' });

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('PROPERTY_NOT_FOUND');

    resetAuthUserLookup();
  });
});

describe('Registrant tracking & collision-safe subdivision identifiers', () => {
  it('allows citizen to retrieve their own PENDING and REJECTED registrations without creating ownership', async () => {
    // Citizen registers a property (PENDING)
    const regRes = await request(app)
      .post('/api/v1/properties')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .send(validRegistrationPayload({ propertyCode: 'MINE-PENDING-01' }));

    expect(regRes.status).toBe(201);
    const pendingId = regRes.body.data.property.id as string;

    // Citizen registers a second property and Admin rejects it (REJECTED)
    const regRes2 = await request(app)
      .post('/api/v1/properties')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .send(validRegistrationPayload({ propertyCode: 'MINE-REJECTED-02' }));

    expect(regRes2.status).toBe(201);
    const rejectedId = regRes2.body.data.property.id as string;

    await request(app)
      .patch(`/api/v1/properties/${rejectedId}/verification`)
      .set('Authorization', `Bearer ${tokenFor(adminUser)}`)
      .send({ verificationStatus: 'REJECTED', remarks: 'Invalid survey details' });

    // No ownership records were created for registration tracking
    expect(ownershipRows).toHaveLength(0);

    // Citizen can view both via /my-registrations
    const myRes = await request(app)
      .get('/api/v1/properties/my-registrations')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`);

    expect(myRes.status).toBe(200);
    expect(myRes.body.data.items).toHaveLength(2);
    const statuses = myRes.body.data.items.map((p: MockProperty) => p.verificationStatus).sort();
    expect(statuses).toEqual(['PENDING', 'REJECTED']);

    // Citizen can view both individually via GET /:propertyId
    const detailPending = await request(app)
      .get(`/api/v1/properties/${pendingId}`)
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`);
    expect(detailPending.status).toBe(200);

    const detailRejected = await request(app)
      .get(`/api/v1/properties/${rejectedId}`)
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`);
    expect(detailRejected.status).toBe(200);
  });

  it('prevents another citizen from retrieving someone else\'s pending registration', async () => {
    const regRes = await request(app)
      .post('/api/v1/properties')
      .set('Authorization', `Bearer ${tokenFor(citizenUser)}`)
      .send(validRegistrationPayload({ propertyCode: 'PRIVATE-PENDING-01' }));

    const pendingId = regRes.body.data.property.id as string;

    const otherDetail = await request(app)
      .get(`/api/v1/properties/${pendingId}`)
      .set('Authorization', `Bearer ${tokenFor(otherCitizen)}`);
    expect(otherDetail.status).toBe(403);

    const otherList = await request(app)
      .get('/api/v1/properties/my-registrations')
      .set('Authorization', `Bearer ${tokenFor(otherCitizen)}`);
    expect(otherList.status).toBe(200);
    expect(otherList.body.data.items).toHaveLength(0);

    // SRO and Admin can still view the pending registration
    const sroDetail = await request(app)
      .get(`/api/v1/properties/${pendingId}`)
      .set('Authorization', `Bearer ${tokenFor(sroUser)}`);
    expect(sroDetail.status).toBe(200);
  });

  it('never reuses cancelled subdivision identifiers', async () => {
    const parent = seedProperty({ propertyCode: 'PAR-SAFE', totalArea: '10.0000' });
    // Simulate a previously cancelled subdivision SUB-PAR-SAFE-01
    const cancelledChild = seedProperty({
      propertyCode: 'PAR-SAFE-SUB-01',
      parentPropertyId: parent.id,
      totalArea: '3.0000',
      status: 'INACTIVE',
    });
    subdivisionRows.push({
      id: randomUUID(),
      parentPropertyId: parent.id,
      childPropertyId: cancelledChild.id,
      subdivisionCode: 'SUB-PAR-SAFE-01',
      subdivisionArea: '3.0000',
      status: 'CANCELLED',
      createdAt: new Date(),
    });

    const res = await request(app)
      .post(`/api/v1/properties/${parent.id}/subdivisions`)
      .set('Authorization', `Bearer ${tokenFor(sroUser)}`)
      .send({ subdivisionArea: 2 });

    expect(res.status).toBe(201);
    // Must advance to 02 instead of reusing cancelled 01, and full 10 acres were available (remaining = 8.0000)
    expect(res.body.data.subdivision.subdivisionCode).toBe('SUB-PAR-SAFE-02');
    expect(res.body.data.childProperty.propertyCode).toBe('PAR-SAFE-SUB-02');
    expect(res.body.data.remainingArea).toBe('8.0000');
  });

  it('generates distinct identifiers for concurrent subdivision requests', async () => {
    const parent = seedProperty({ propertyCode: 'PAR-CONC', totalArea: '10.0000' });

    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/v1/properties/${parent.id}/subdivisions`)
        .set('Authorization', `Bearer ${tokenFor(sroUser)}`)
        .send({ subdivisionArea: 2 }),
      request(app)
        .post(`/api/v1/properties/${parent.id}/subdivisions`)
        .set('Authorization', `Bearer ${tokenFor(sroUser)}`)
        .send({ subdivisionArea: 3 }),
    ]);

    expect(res1.status).toBe(201);
    expect(res2.status).toBe(201);

    const codes = [
      res1.body.data.subdivision.subdivisionCode,
      res2.body.data.subdivision.subdivisionCode,
    ].sort();
    expect(codes).toEqual(['SUB-PAR-CONC-01', 'SUB-PAR-CONC-02']);

    resetAuthUserLookup();
  });
});
