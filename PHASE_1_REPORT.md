# Phase 1 Report: Repository Cleanup and Foundation Stabilization

> **Status**: Completed  
> **Scope**: Stabilization of existing monorepo, Drizzle ORM + ESM standardization, auth security hardening, RBAC middleware, API/CORS alignment, and test verification. No new portal features or blockchain components were added.

---

## 1. Modified, Created, and Removed Files

### Created Files
- `backend/src/config/env.js` — Centralized ESM environment configuration (`jwtSecret`, `aadhaarHashSecret`, `corsOrigins`, `databaseUrl`, `port`).
- `backend/src/middleware/auth.middleware.js` — `authenticate` (Bearer + HTTP-only cookie JWT verification) and `authorize(...allowedRoles)` RBAC middleware.
- `backend/src/middleware/validate.middleware.js` — Generic Zod request body validation middleware (`validate(schema)`).
- `backend/tests/auth.test.js` — Integration tests for citizen registration, login (email & Aadhaar), `/api/auth/me`, error codes, and RBAC `authorize` middleware.

### Modified Files
- `package.json` — Replaced unused `prisma:*` scripts with Drizzle scripts (`db:push`, `db:generate`, `db:studio`).
- `.env.example` & `frontend/.env.example` — Aligned `CORS_ORIGIN` / `FRONTEND_URL` to `http://localhost:3001` and `VITE_API_BASE_URL` to `http://localhost:5000/api`.
- `backend/package.json` — Updated `test` script to run Jest with `--experimental-vm-modules --runInBand`.
- `backend/jest.config.js` — Converted to ESM (`export default`, `transform: {}`).
- `backend/src/app.js` — Added `helmet()`, `env.corsOrigins`, real DB healthchecks on `/api/health` and `/api/v1/healthcheck`, `notFoundHandler`, and `errorHandler`.
- `backend/src/server.js` — Switched to `env.port` and `checkDatabaseConnection()`.
- `backend/src/config/database.js` — Added `checkDatabaseConnection()` and `closeDatabaseConnection()` helpers using `env.databaseUrl`.
- `backend/src/db/schema.js` — Reconciled `users` table with `migrate.js` (`googleId`, `authProvider`, nullable `mobile` and `passwordHash`) without destructive changes.
- `backend/src/db/migrate.js` — Added `CREATE TABLE IF NOT EXISTS users` and clean `sql.end()` shutdown.
- `backend/src/utils/identity.js` — Upgraded `hashAadhaar` to HMAC-SHA256 with `env.aadhaarHashSecret` while retaining `legacyHashAadhaar` for backward-compatible lookup of existing records.
- `backend/src/utils/jwt.js` — Used `env.jwtSecret` / `env.jwtExpiresIn` and added `verifyToken(token)`.
- `backend/src/middleware/error.middleware.js` — Added `AppError` class and `notFoundHandler`; preserved proper HTTP status codes (`400`, `401`, `403`, `404`, `409`, `500`).
- `backend/src/validators/auth.validator.js` — Updated `registerSchema` (allowing optional `mobile`/`aadhaar`) and added `loginSchema`.
- `backend/src/services/auth.service.js` — Added `AppError` status codes, optional `mobile`/`aadhaar` handling, null `passwordHash` guard, HMAC + legacy Aadhaar lookup, and `getUserById`.
- `backend/src/controllers/auth.controller.js` — Added `logout` and `me` handlers; updated `login` cookie and response fields.
- `backend/src/routes/auth.routes.js` — Wired `validate(registerSchema)`, `validate(loginSchema)`, `POST /logout`, and `GET /me` (protected by `authenticate`).
- `backend/tests/healthcheck.test.js` — Converted to ESM and mocked `database.js` to test reachable DB, unreachable DB, and 404 responses.
- `frontend/src/services/api.ts` — Removed random fake `mobile`/`aadhaar` generation in `signup`, enabled `withCredentials: true`, and wired `logout()` to `/auth/logout`.

