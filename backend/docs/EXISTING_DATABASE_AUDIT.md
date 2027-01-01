# Existing Database Audit

> **Status:** **Completed.** Live Supabase introspection, logical backup, controlled reset of legacy `public.users`, and Drizzle migration (`0000_init_eland_schema.sql`) have all been executed and verified against project host `db.cqejcmxvofxrmrbufxgc.supabase.co` (PostgreSQL 17.6).

## Live Inspection Findings (Pre-Reset)

- **Project host:** `db.cqejcmxvofxrmrbufxgc.supabase.co` (`postgres` database, port `5432`)
- **Existing `public` tables (1):** `users` (10 rows)
- **Existing foreign keys:** 0
- **Existing `public` enums:** 0
- **Installed extensions:** `pg_stat_statements@1.11`, `pgcrypto@1.3`, `plpgsql@1.0`, `supabase_vault@0.3.1`, `uuid-ossp@1.1`
- **Existing `drizzle.__drizzle_migrations`:** 1 prior row (`id=1`, `created_at=1789731017878`)

## Backup Verification

- **Backup location (outside Git):** `C:\Users\karan\Backend\eland-db-backups\eland_public_backup_2026-12-31T08-29-51-251Z.json`
- **Size:** 7,300 bytes
- **Verified contents:** All 10 rows of legacy `public.users`, constraints, indexes, and the existing `drizzle.__drizzle_migrations` record. *(Note: `pg_dump` was not installed locally, so a verified JSON logical backup was taken instead.)*

## Migration Execution

- Dropped obsolete `public.users` inside a transaction after confirming the backup and host reference.
- Left all Supabase-managed schemas (`auth`, `storage`, `realtime`, `extensions`) and PostgreSQL extensions untouched.
- Applied `backend/drizzle/0000_init_eland_schema.sql` via `npm run db:migrate`.

## 1. Repository Inspection Summary

Inspection of existing database-related files in `backend/`:

- `backend/drizzle.config.js` — Legacy Drizzle Kit config pointing to `./src/db/schema.js` and outputting to `./src/db/migrations`.
- `backend/src/config/database.js` — Legacy `postgres-js` client without SSL or PgBouncer `prepare: false` configuration.
- `backend/src/db/schema.js` — Defines a single table: `users`.
- `backend/src/db/migrate.js` — Manual SQL script creating/altering `users` directly without Drizzle migration tracking.

## 2. Existing Table Found in Repository

### `public.users` (legacy)

Columns defined in `backend/src/db/schema.js`:

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` | Primary key, `defaultRandom()` |
| `name` | `varchar(150)` | Not null |
| `email` | `varchar(255)` | Unique, not null |
| `mobile` | `varchar(15)` | Unique, nullable after `migrate.js` |
| `aadhaar_hash` | `varchar(64)` | Unique, nullable |
| `password_hash` | `varchar(255)` | Nullable (due to `google_id` OAuth placeholder) |
| `google_id` | `varchar(255)` | Nullable |
| `auth_provider` | `varchar(50)` | Default `'local'` |
| `role` | `varchar(30)` | Unconstrained string, default `'CITIZEN'` |
| `created_at` | `timestamp` | Without timezone |
| `updated_at` | `timestamp` | Without timezone |

## 3. Existing Relationships

None. Only the single `users` table is defined in the repository.

## 4. Schema Problems Identified

1. **No timezone on timestamps:** Uses `timestamp` instead of `timestamptz`.
2. **Unconstrained `role`:** Uses `varchar(30)` instead of a PostgreSQL enum (`user_role`).
3. **Missing account lifecycle & verification fields:** No `status` enum (`ACTIVE`/`INACTIVE`/`BLOCKED`) or `email_verified_at`.
4. **Mixed identity concerns:** Stores `aadhaar_hash`, `google_id`, and `auth_provider` directly on `users` instead of separating citizen profiles and supporting custom JWT auth cleanly.
5. **No refresh/verification/reset token tables:** Cannot support refresh-token rotation, email verification, or password resets.
6. **No land-registry domain tables:** Missing locations, SRO offices, properties, ownership history, subdivisions, transfers, documents, deeds, appointments, withdrawals, digital signatures, blockchain transactions, mutations, notifications, and audit logs.
7. **Unversioned migrations:** `src/db/migrate.js` runs ad-hoc DDL instead of tracked Drizzle migrations.
8. **Missing Supabase pooling/SSL config:** Legacy `src/config/database.js` lacks explicit SSL and `prepare: false`.

## 5. Reuse vs. Replacement Plan

| Object | Action | Reason |
| --- | --- | --- |
| `public.users` (legacy) | **Replace** | Incompatible column names (`name`, `mobile`), missing `status`/`email_verified_at`, unconstrained `role`, non-timezone timestamps, contains legacy `google_id`/`aadhaar_hash` columns. |
| Supabase-managed schemas (`auth`, `storage`, `realtime`, `extensions`, etc.) | **Preserve** | Platform-managed; never drop or modify. |
| PostgreSQL extensions (e.g., `pgcrypto`) | **Preserve** | Required for `gen_random_uuid()`. |

## 6. Proposed Final Database Structure

31 normalized `public` schema tables defined in `backend/src/db/schema/` and captured in `backend/drizzle/0000_init_eland_schema.sql` (see `docs/DATABASE_SCHEMA.md` for full details).

## 7. Required Steps Once `DATABASE_URL` Is Configured

1. Add `DATABASE_URL` (and optionally `DIRECT_URL`) to `backend/.env` (never commit `.env`).
2. Verify the host and project reference point to the intended development Supabase project (do **not** print credentials).
3. Inspect live tables, constraints, enums, extensions, and migration history in the `public` schema.
4. Create and verify a full PostgreSQL backup outside Git (e.g., `pg_dump --format=custom --no-owner --no-acl "$DIRECT_URL" -f ../backups/eland_pre_m2_<timestamp>.dump`).
5. Only after verifying the backup, drop obsolete application objects in `public` (leaving Supabase-managed schemas untouched) and apply `npm run db:migrate`.
6. Verify all 31 tables, enums, indexes, foreign keys, `GET /api/v1/health`, and `GET /api/v1/health/db`.
