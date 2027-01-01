import { Router } from 'express';
import {
  confirmPasswordResetHandler,
  loginHandler,
  logoutAllHandler,
  logoutHandler,
  meHandler,
  refreshHandler,
  registerHandler,
  requestPasswordResetHandler,
  sendEmailVerificationHandler,
  verifyEmailHandler,
} from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { verifyTrustedOrigin } from '../middleware/csrf.middleware.js';
import { createRateLimiter } from '../middleware/rate-limit.middleware.js';

const router = Router();

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
  keyPrefix: 'auth',
});

const strictRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  keyPrefix: 'auth-strict',
});

router.post('/register', strictRateLimiter, registerHandler);
router.post('/login', authRateLimiter, loginHandler);
router.post('/refresh', verifyTrustedOrigin, authRateLimiter, refreshHandler);
router.post('/logout', verifyTrustedOrigin, logoutHandler);
router.post('/logout-all', authenticate, logoutAllHandler);
router.get('/me', authenticate, meHandler);

router.post('/email-verification/send', strictRateLimiter, sendEmailVerificationHandler);
router.post('/email-verification/verify', authRateLimiter, verifyEmailHandler);

router.post('/password-reset/request', strictRateLimiter, requestPasswordResetHandler);
router.post('/password-reset/confirm', strictRateLimiter, confirmPasswordResetHandler);

export default router;
