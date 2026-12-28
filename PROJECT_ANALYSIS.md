# eLandRegistry — Complete Repository Analysis

> **Status**: Initial Foundation / Auth MVP Phase  
> **Scope**: Read-only architectural and codebase audit prior to implementing revised project requirements.

---

## 1. Project Folder Structure

The repository is structured as an npm workspaces monorepo (`package.json` workspaces: `["frontend", "backend"]`) with supporting directories for blockchain, documentation, storage, and API testing:

```text
Major Project/
├── .env / .env.example                 # Root environment configuration
├── docker-compose.yml                  # Local PostgreSQL 15 container
├── package.json                        # Monorepo root scripts & concurrently dev runner
├── README.md                           # Project overview & quick start
├── backend/
│   ├── .env / .env.example             # Backend environment variables
│   ├── .eslintrc.json / .prettierrc    # Linting & formatting config
│   ├── drizzle.config.js               # Drizzle Kit config (points to src/db/schema.js)
│   ├── jest.config.js                  # Jest test runner config
│   ├── package.json                    # Backend dependencies (ESM: "type": "module")
│   ├── prisma/
│   │   └── schema.prisma               # Comprehensive Prisma schema (unused at runtime)
│   ├── dist/                           # Legacy compiled CommonJS output
│   ├── tests/
│   │   └── healthcheck.test.js         # Supertest healthcheck test (legacy CJS)
│   └── src/
│       ├── app.js                      # Active Express app (ESM)
│       ├── server.js                   # Active HTTP server & DB connectivity check (ESM)
│       ├── config/
│       │   ├── database.js             # Active Drizzle + postgres-js client (ESM)
│       │   └── index.js                # Legacy CommonJS config (unused)
│       ├── controllers/
│       │   ├── auth.controller.js      # Active register & login handlers (ESM)
│       │   └── healthCheckController.js# Legacy CJS controller (unused)
│       ├── database/
│       │   └── prisma.js               # Legacy CJS PrismaClient wrapper (unused)
│       ├── db/
│       │   ├── schema.js               # Active Drizzle `users` table schema (ESM)
│       │   └── migrate.js              # Ad-hoc SQL ALTER script for users table (ESM)
│       ├── middleware/
│       │   ├── error.middleware.js     # Active Express error handler (ESM)
│       │   ├── errorHandler.js         # Legacy CJS error handler (unused)
│       │   ├── logger.js               # Legacy CJS Morgan logger (unused)
│       │   └── notFound.js             # Legacy CJS 404 handler (unused)
│       ├── models/index.js             # Placeholder
│       ├── repositories/index.js       # Placeholder
│       ├── routes/
│       │   ├── auth.routes.js          # Active `/api/auth` routes (ESM)
│       │   ├── healthCheckRoutes.js    # Legacy CJS route (unused)
│       │   └── index.js                # Legacy CJS router (unused)
│       ├── services/
│       │   ├── auth.service.js         # Active user registration & login logic (ESM)
│       │   └── healthCheckService.js   # Legacy CJS healthcheck service (unused)
│       ├── types/                      # Empty directory
│       ├── utils/
│       │   ├── apiResponse.js          # Legacy CJS response helpers (unused)
│       │   ├── identity.js             # Active SHA-256 Aadhaar hashing (ESM)
│       │   ├── jwt.js                  # Active JWT signing helper (ESM)
│       │   └── password.js             # Active bcryptjs hash/compare helpers (ESM)
│       └── validators/
│           ├── auth.validator.js       # Zod `registerSchema` (defined, not wired)
│           └── index.js                # Placeholder
├── frontend/
│   ├── .env / .env.example             # Frontend Vite env (`VITE_API_BASE_URL`)
│   ├── index.html / vite.config.ts     # Vite entry & dev server config (port 3001)
│   ├── package.json                    # React 18 + TypeScript + Vite dependencies
│   ├── public/images/auth-bg.png       # Auth split-layout background asset
│   └── src/
│       ├── App.tsx / main.tsx / index.css
│       ├── components/                 # Navbar, RoleSelector, ToastContainer
│       ├── constants/index.ts          # App name & description constants
│       ├── contexts/                   # AuthContext, ToastContext
│       ├── hooks/index.ts              # Placeholder
│       ├── layouts/MainLayout.tsx      # Navbar + Outlet + Footer shell
│       ├── pages/                      # Home, Login, Signup, Dashboard
│       ├── routes/AppRoutes.tsx        # React Router v6 route definitions
│       ├── services/api.ts             # Axios client & auth/healthcheck API calls
│       ├── types/index.ts              # TypeScript interfaces
│       └── utils/index.ts              # `formatDate` helper
├── blockchain/
│   ├── README.md                       # Planned Hyperledger Fabric overview
│   ├── chaincode/README.md             # Placeholder for smart contracts
│   └── network/README.md               # Placeholder for Fabric network topology
├── docs/                               # Architecture, API, and setup markdown docs
├── postman/                            # Postman setup collection (healthcheck only)
└── storage/                            # Empty placeholder directory for local documents
```

