import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middleware/auth.middleware.js';
import {
  createSubdivisionHandler,
  getPropertyByIdHandler,
  getPropertyHistoryHandler,
  getPropertyOwnershipHandler,
  listMyRegistrationsHandler,
  listPendingVerificationHandler,
  listPropertiesHandler,
  registerPropertyHandler,
  verifyPropertyHandler,
} from './property.controller.js';

const router = Router();

// All property endpoints require authentication.
router.use(authenticate);

// Static routes MUST be declared before /:propertyId
router.get('/my-registrations', listMyRegistrationsHandler);
router.get(
  '/verification/pending',
  authorizeRoles('SRO', 'ADMIN'),
  listPendingVerificationHandler,
);

// Registration and listing
router.post('/', authorizeRoles('CITIZEN', 'SRO', 'ADMIN'), registerPropertyHandler);
router.get('/', listPropertiesHandler);

// Property details, ownership, history, subdivision, and verification
router.get('/:propertyId', getPropertyByIdHandler);
router.get('/:propertyId/ownership', getPropertyOwnershipHandler);
router.get('/:propertyId/history', getPropertyHistoryHandler);
router.post('/:propertyId/subdivisions', createSubdivisionHandler);
router.patch(
  '/:propertyId/verification',
  authorizeRoles('SRO', 'ADMIN'),
  verifyPropertyHandler,
);

export default router;
