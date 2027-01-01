# eLand Database Schema Reference

All tables live in the PostgreSQL `public` schema, use `snake_case` naming, UUID primary keys (`defaultRandom()`), `timestamptz` timestamps, and `numeric` for land areas and ownership percentages. No payment tables or Supabase `auth.users` references exist.

Total tables: **31** (defined across 9 modular schema files plus `enums.ts` under `backend/src/db/schema/`).

---

## Enums (`enums.ts`)

| Enum Name | Values |
| --- | --- |
| `user_role` | `CITIZEN`, `SRO`, `ADMIN` |
| `user_status` | `ACTIVE`, `INACTIVE`, `BLOCKED` |
| `sro_office_status` | `ACTIVE`, `INACTIVE` |
| `area_unit` | `SQ_METRE`, `SQ_FEET`, `ACRE`, `HECTARE`, `BIGHA`, `KATHA`, `DHUR` |
| `land_type` | `RESIDENTIAL`, `COMMERCIAL`, `AGRICULTURAL`, `INDUSTRIAL`, `MIXED_USE`, `GOVERNMENT` |
| `property_status` | `ACTIVE`, `SUBDIVIDED`, `INACTIVE`, `DISPUTED` |
| `property_verification_status` | `PENDING`, `VERIFIED`, `REJECTED` |
| `subdivision_status` | `PENDING`, `COMPLETED`, `CANCELLED` |
| `sale_type` | `FULL`, `PARTIAL` |
| `transfer_status` | `DRAFT`, `SUBMITTED`, `APPOINTMENT_BOOKED`, `UNDER_VERIFICATION`, `CORRECTION_REQUIRED`, `APPROVED`, `REJECTED`, `DEED_GENERATED`, `SIGNED`, `BLOCKCHAIN_PENDING`, `BLOCKCHAIN_CONFIRMED`, `MUTATION_PENDING`, `COMPLETED`, `CANCELLED`, `WITHDRAWAL_REQUESTED`, `WITHDRAWN` |
| `party_type` | `SELLER`, `BUYER` |
| `withdrawal_reason` | `BUYER_BACKED_OUT`, `SELLER_CHANGED_MIND`, `DOCUMENT_ISSUES`, `PRICE_OR_TERMS_DISPUTE`, `DUPLICATE_APPLICATION`, `PERSONAL_REASONS`, `OTHER` |
| `withdrawal_status` | `REQUESTED`, `APPROVED`, `REJECTED`, `COMPLETED` |
| `document_type` | `IDENTITY_PROOF`, `OWNERSHIP_DEED`, `LAND_RECORD`, `TAX_RECEIPT`, `ENCUMBRANCE_CERTIFICATE`, `SURVEY_MAP`, `WITNESS_ID_PROOF`, `DRAFT_DEED`, `FINAL_DEED`, `OTHER` |
| `storage_provider` | `IPFS`, `PRIVATE_STORAGE`, `LOCAL` |
| `document_verification_status` | `PENDING`, `VERIFIED`, `REJECTED` |
| `deed_status` | `DRAFT`, `GENERATED`, `SIGNED`, `REGISTERED`, `SUPERSEDED`, `REVOKED` |
| `appointment_slot_status` | `AVAILABLE`, `FULL`, `BLOCKED`, `CANCELLED` |
| `appointment_status` | `BOOKED`, `CANCELLED`, `RESCHEDULED`, `COMPLETED`, `NO_SHOW` |
| `verification_type` | `IDENTITY`, `OWNERSHIP`, `DOCUMENT`, `PROPERTY`, `WITNESS`, `FINAL_APPROVAL` |
| `verification_status` | `PENDING`, `VERIFIED`, `CORRECTION_REQUIRED`, `REJECTED` |
| `signature_status` | `PENDING`, `SIGNED`, `FAILED`, `REVOKED` |
| `blockchain_transaction_type` | `PROPERTY_REGISTRATION`, `TRANSFER_COMPLETION`, `SUBDIVISION`, `MUTATION` |
| `blockchain_transaction_status` | `PENDING`, `SUBMITTED`, `CONFIRMED`, `FAILED` |
| `mutation_status` | `PENDING`, `IN_PROGRESS`, `COMPLETED`, `FAILED` |
| `ownership_event_type` | `INITIAL_REGISTRATION`, `FULL_TRANSFER`, `PARTIAL_TRANSFER`, `SUBDIVISION_SPLIT`, `CORRECTION` |
| `notification_type` | `INFO`, `ACTION_REQUIRED`, `TRANSFER_UPDATE`, `APPOINTMENT_UPDATE`, `WITHDRAWAL_UPDATE`, `SYSTEM` |