---

## 2. Frontend and Backend Technology Stack

### Frontend
- **Framework**: React `18.2.0` with TypeScript `5.2.2`
- **Build Tool**: Vite `5.1.4` (`@vitejs/plugin-react`), dev server configured on port `3001` with `/api` proxy to `http://localhost:5000`
- **Routing**: `react-router-dom` `6.22.2`
- **HTTP Client**: `axios` `1.6.7`
- **State Management**: React Context API (`AuthContext`, `ToastContext`) + `localStorage`
- **Styling**: Custom CSS (`frontend/src/index.css`) — no CSS framework (Tailwind/MUI) installed

### Backend
- **Runtime & Framework**: Node.js (ESM `"type": "module"`) with Express `4.18.3`
- **Database**: PostgreSQL 15 (`postgres:15-alpine` in `docker-compose.yml`)
- **ORM / Query Layer**: Drizzle ORM `0.45.2` + `postgres` (`postgres-js`) `3.4.9` (active); `drizzle-kit` `0.31.10` for schema push/migrations. *(Note: `prisma/schema.prisma` and legacy Prisma files exist, but `@prisma/client` is not in `backend/package.json`.)*
- **Security & Auth**: `bcryptjs` `3.0.3`, `jsonwebtoken` `9.0.3`, `cookie-parser` `1.4.7`, `cors` `2.8.6`, `helmet` `7.1.0` (installed, unused), `morgan` `1.10.0` (installed, unused in active `app.js`)
- **Validation**: `zod` `3.22.4`
- **Testing & Tooling**: `jest` `29.7.0`, `supertest` `6.3.4`, `nodemon` `3.1.0`, `eslint`, `prettier`

### Infrastructure & Blockchain
- **Containerization**: Docker Compose for PostgreSQL 15 (`elandregistry_postgres`)
- **Blockchain**: Planned Hyperledger Fabric (currently documentation/placeholder only; no Fabric SDK or chaincode code present)

---

## 3. Existing Citizen Portal Features

- **Citizen Registration (`frontend/src/pages/Signup.tsx`)**:
  - Split-screen registration form with Full Name, Email, Mobile Number (10 digits starting `6-9`), Aadhaar Number (12 digits), Password (with strength meter), Confirm Password, and Terms acceptance.
  - Hardcoded to `CITIZEN` role.
  - Automatically logs the user in after registration via `api.ts`.
- **Citizen Login (`frontend/src/pages/Login.tsx`)**:
  - Supports login via Aadhaar Number or Registered Email + Password.
  - Displays UI-only placeholders for DigiLocker badge, MeriPehchaan SSO button, Google OAuth button, and "Forgot password?" link (`/forgot` route does not exist).
  - Hardcoded to `role: 'CITIZEN'`.
- **Citizen Dashboard (`frontend/src/pages/Dashboard.tsx`)**:
  - Displays welcome banner with user name, email, join date, and `CITIZEN` badge.
  - Displays 4 static "Coming in next phase →" quick action cards:
    - *View my land records*
    - *Initiate property transfer*
    - *Track mutation status*
    - *Download ownership certificate*
  - Displays static Platform Status indicators.

---

## 4. Existing SRO / LRO Portal Features