### Removed Unused Prisma & CommonJS Files
- `backend/prisma/` (`schema.prisma`)
- `backend/dist/` (legacy compiled CommonJS artifacts)
- `backend/src/database/prisma.js`
- `backend/src/config/index.js`
- `backend/src/controllers/healthCheckController.js`
- `backend/src/services/healthCheckService.js`
- `backend/src/routes/healthCheckRoutes.js`, `backend/src/routes/index.js`
- `backend/src/middleware/errorHandler.js`, `backend/src/middleware/logger.js`, `backend/src/middleware/notFound.js`
- `backend/src/utils/apiResponse.js`
- `backend/src/models/index.js`, `backend/src/repositories/index.js`, `backend/src/validators/index.js`

---

## 2. Resolved Issues

1. **API Base URL & CORS Mismatches**: Aligned `VITE_API_BASE_URL` to `http://localhost:5000/api` and configured `env.corsOrigins` to support both `http://localhost:3000` and `http://localhost:3001` (Vite's configured port).
2. **Backend Standardization (ESM + Drizzle)**: Removed all unused Prisma and legacy CommonJS files and updated root `package.json` scripts to Drizzle commands.
3. **Schema & Migration Consistency**: Synchronized `backend/src/db/schema.js` with `migrate.js` (`google_id`, `auth_provider`, nullable `mobile` and `password_hash`) non-destructively.
4. **Auth Security & Validation**:
   - Wired Zod validation (`registerSchema`, `loginSchema`) into `/api/auth/register` and `/api/auth/login`.
   - Upgraded Aadhaar hashing to HMAC-SHA256 with legacy SHA-256 fallback lookup so existing users are not locked out.
   - Removed production fallback JWT secret silently succeeding (`env.js` requires secret in production).
   - Guarded against null `passwordHash` during login and applied `helmet()` security headers.
   - Returned proper HTTP status codes (`401`, `403`, `404`, `409`) instead of always returning `400`.
5. **Authentication & RBAC Middleware**: Implemented `authenticate` and `authorize(...roles)` in `auth.middleware.js` and protected `GET /api/auth/me`.
6. **Fake Data Removal**: Removed random `mobile` and `aadhaar` generation in `frontend/src/services/api.ts`.
7. **Healthcheck & Tests**: Wired `/api/health` and `/api/v1/healthcheck` to real PostgreSQL `SELECT 1` checks and fixed Jest ESM execution.

---

## 3. Verification & Test Results

- **Backend Tests (`npm test`)**: **2 test suites passed, 10/10 tests passed** (`tests/auth.test.js` and `tests/healthcheck.test.js`).
  - *Note*: Database queries in unit/integration tests were mocked because the external Supabase host (`db.cqejcmxvofxrmrbufxgc.supabase.co`) is unreachable in this offline environment (`ENOTFOUND`).
- **Lint (`npm run lint`)**: **0 errors** across backend and frontend (4 pre-existing TypeScript/React Refresh warnings in `frontend/src/contexts/AuthContext.tsx`, `ToastContext.tsx`, and `services/api.ts`).
- **Frontend Build (`npm run build`)**: `tsc && vite build` succeeded cleanly (`dist/` generated).

---

## 4. Remaining Issues / Next-Phase Items

1. **Live Database Verification**: Run `npm run db:push --prefix backend` (or `node src/db/migrate.js`) against a reachable PostgreSQL/Supabase instance when network/DB access is available.
2. **Dead Frontend Links**: `/forgot`, `/privacy`, and `/terms` links in `Login.tsx` and `Signup.tsx` still redirect to `/` via the catch-all route.
3. **Refresh Token & Rate Limiting**: Refresh token rotation and auth endpoint rate-limiting (`express-rate-limit`) are not yet implemented.
4. **Domain Features (Out of Scope for Phase 1)**: Property tables, Citizen/SRO portals, document upload/storage, and Hyperledger Fabric integration remain for subsequent phases.
