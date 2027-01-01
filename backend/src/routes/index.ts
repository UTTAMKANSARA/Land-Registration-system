import { Router } from 'express';
import { checkDatabaseConnection } from '../db/client.js';
import { sendError, sendSuccess } from '../utils/api-response.js';
import authRoutes from './auth.routes.js';
import propertyRoutes from '../modules/properties/property.routes.js';
import documentRoutes from '../modules/documents/document.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/properties', propertyRoutes);
router.use('/documents', documentRoutes);

router.get('/health', (_req, res) => {
  sendSuccess(res, 'eLand backend is running', {
    application: 'eLand',
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
});

router.get('/health/db', async (_req, res) => {
  const isConnected = await checkDatabaseConnection();

  if (!isConnected) {
    sendError(res, 'Database connection unavailable', 'DATABASE_UNAVAILABLE', 503);
    return;
  }

  sendSuccess(res, 'Database connection successful', {
    database: 'connected',
  });
});

export default router;