- **No SRO/LRO portal functionality is implemented yet.**
- In `frontend/src/pages/Login.tsx` and `frontend/src/pages/Signup.tsx`, the "Government (LRC)" role toggle button is rendered with `cursor: not-allowed` and `opacity: 0.6` (disabled/non-functional).
- In `frontend/src/components/RoleSelector.tsx`, an unused `RoleSelector` component exists supporting `CITIZEN`, `LRO`, and `ADMIN` roles.
- In `frontend/src/pages/Dashboard.tsx`, `ROLE_CONFIG.LRO` defines static placeholder quick-action labels (*Review pending applications*, *Validate uploaded documents*, *Approve or reject mutations*, *Generate digital stamps*) marked *"Coming in next phase →"*.
- There are no backend endpoints, controllers, or pages for SRO/LRO authentication, document verification, mutation approval, or digital stamp generation.

---

## 5. Frontend Pages, Components, and Routes

### Routes (`frontend/src/routes/AppRoutes.tsx`)
| Path | Component | Layout | Access / Notes |
| :--- | :--- | :--- | :--- |
| `/login` | `Login` | Standalone | Split-screen auth UI |
| `/signup` | `Signup` | Standalone | Split-screen registration UI |
| `/` | `Home` | `MainLayout` | Landing page + live backend health check |
| `/dashboard` | `Dashboard` | `MainLayout` | Checks `isAuthenticated` inline; shows "Authentication Required" card if unauthenticated |
| `*` | `Navigate to="/"` | — | Catch-all redirect to Home (note: `/forgot`, `/privacy`, `/terms` linked in auth pages fall through here) |

### Components & Layouts
- `frontend/src/layouts/MainLayout.tsx`: Renders `Navbar`, `<Outlet />`, and footer.
- `frontend/src/components/Navbar.tsx`: Navigation links (`Home`, `Dashboard` when authenticated, user first name, `Sign Out` button or `Sign In` / `Get Started`).
- `frontend/src/components/ToastContainer.tsx`: Renders auto-dismissing (4s) toast notifications from `ToastContext`.
- `frontend/src/components/RoleSelector.tsx`: Reusable radio-group selector for `CITIZEN`, `LRO`, `ADMIN` (currently unused in pages).

---

## 6. Backend APIs, Controllers, Middleware, and Services

### Active Endpoints (`backend/src/app.js` & `backend/src/routes/auth.routes.js`)
| Method | Path | Handler | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Inline in `app.js` | Returns API welcome JSON & endpoint map |
| `GET` | `/api/health` | Inline in `app.js` | Returns `{ success: true, message: "Backend is running" }` |
| `GET` | `/api/v1/healthcheck` | Inline in `app.js` | Returns hardcoded `{ api: "ok", database: "ok", blockchain: "not_configured", timestamp }` |
| `POST` | `/api/auth/register` | `auth.controller.js` -> `register` | Registers a `CITIZEN` user in Drizzle `users` table |
| `POST` | `/api/auth/login` | `auth.controller.js` -> `login` | Authenticates by email or Aadhaar, sets `token` HTTP-only cookie, returns JWT + user |

### Active Services & Utilities
- `backend/src/services/auth.service.js`:
  - `registerUser({ name, email, mobile, aadhaar, password })`: Checks uniqueness of `email`, `mobile`, and SHA-256 `aadhaarHash`; hashes password with `bcryptjs` (salt rounds: 12); inserts user with `role: "CITIZEN"`.
  - `loginUser({ identifier, password })`: Looks up user by `email` (if `identifier` contains `@`) or `aadhaarHash`; verifies password with `bcryptjs.compare`.
- `backend/src/utils/identity.js`: `hashAadhaar` using `crypto.createHash("sha256")` (unsalted).
- `backend/src/utils/jwt.js`: `generateToken` signs `{ userId, role }` with `process.env.JWT_SECRET || "dev_jwt_secret_key_12345"` (`expiresIn: "1d"`).
- `backend/src/utils/password.js`: `hashPassword` and `comparePassword` via `bcryptjs`.

### Active Middleware
- `cors` (origin from `CORS_ORIGIN` / `FRONTEND_URL` / `http://localhost:3000`, `credentials: true`).
- `express.json()`, `express.urlencoded({ extended: true })`, `cookieParser()`.
- `backend/src/middleware/error.middleware.js`: Returns HTTP `400` for **all** thrown errors (`{ success: false, message }`).

