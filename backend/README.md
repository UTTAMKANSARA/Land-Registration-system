# eLand Backend

Module 1: Backend Project Setup and Foundation for **eLand – Blockchain-Based Land Registration and Property Transfer Platform**.

## Overview

This service provides the Express.js + TypeScript REST API foundation for eLand, configured with strict TypeScript compilation, Zod environment validation, security headers, CORS, request logging, standardized API responses, centralized error handling, and automated testing with Vitest and Supertest.

## Technology Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Language:** TypeScript (strict mode, `NodeNext` ESM)
- **Package Manager:** npm
- **Validation:** Zod (environment validation)
- **Environment Loading:** dotenv
- **Security:** Helmet, CORS
- **Logging:** Morgan
- **Dev Execution:** tsx
- **Testing:** Vitest, Supertest

## Prerequisites

- Node.js 18+ (recommended: 20 LTS or 22 LTS)
- npm 9+

## Installation

```bash
cd backend
npm install
```

## Environment Setup

Copy `.env.example` to `.env` and adjust values as needed:

```bash
cp .env.example .env
```

Key environment variables:

```env
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:5173
```

> **Note:** The existing React frontend in `frontend/vite.config.ts` runs on port `3001`. Set `FRONTEND_URL=http://localhost:3001` in your local `.env` when connecting to it.

## Available Scripts

- **Start development server (hot reload):**
  ```bash
  npm run dev
  ```
- **Type-check TypeScript:**
  ```bash
  npm run typecheck
  ```
- **Run tests (single run):**
  ```bash
  npm test
  ```
- **Run tests (watch mode):**
  ```bash
  npm run test:watch
  ```
- **Build for production:**
  ```bash
  npm run build
  ```
- **Start production build:**
  ```bash
  npm start
  ```

## Health Endpoint

- **URL:** `http://localhost:5000/api/v1/health`
- **Method:** `GET`
- **Response:**
  ```json
  {
    "success": true,
    "message": "eLand backend is running",
    "data": {
      "application": "eLand",
      "status": "healthy",
      "timestamp": "2026-01-01T00:00:00.000Z"
    }
  }
  ```

## Existing Legacy JavaScript Files

Existing JavaScript backend files (`.js`) in `backend/src/` and `backend/tests/` have been preserved untouched so no prior project configuration or auth/database code was deleted. The Module 1 TypeScript setup compiles and type-checks only `src/**/*.ts` and runs `tests/**/*.test.ts` via Vitest.