---

## Tables by Module

### A. Locations & SRO Offices (`locations.schema.ts`)

1. **`districts`** — `id`, `name`, `state`, `district_code` (unique), `created_at`
2. **`tehsils`** — `id`, `district_id` (FK → `districts`), `name`, `tehsil_code` (unique), `created_at`
3. **`villages`** — `id`, `tehsil_id` (FK → `tehsils`), `name`, `village_code` (unique), `created_at`
4. **`sro_offices`** — `id`, `office_code` (unique), `office_name`, `district_id` (FK → `districts`), `address`, `contact_number`, `status`, `created_at`

### B. Users, Auth & Profiles (`users.schema.ts`)

5. **`users`** — `id`, `full_name`, `email` (unique), `phone` (nullable unique), `password_hash`, `role`, `status`, `email_verified_at`, `created_at`, `updated_at`
6. **`refresh_tokens`** — `id`, `user_id` (FK cascade → `users`), `token_hash` (unique), `token_family_id`, `expires_at`, `revoked_at`, `replaced_by_token_id` (self-FK), `created_at`, `last_used_at`
7. **`email_verification_tokens`** — `id`, `user_id` (FK cascade → `users`), `token_hash` (unique), `expires_at`, `used_at`, `created_at`
8. **`password_reset_tokens`** — `id`, `user_id` (FK cascade → `users`), `token_hash` (unique), `expires_at`, `used_at`, `created_at`
9. **`citizen_profiles`** — `id`, `user_id` (unique FK → `users`), `date_of_birth`, `address`, `district_id` (FK → `districts`), `mock_aadhaar_number` (demo only), `created_at`, `updated_at`
10. **`sro_profiles`** — `id`, `user_id` (unique FK → `users`), `employee_code` (unique), `designation`, `office_id` (FK → `sro_offices`), `created_at`, `updated_at`

### C. Properties & Subdivisions (`properties.schema.ts`)

11. **`properties`** — `id`, `property_code` (unique), `survey_number`, `district_id`, `tehsil_id`, `village_id`, `address`, `total_area` (`CHECK > 0`), `area_unit`, `land_type`, `latitude`, `longitude`, `parent_property_id` (nullable self-FK), `status`, `verification_status`, `created_at`, `updated_at`
    - Intentionally has **no** `owner_user_id`; ownership is tracked via `property_ownership`.
12. **`property_ownership`** — `id`, `property_id` (FK → `properties`), `owner_user_id` (FK → `users`), `owned_area` (`CHECK > 0`), `ownership_percentage` (`CHECK > 0 AND <= 100`), `valid_from`, `valid_to`, `is_current_owner`, `source_transfer_id` (nullable FK → `transfer_applications`), `created_at`
    - Supports **multiple current co-owners** per property (no unique constraint restricting one current owner).
13. **`subdivisions`** — `id`, `parent_property_id`, `child_property_id` (unique pair, `CHECK parent <> child`), `subdivision_code` (unique), `subdivision_area` (`CHECK > 0`), `status`, `created_at`

### D. Transfers, Parties, Witnesses & Withdrawals (`transfers.schema.ts`)

14. **`transfer_applications`** — `id`, `application_number` (unique), `property_id`, `seller_user_id`, `sale_area` (`CHECK > 0`), `sale_type`, `status`, `submitted_at`, `withdrawn_at`, `withdrawal_reason`, `withdrawn_by`, `created_at`, `updated_at`
15. **`transfer_parties`** — `id`, `transfer_id`, `user_id` (nullable — buyers may lack an account initially), `party_type`, `full_name`, `phone`, `email`, `address`, `identity_reference`, `created_at`
16. **`witnesses`** — `id`, `transfer_id`, `full_name`, `phone`, `address`, `identity_reference`, `created_at`
17. **`withdrawal_requests`** — `id`, `transfer_id`, `requested_by`, `reason`, `remarks`, `status`, `reviewed_by`, `reviewed_at`, `created_at`, `updated_at`

### E. Documents & Deeds (`documents.schema.ts`)