### Legacy / Unused Files (CommonJS)
The following files use `require`/`module.exports` and are **not** imported by the active ESM `app.js`/`server.js`:
- `backend/src/config/index.js`
- `backend/src/database/prisma.js`
- `backend/src/controllers/healthCheckController.js`
- `backend/src/services/healthCheckService.js`
- `backend/src/routes/healthCheckRoutes.js`, `backend/src/routes/index.js`
- `backend/src/middleware/errorHandler.js`, `logger.js`, `notFound.js`
- `backend/src/utils/apiResponse.js`
- `backend/src/validators/auth.validator.js` (ESM, exports `registerSchema`, but never imported or called in `auth.routes.js` or `auth.controller.js`)

---

## 7. Database Schemas, Models, and Relationships

The repository has **two divergent schema definitions**:

### A. Active Runtime Schema (Drizzle ORM — `backend/src/db/schema.js`)
Only a single `users` table is defined and used at runtime:
- `id`: `uuid` PK (`defaultRandom()`)
- `name`: `varchar(150)` NOT NULL
- `email`: `varchar(255)` NOT NULL UNIQUE
- `mobile`: `varchar(15)` NOT NULL UNIQUE *(note: `backend/src/db/migrate.js` runs `ALTER TABLE users ALTER COLUMN mobile DROP NOT NULL` and adds `google_id`, `auth_provider`)*
- `aadhaarHash`: `varchar(64)` UNIQUE (`aadhaar_hash`)
- `passwordHash`: `varchar(255)` NOT NULL (`password_hash`) *(dropped NOT NULL in `migrate.js`)*
- `role`: `varchar(30)` NOT NULL DEFAULT `'CITIZEN'`
- `createdAt`, `updatedAt`: `timestamp`

### B. Planned / Unused Prisma Schema (`backend/prisma/schema.prisma`)
Defines 8 models and 3 enums (`Role`: `CITIZEN | LRO | ADMIN`; `PropertyStatus`: `UNVERIFIED | VERIFIED | PENDING_MUTATION | MUTATED | LOCKED`; `RequestStatus`: `PENDING | APPROVED | REJECTED | CANCELLED`):
1. `User` (`users`) — has `fullName`, `phone`, `email`, `role` (missing `passwordHash` and `aadhaarHash`)
2. `Property` (`properties`) — `khasraNumber`, `khataNumber`, `district`, `subDivision`, `circle`, `mouza`, `areaInAcres`, `ownerId` (FK -> `User`), `status`, `blockchainTxHash`
3. `BuySellRequest` (`buy_sell_requests`) — `propertyId` (FK -> `Property`), `buyerId` (FK -> `User`), `sellerId` (FK -> `User`), `offeredPrice`, `status`
4. `Document` (`documents`) — `propertyId` (FK -> `Property`), `documentType`, `fileUrl`, `fileHash`
5. `SmartContractTransaction` (`smart_contract_transactions`) — `txHash`, `channelName`, `chaincodeName`, `functionName`, `payloadHash`, `status`
6. `MutationRecord` (`mutation_records`) — `propertyId` (FK -> `Property`), `previousOwnerId`, `newOwnerId`, `mutationNumber`, `blockchainTxId`
7. `AuditLog` (`audit_logs`) — `userId` (FK -> `User` nullable), `action`, `ipAddress`, `details`
8. `RefreshToken` (`refresh_tokens`) — `userId` (FK -> `User` cascade), `token`, `expiresAt`

---

## 8. Authentication and Authorization Mechanisms

