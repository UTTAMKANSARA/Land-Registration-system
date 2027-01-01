import { z } from 'zod';
import {
  areaUnitEnum,
  landTypeEnum,
  propertyStatusEnum,
  propertyVerificationStatusEnum,
} from '../../db/schema/enums.js';

export const areaUnitValues = areaUnitEnum.enumValues;
export const landTypeValues = landTypeEnum.enumValues;
export const propertyStatusValues = propertyStatusEnum.enumValues;
export const propertyVerificationStatusValues = propertyVerificationStatusEnum.enumValues;

const positiveDecimalSchema = z
  .union([z.number(), z.string()])
  .transform((value) => (typeof value === 'string' ? value.trim() : value))
  .refine(
    (value) => {
      if (typeof value === 'number') {
        return Number.isFinite(value) && value > 0;
      }
      return /^\d+(\.\d{1,4})?$/.test(value) && Number(value) > 0;
    },
    'Area must be a positive number with up to 4 decimal places',
  )
  .transform((value) => Number(value).toFixed(4));

const optionalCoordinateSchema = (min: number, max: number, label: string) =>
  z
    .union([z.number(), z.string()])
    .optional()
    .nullable()
    .transform((value) => {
      if (value === undefined || value === null) return null;
      if (typeof value === 'string') {
        const trimmed = value.trim();
        return trimmed.length === 0 ? null : trimmed;
      }
      return value;
    })
    .refine(
      (value) => {
        if (value === null) return true;
        const num = Number(value);
        return Number.isFinite(num) && num >= min && num <= max;
      },
      `${label} must be a number between ${min} and ${max}`,
    )
    .transform((value) => (value === null ? null : Number(value).toFixed(7)));

export const propertyIdParamSchema = z.object({
  propertyId: z.string().uuid('propertyId must be a valid UUID'),
});

export const registerPropertySchema = z
  .object({
    propertyCode: z
      .string()
      .trim()
      .min(3, 'propertyCode must be at least 3 characters')
      .max(60, 'propertyCode must not exceed 60 characters')
      .transform((value) => value.toUpperCase()),
    surveyNumber: z
      .string()
      .trim()
      .min(1, 'surveyNumber is required')
      .max(80, 'surveyNumber must not exceed 80 characters'),
    districtId: z.string().uuid('districtId must be a valid UUID'),
    tehsilId: z.string().uuid('tehsilId must be a valid UUID'),
    villageId: z.string().uuid('villageId must be a valid UUID'),
    address: z
      .string()
      .trim()
      .min(5, 'address must be at least 5 characters')
      .max(1000, 'address must not exceed 1000 characters'),
    totalArea: positiveDecimalSchema,
    areaUnit: z.enum(areaUnitValues).default('SQ_METRE'),
    landType: z.enum(landTypeValues),
    latitude: optionalCoordinateSchema(-90, 90, 'latitude'),
    longitude: optionalCoordinateSchema(-180, 180, 'longitude'),
  })
  .strict();

export const listPropertiesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z
      .string()
      .trim()
      .max(120)
      .optional()
      .transform((value) => (value && value.length > 0 ? value : undefined)),
    districtId: z.string().uuid('districtId must be a valid UUID').optional(),
    tehsilId: z.string().uuid('tehsilId must be a valid UUID').optional(),
    villageId: z.string().uuid('villageId must be a valid UUID').optional(),
    landType: z.enum(landTypeValues).optional(),
    status: z.enum(propertyStatusValues).optional(),
    verificationStatus: z.enum(propertyVerificationStatusValues).optional(),
    sortBy: z.enum(['createdAt', 'totalArea', 'propertyCode']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict();

export const paginationQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
  })
  .strict();

export const createSubdivisionSchema = z
  .object({
    subdivisionArea: positiveDecimalSchema,
    surveyNumber: z
      .string()
      .trim()
      .min(1, 'surveyNumber cannot be empty')
      .max(80, 'surveyNumber must not exceed 80 characters')
      .optional(),
    address: z
      .string()
      .trim()
      .min(5, 'address must be at least 5 characters')
      .max(1000, 'address must not exceed 1000 characters')
      .optional(),
    landType: z.enum(landTypeValues).optional(),
  })
  .strict();

export const verifyPropertySchema = z
  .object({
    verificationStatus: z.enum(['VERIFIED', 'REJECTED'], {
      errorMap: () => ({
        message: 'verificationStatus must be either VERIFIED or REJECTED',
      }),
    }),
    remarks: z
      .string()
      .trim()
      .max(1000, 'remarks must not exceed 1000 characters')
      .optional()
      .nullable()
      .transform((value) => (value && value.length > 0 ? value : null)),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.verificationStatus === 'REJECTED' && !data.remarks) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['remarks'],
        message: 'A rejection reason (remarks) is required when rejecting a property',
      });
    }
  });

export type RegisterPropertyInput = z.infer<typeof registerPropertySchema>;
export type ListPropertiesQuery = z.infer<typeof listPropertiesQuerySchema>;
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
export type CreateSubdivisionInput = z.infer<typeof createSubdivisionSchema>;
export type VerifyPropertyInput = z.infer<typeof verifyPropertySchema>;
