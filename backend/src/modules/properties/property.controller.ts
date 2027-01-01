import type { NextFunction, Request, Response } from 'express';
import { sendError, sendSuccess } from '../../utils/api-response.js';
import {
  createSubdivision,
  getPropertyById,
  getPropertyHistory,
  getPropertyOwnership,
  listMyRegisteredProperties,
  listPendingVerificationProperties,
  listProperties,
  registerProperty,
  verifyProperty,
} from './property.service.js';
import {
  createSubdivisionSchema,
  listPropertiesQuerySchema,
  paginationQuerySchema,
  propertyIdParamSchema,
  registerPropertySchema,
  verifyPropertySchema,
} from './property.validator.js';

function sendValidationError(res: Response, message: string): void {
  sendError(res, message, 'VALIDATION_ERROR', 400);
}

export async function registerPropertyHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      sendError(res, 'Authentication required', 'UNAUTHORIZED', 401);
      return;
    }

    const parsed = registerPropertySchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error.issues[0]?.message ?? 'Invalid property data');
      return;
    }

    const property = await registerProperty(parsed.data, req.user, req.ip);

    sendSuccess(
      res,
      'Property registered successfully and is pending verification',
      { property },
      201,
    );
  } catch (error) {
    next(error);
  }
}

export async function listPropertiesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      sendError(res, 'Authentication required', 'UNAUTHORIZED', 401);
      return;
    }

    const parsed = listPropertiesQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error.issues[0]?.message ?? 'Invalid query parameters');
      return;
    }

    const result = await listProperties(parsed.data, req.user);
    sendSuccess(res, 'Properties retrieved successfully', result);
  } catch (error) {
    next(error);
  }
}

export async function getPropertyByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      sendError(res, 'Authentication required', 'UNAUTHORIZED', 401);
      return;
    }

    const params = propertyIdParamSchema.safeParse(req.params);
    if (!params.success) {
      sendValidationError(res, params.error.issues[0]?.message ?? 'Invalid propertyId');
      return;
    }

    const property = await getPropertyById(params.data.propertyId, req.user);
    sendSuccess(res, 'Property retrieved successfully', { property });
  } catch (error) {
    next(error);
  }
}

export async function getPropertyOwnershipHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      sendError(res, 'Authentication required', 'UNAUTHORIZED', 401);
      return;
    }

    const params = propertyIdParamSchema.safeParse(req.params);
    if (!params.success) {
      sendValidationError(res, params.error.issues[0]?.message ?? 'Invalid propertyId');
      return;
    }

    const result = await getPropertyOwnership(params.data.propertyId, req.user);
    sendSuccess(res, result.message, {
      propertyId: result.propertyId,
      verificationStatus: result.verificationStatus,
      owners: result.owners,
    });
  } catch (error) {
    next(error);
  }
}

export async function getPropertyHistoryHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      sendError(res, 'Authentication required', 'UNAUTHORIZED', 401);
      return;
    }

    const params = propertyIdParamSchema.safeParse(req.params);
    if (!params.success) {
      sendValidationError(res, params.error.issues[0]?.message ?? 'Invalid propertyId');
      return;
    }

    const result = await getPropertyHistory(params.data.propertyId, req.user);
    sendSuccess(res, result.message, {
      propertyId: result.propertyId,
      history: result.history,
    });
  } catch (error) {
    next(error);
  }
}

export async function createSubdivisionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      sendError(res, 'Authentication required', 'UNAUTHORIZED', 401);
      return;
    }

    const params = propertyIdParamSchema.safeParse(req.params);
    if (!params.success) {
      sendValidationError(res, params.error.issues[0]?.message ?? 'Invalid propertyId');
      return;
    }

    const body = createSubdivisionSchema.safeParse(req.body);
    if (!body.success) {
      sendValidationError(res, body.error.issues[0]?.message ?? 'Invalid subdivision data');
      return;
    }

    const result = await createSubdivision(params.data.propertyId, body.data, req.user, req.ip);
    sendSuccess(res, 'Property subdivision created successfully', result, 201);
  } catch (error) {
    next(error);
  }
}

export async function listMyRegistrationsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      sendError(res, 'Authentication required', 'UNAUTHORIZED', 401);
      return;
    }

    const parsed = paginationQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error.issues[0]?.message ?? 'Invalid query parameters');
      return;
    }

    const result = await listMyRegisteredProperties(parsed.data, req.user);
    sendSuccess(res, 'Your registered properties retrieved successfully', result);
  } catch (error) {
    next(error);
  }
}

export async function listPendingVerificationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = paginationQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error.issues[0]?.message ?? 'Invalid query parameters');
      return;
    }

    const result = await listPendingVerificationProperties(parsed.data);
    sendSuccess(res, 'Pending verification properties retrieved successfully', result);
  } catch (error) {
    next(error);
  }
}

export async function verifyPropertyHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      sendError(res, 'Authentication required', 'UNAUTHORIZED', 401);
      return;
    }

    const params = propertyIdParamSchema.safeParse(req.params);
    if (!params.success) {
      sendValidationError(res, params.error.issues[0]?.message ?? 'Invalid propertyId');
      return;
    }

    const body = verifyPropertySchema.safeParse(req.body);
    if (!body.success) {
      sendValidationError(res, body.error.issues[0]?.message ?? 'Invalid verification request');
      return;
    }

    const result = await verifyProperty(params.data.propertyId, body.data, req.user, req.ip);
    sendSuccess(
      res,
      `Property ${body.data.verificationStatus === 'VERIFIED' ? 'verified' : 'rejected'} successfully`,
      result,
    );
  } catch (error) {
    next(error);
  }
}