- **Password Hashing**: `bcryptjs` with cost factor 12.
- **Aadhaar Privacy**: Normalized (whitespace stripped) and hashed via unsalted SHA-256 (`backend/src/utils/identity.js`) before storage/lookup.
- **JWT Issuance**: On `POST /api/auth/login`, a single JWT access token (`{ userId, role }`, 1-day expiry) is signed via `jsonwebtoken` and both set as an `httpOnly` cookie (`token`) and returned in the JSON body.
- **Frontend Session Storage**: `frontend/src/services/api.ts` stores `elr_access_token` and `elr_user` in `localStorage`, and injects `Authorization: Bearer <token>` on Axios requests.
- **Authorization / Route Guards**:
  - **Backend**: **No JWT verification middleware (`authenticate`) or RBAC middleware (`authorize(roles)`) exists.**
  - **Frontend**: **No `<ProtectedRoute>` wrapper** exists in `AppRoutes.tsx`; `Dashboard.tsx` manually checks `isAuthenticated`. No role-based route protection exists.
- **Refresh Tokens**: Not implemented (`refreshToken` is hardcoded to `''` in `api.ts`; 401 interceptor has a `// TODO`).

---

## 9. Blockchain Architecture and Smart Contracts

- **Status**: **Not implemented (0% code).**
- `blockchain/README.md`, `blockchain/chaincode/README.md`, and `blockchain/network/README.md` describe a planned Hyperledger Fabric permissioned network with channel `landchannel`, chaincode `landregistry-contract`, and planned functions (`InitLedger`, `RegisterProperty`, `TransferOwnership`, `GetPropertyHistory`).
- No Fabric network configs (`docker-compose`, `configtx.yaml`, `crypto-config`), no chaincode source files, and no Fabric Node SDK (`fabric-network` / `@hyperledger/fabric-gateway`) dependencies exist in `backend/package.json`.
- `/api/v1/healthcheck` returns hardcoded `blockchain: "not_configured"`.

---

## 10. Existing Property Transfer and Mutation Workflows

- **Status**: **Not implemented.**
- No backend routes, controllers, services, or active database tables exist for:
  - Land/property registration or search (Khasra/Khata/Mauza/District).
  - Buy/Sell request initiation, acceptance, or rejection.
  - Document upload, hashing, or storage (`storage/` is empty).
  - SRO/LRO verification, mutation approval, digital stamp/certificate generation, or blockchain ledger recording.
- Only the `prisma/schema.prisma` blueprint and static UI labels in `Dashboard.tsx` reflect the intended workflow.

---

## 11. Completed, Partially Implemented, and Missing Functionality

| Area | Status | Details |
| :--- | :--- | :--- |
| Monorepo & Docker DB Setup | **Completed** | `package.json` workspaces, `docker-compose.yml` (PostgreSQL 15), ESLint/Prettier |
| Citizen Registration & Login | **Completed** | `/api/auth/register` & `/api/auth/login` with Drizzle + `bcryptjs` + JWT; React `Login` & `Signup` pages |
| Healthcheck & Home Page | **Partially Implemented** | `/api/v1/healthcheck` works but returns hardcoded `"ok"` for `database` instead of querying DB |
| Role-Based Dashboards | **Partially Implemented** | `Dashboard.tsx` renders static role-specific action cards; no real data or actions |
| Auth Middleware & RBAC | **Missing** | No backend JWT verification middleware, no role guard, no refresh token flow, no logout endpoint |
| SRO / LRO & Admin Portals | **Missing** | Role toggles disabled in UI; no officer/admin onboarding or workflows |
| Land / Property Registry | **Missing** | No active DB tables, APIs, or UI for property CRUD, search, or ownership records |
| Property Transfer & Mutation | **Missing** | No buy/sell workflow, no SRO/LRO review/approval, no mutation certificates |
| Document Upload & Storage | **Missing** | No Multer/upload endpoints, no file hashing/IPFS/local storage integration |
| Blockchain / Smart Contracts | **Missing** | Hyperledger Fabric network & chaincode are README placeholders only |
| Audit Logging | **Missing** | No audit log table or middleware in active Drizzle backend |

---

## 12. Existing Bugs, Security Issues, and Technical Dependencies

### Bugs & Architectural Mismatches
1. **API Base URL Mismatch (`frontend` vs `backend`)**:
   - `frontend/.env.example` sets `VITE_API_BASE_URL=http://localhost:5000/api/v1`, and `frontend/src/services/api.ts` calls `apiClient.post('/auth/login')` and `apiClient.get('/v1/healthcheck')`.
   - If `VITE_API_BASE_URL` includes `/v1`, requests resolve to `/api/v1/auth/login` (404) and `/api/v1/v1/healthcheck` (404), because `backend/src/app.js` mounts auth at `/api/auth` and healthcheck at `/api/v1/healthcheck`.