18. **`documents`** — metadata only (never binaries): `id`, `transfer_id` (nullable), `uploaded_by`, `document_type`, `other_document_name` (nullable `varchar(150)`; **required & non-blank when `document_type = 'OTHER'`, must be `NULL` otherwise** via `documents_other_name_chk`), `description` (nullable `text`), `storage_provider`, `storage_reference`, `file_name`, `mime_type`, `file_size` (`CHECK > 0`), `sha256_hash`, `verification_status`, `created_at`, `updated_at`
19. **`draft_deeds`** — `id`, `transfer_id`, `document_id`, `version` (unique per transfer, `CHECK > 0`), `generated_at`, `status`, `created_at`
20. **`registry_deeds`** — `id`, `transfer_id` (unique), `document_id`, `deed_number` (unique), `final_hash`, `registered_at`, `status`, `created_at`

### F. Appointments & Verification (`appointments.schema.ts`)

21. **`appointment_slots`** — `id`, `office_id`, `sro_user_id`, `slot_date`, `start_time`, `end_time` (`CHECK end_time > start_time`), `capacity` (`CHECK > 0`), `booked_count` (`CHECK >= 0 AND <= capacity`), `status`, `created_at` (unique per office/date/start/end)
22. **`appointments`** — `id`, `transfer_id`, `slot_id`, `booked_by`, `status`, `booking_reference` (unique), `rescheduled_from_id` (self-FK), `cancelled_at`, `cancelled_by`, `cancellation_reason`, `created_at`, `updated_at`
23. **`appointment_history`** — `id`, `appointment_id`, `previous_status`, `new_status`, `changed_by`, `remarks`, `created_at`
24. **`verification_records`** — `id`, `transfer_id`, `verified_by`, `verification_type`, `status`, `remarks`, `verified_at`, `created_at`
25. **`application_verification_history`** — `id`, `transfer_id`, `changed_by`, `previous_status`, `new_status`, `remarks`, `created_at`

### G. Digital Signatures & Blockchain (`blockchain.schema.ts`)

26. **`digital_signatures`** — `id`, `transfer_id`, `signer_user_id`, `signer_name`, `signature_provider`, `signature_reference`, `document_hash`, `status`, `signed_at`, `created_at`
27. **`blockchain_transactions`** — `id`, `transfer_id`, `network_name`, `channel_name`, `chaincode_name`, `transaction_id` (unique), `document_hash`, `transaction_type`, `status`, `submitted_at`, `confirmed_at`, `error_message`, `created_at`

### H. Mutation & Ownership History (`ownership.schema.ts`)

28. **`mutation_requests`** — `id`, `transfer_id`, `property_id`, `status`, `submitted_at`, `completed_at`, `remarks`, `created_at`
29. **`ownership_history`** — `id`, `property_id`, `previous_owner_id`, `new_owner_id`, `transfer_id`, `previous_area`, `new_area`, `event_type`, `blockchain_transaction_id`, `created_at`

### I. System Tables (`system.schema.ts`)

30. **`notifications`** — `id`, `user_id`, `title`, `message`, `notification_type`, `is_read`, `created_at`
31. **`audit_logs`** — `id`, `actor_user_id`, `action`, `entity_type`, `entity_id`, `old_values` (JSONB), `new_values` (JSONB), `ip_address`, `created_at`

---

## Backend Validation & Transactional Rules (Future Modules)

Database constraints enforce structural integrity; future service modules must enforce these rules inside database transactions:

1. **Area conservation on subdivision / partial transfer:** Validate `subdivision_area <= available parent area` and update parent remaining ownership without losing historical records (e.g., 5,000 m² − 2,000 m² = 3,000 m² retained).
2. **No double booking / overbooking:** Lock target `appointment_slots` row (`SELECT ... FOR UPDATE`), verify slot is in the future and `booked_count < capacity`, increment `booked_count`, insert `appointments` + `appointment_history`.
3. **Cancellation & rescheduling:** In a single transaction, release previous slot capacity (`booked_count - 1`), reserve the new slot on reschedule, set `rescheduled_from_id` / cancellation metadata, and append `appointment_history`.
4. **Transfer withdrawal rules:**
   - Never delete withdrawn applications, documents, audit logs, or history.
   - Disallow ordinary withdrawal after blockchain confirmation or completion.
   - Approved withdrawals cancel upcoming appointments and release slot capacity transactionally without changing property ownership.
5. **Blockchain confirmation gating:** Do not mark a transfer `COMPLETED` before Hyperledger Fabric transaction confirmation and ownership mutation succeed.
6. **Delete safety:** All registry and historical foreign keys use `ON DELETE RESTRICT`; only auth token tables (`refresh_tokens`, `email_verification_tokens`, `password_reset_tokens`), profiles, and `notifications` cascade on `users` deletion.