2. **CORS Port Mismatch**:
   - `frontend/vite.config.ts` runs Vite on port `3001`, while `backend/src/app.js` defaults CORS `origin` to `http://localhost:3000`. Direct cross-origin requests from `localhost:3001` without the Vite proxy will fail CORS unless `CORS_ORIGIN` is updated.
3. **Fake Healthcheck Status**:
   - `GET /api/v1/healthcheck` in `backend/src/app.js` returns hardcoded `database: "ok"` without actually executing a database query.
4. **Dummy Data Sent on Optional Signup Fields**:
   - In `frontend/src/services/api.ts` (`signup`), if `phone` or `aadhaarId` is omitted by the user, the frontend generates **random fake 10-digit mobile numbers and 12-digit Aadhaar numbers** and submits them to the backend.
5. **Dual/Conflicting ORM & Module Systems in Backend**:
   - `backend/package.json` uses ESM (`"type": "module"`) and `drizzle-orm`, while `backend/src/config/index.js`, `database/prisma.js`, `routes/index.js`, `tests/healthcheck.test.js`, and `dist/` use CommonJS (`require`/`module.exports`) and `@prisma/client` (which is not installed). Running `npm test` (`jest`) will fail on `tests/healthcheck.test.js` because `src/app.js` is ESM.
6. **Drizzle Schema vs `migrate.js` Drift**:
   - `backend/src/db/migrate.js` adds `google_id`, `auth_provider` and drops `NOT NULL` on `mobile` and `password_hash`, which are not reflected in `backend/src/db/schema.js`.
7. **Dead Links in Auth Pages**:
   - `Login.tsx` and `Signup.tsx` link to `/forgot`, `/privacy`, and `/terms`, none of which exist in `AppRoutes.tsx`.

### Security Issues
1. **Hardcoded Fallback JWT Secret**:
   - `backend/src/utils/jwt.js` falls back to `"dev_jwt_secret_key_12345"` if `JWT_SECRET` is unset (and `.env.example` defines `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` alongside `JWT_SECRET`, creating secret-naming ambiguity).
2. **Missing Input Validation on Auth Routes**:
   - `backend/src/validators/auth.validator.js` defines `registerSchema` (Zod), but it is **never used** in `auth.routes.js` or `auth.controller.js`. Raw `req.body` is passed directly to `auth.service.js`.
3. **Null Password Crash Risk**:
   - Because `migrate.js` drops `NOT NULL` on `password_hash` (for future OAuth users), `loginUser` calling `comparePassword(password, user.passwordHash)` without checking if `user.passwordHash` is null can throw a bcrypt error.
4. **Unsalted Aadhaar Hashing**:
   - `hashAadhaar` uses plain SHA-256 without a secret salt/pepper; given the small 12-digit Aadhaar keyspace, hashes are vulnerable to rainbow-table reversal if the DB is leaked.
5. **Missing Security Middleware in Active `app.js`**:
   - `helmet` is installed in `backend/package.json` but not applied in `backend/src/app.js`. No rate-limiting is configured on `/api/auth/login` or `/api/auth/register`.
6. **All Errors Return HTTP 400**:
   - `backend/src/middleware/error.middleware.js` returns status `400` for every error, masking `401 Unauthorized`, `403 Forbidden`, `409 Conflict`, and `500 Internal Server Error`.
7. **JWT Stored in `localStorage` + Cookie**:
   - Storing the JWT in `localStorage` (`elr_access_token`) exposes it to XSS, while also setting an `httpOnly` cookie that the backend never reads.

### Technical Dependencies & Environment Notes
- **PostgreSQL 15** via Docker (`docker-compose.yml`) is required for backend startup (`server.js` runs `SELECT NOW()` on boot).
- **Root `package.json` scripts** (`prisma:generate`, `prisma:migrate`, `prisma:studio`) reference Prisma scripts that do not exist in `backend/package.json` (which uses `db:push`, `db:generate`, `db:studio` for Drizzle).
