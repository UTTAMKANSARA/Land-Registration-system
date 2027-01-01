CREATE TYPE "public"."appointment_slot_status" AS ENUM('AVAILABLE', 'FULL', 'BLOCKED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."appointment_status" AS ENUM('BOOKED', 'CANCELLED', 'RESCHEDULED', 'COMPLETED', 'NO_SHOW');--> statement-breakpoint
CREATE TYPE "public"."area_unit" AS ENUM('SQ_METRE', 'SQ_FEET', 'ACRE', 'HECTARE', 'BIGHA', 'KATHA', 'DHUR');--> statement-breakpoint
CREATE TYPE "public"."blockchain_transaction_status" AS ENUM('PENDING', 'SUBMITTED', 'CONFIRMED', 'FAILED');--> statement-breakpoint
CREATE TYPE "public"."blockchain_transaction_type" AS ENUM('PROPERTY_REGISTRATION', 'TRANSFER_COMPLETION', 'SUBDIVISION', 'MUTATION');--> statement-breakpoint
CREATE TYPE "public"."deed_status" AS ENUM('DRAFT', 'GENERATED', 'SIGNED', 'REGISTERED', 'SUPERSEDED', 'REVOKED');--> statement-breakpoint
CREATE TYPE "public"."document_type" AS ENUM('IDENTITY_PROOF', 'OWNERSHIP_DEED', 'LAND_RECORD', 'TAX_RECEIPT', 'ENCUMBRANCE_CERTIFICATE', 'SURVEY_MAP', 'WITNESS_ID_PROOF', 'DRAFT_DEED', 'FINAL_DEED', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."document_verification_status" AS ENUM('PENDING', 'VERIFIED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."land_type" AS ENUM('RESIDENTIAL', 'COMMERCIAL', 'AGRICULTURAL', 'INDUSTRIAL', 'MIXED_USE', 'GOVERNMENT');--> statement-breakpoint
CREATE TYPE "public"."mutation_status" AS ENUM('PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED');--> statement-breakpoint
CREATE TYPE "public"."notification_type" AS ENUM('INFO', 'ACTION_REQUIRED', 'TRANSFER_UPDATE', 'APPOINTMENT_UPDATE', 'WITHDRAWAL_UPDATE', 'SYSTEM');--> statement-breakpoint
CREATE TYPE "public"."ownership_event_type" AS ENUM('INITIAL_REGISTRATION', 'FULL_TRANSFER', 'PARTIAL_TRANSFER', 'SUBDIVISION_SPLIT', 'CORRECTION');--> statement-breakpoint
CREATE TYPE "public"."party_type" AS ENUM('SELLER', 'BUYER');--> statement-breakpoint
CREATE TYPE "public"."property_status" AS ENUM('ACTIVE', 'SUBDIVIDED', 'INACTIVE', 'DISPUTED');--> statement-breakpoint
CREATE TYPE "public"."property_verification_status" AS ENUM('PENDING', 'VERIFIED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."sale_type" AS ENUM('FULL', 'PARTIAL');--> statement-breakpoint
CREATE TYPE "public"."signature_status" AS ENUM('PENDING', 'SIGNED', 'FAILED', 'REVOKED');--> statement-breakpoint
CREATE TYPE "public"."sro_office_status" AS ENUM('ACTIVE', 'INACTIVE');--> statement-breakpoint
CREATE TYPE "public"."storage_provider" AS ENUM('IPFS', 'PRIVATE_STORAGE', 'LOCAL');--> statement-breakpoint
CREATE TYPE "public"."subdivision_status" AS ENUM('PENDING', 'COMPLETED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."transfer_status" AS ENUM('DRAFT', 'SUBMITTED', 'APPOINTMENT_BOOKED', 'UNDER_VERIFICATION', 'CORRECTION_REQUIRED', 'APPROVED', 'REJECTED', 'DEED_GENERATED', 'SIGNED', 'BLOCKCHAIN_PENDING', 'BLOCKCHAIN_CONFIRMED', 'MUTATION_PENDING', 'COMPLETED', 'CANCELLED', 'WITHDRAWAL_REQUESTED', 'WITHDRAWN');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('CITIZEN', 'SRO', 'ADMIN');--> statement-breakpoint
CREATE TYPE "public"."user_status" AS ENUM('ACTIVE', 'INACTIVE', 'BLOCKED');--> statement-breakpoint
CREATE TYPE "public"."verification_status" AS ENUM('PENDING', 'VERIFIED', 'CORRECTION_REQUIRED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."verification_type" AS ENUM('IDENTITY', 'OWNERSHIP', 'DOCUMENT', 'PROPERTY', 'WITNESS', 'FINAL_APPROVAL');--> statement-breakpoint
CREATE TYPE "public"."withdrawal_reason" AS ENUM('BUYER_BACKED_OUT', 'SELLER_CHANGED_MIND', 'DOCUMENT_ISSUES', 'PRICE_OR_TERMS_DISPUTE', 'DUPLICATE_APPLICATION', 'PERSONAL_REASONS', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."withdrawal_status" AS ENUM('REQUESTED', 'APPROVED', 'REJECTED', 'COMPLETED');--> statement-breakpoint
CREATE TABLE "districts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(120) NOT NULL,
	"state" varchar(100) NOT NULL,
	"district_code" varchar(30) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sro_offices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"office_code" varchar(40) NOT NULL,
	"office_name" varchar(180) NOT NULL,
	"district_id" uuid NOT NULL,
	"address" text NOT NULL,
	"contact_number" varchar(20) NOT NULL,
	"status" "sro_office_status" DEFAULT 'ACTIVE' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tehsils" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"district_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"tehsil_code" varchar(30) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "villages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tehsil_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"village_code" varchar(30) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "citizen_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"date_of_birth" date,
	"address" text NOT NULL,
	"district_id" uuid NOT NULL,
	"mock_aadhaar_number" varchar(20),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_verification_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" varchar(128) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "password_reset_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" varchar(128) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "refresh_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" varchar(128) NOT NULL,
	"token_family_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"replaced_by_token_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "sro_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"employee_code" varchar(50) NOT NULL,
	"designation" varchar(120) NOT NULL,
	"office_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"full_name" varchar(150) NOT NULL,
	"email" varchar(255) NOT NULL,
	"phone" varchar(20),
	"password_hash" varchar(255) NOT NULL,
	"role" "user_role" DEFAULT 'CITIZEN' NOT NULL,
	"status" "user_status" DEFAULT 'ACTIVE' NOT NULL,
	"email_verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "properties" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"property_code" varchar(60) NOT NULL,
	"survey_number" varchar(80) NOT NULL,
	"district_id" uuid NOT NULL,
	"tehsil_id" uuid NOT NULL,
	"village_id" uuid NOT NULL,
	"address" text NOT NULL,
	"total_area" numeric(18, 4) NOT NULL,
	"area_unit" "area_unit" DEFAULT 'SQ_METRE' NOT NULL,
	"land_type" "land_type" NOT NULL,
	"latitude" numeric(10, 7),
	"longitude" numeric(10, 7),
	"parent_property_id" uuid,
	"status" "property_status" DEFAULT 'ACTIVE' NOT NULL,
	"verification_status" "property_verification_status" DEFAULT 'PENDING' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "properties_total_area_positive_chk" CHECK ("properties"."total_area" > 0)
);
--> statement-breakpoint
CREATE TABLE "property_ownership" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"property_id" uuid NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"owned_area" numeric(18, 4) NOT NULL,
	"ownership_percentage" numeric(7, 4) NOT NULL,
	"valid_from" timestamp with time zone DEFAULT now() NOT NULL,
	"valid_to" timestamp with time zone,
	"is_current_owner" boolean DEFAULT true NOT NULL,
	"source_transfer_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "property_ownership_owned_area_positive_chk" CHECK ("property_ownership"."owned_area" > 0),
	CONSTRAINT "property_ownership_percentage_range_chk" CHECK ("property_ownership"."ownership_percentage" > 0 AND "property_ownership"."ownership_percentage" <= 100)
);
--> statement-breakpoint
CREATE TABLE "subdivisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"parent_property_id" uuid NOT NULL,
	"child_property_id" uuid NOT NULL,
	"subdivision_code" varchar(60) NOT NULL,
	"subdivision_area" numeric(18, 4) NOT NULL,
	"status" "subdivision_status" DEFAULT 'PENDING' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subdivisions_area_positive_chk" CHECK ("subdivisions"."subdivision_area" > 0),
	CONSTRAINT "subdivisions_no_self_ref_chk" CHECK ("subdivisions"."parent_property_id" <> "subdivisions"."child_property_id")
);
--> statement-breakpoint
CREATE TABLE "transfer_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_number" varchar(60) NOT NULL,
	"property_id" uuid NOT NULL,
	"seller_user_id" uuid NOT NULL,
	"sale_area" numeric(18, 4) NOT NULL,
	"sale_type" "sale_type" NOT NULL,
	"status" "transfer_status" DEFAULT 'DRAFT' NOT NULL,
	"submitted_at" timestamp with time zone,
	"withdrawn_at" timestamp with time zone,
	"withdrawal_reason" "withdrawal_reason",
	"withdrawn_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transfer_applications_sale_area_positive_chk" CHECK ("transfer_applications"."sale_area" > 0)
);
--> statement-breakpoint
CREATE TABLE "transfer_parties" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transfer_id" uuid NOT NULL,
	"user_id" uuid,
	"party_type" "party_type" NOT NULL,
	"full_name" varchar(150) NOT NULL,
	"phone" varchar(20) NOT NULL,
	"email" varchar(255),
	"address" text NOT NULL,
	"identity_reference" varchar(100),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "withdrawal_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transfer_id" uuid NOT NULL,
	"requested_by" uuid NOT NULL,
	"reason" "withdrawal_reason" NOT NULL,
	"remarks" text,
	"status" "withdrawal_status" DEFAULT 'REQUESTED' NOT NULL,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "witnesses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transfer_id" uuid NOT NULL,
	"full_name" varchar(150) NOT NULL,
	"phone" varchar(20) NOT NULL,
	"address" text NOT NULL,
	"identity_reference" varchar(100),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transfer_id" uuid,
	"uploaded_by" uuid NOT NULL,
	"document_type" "document_type" NOT NULL,
	"storage_provider" "storage_provider" NOT NULL,
	"storage_reference" varchar(500) NOT NULL,
	"file_name" varchar(255) NOT NULL,
	"mime_type" varchar(120) NOT NULL,
	"file_size" bigint NOT NULL,
	"sha256_hash" varchar(64) NOT NULL,
	"verification_status" "document_verification_status" DEFAULT 'PENDING' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documents_file_size_positive_chk" CHECK ("documents"."file_size" > 0)
);
--> statement-breakpoint
CREATE TABLE "draft_deeds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transfer_id" uuid NOT NULL,
	"document_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" "deed_status" DEFAULT 'DRAFT' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "draft_deeds_version_positive_chk" CHECK ("draft_deeds"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "registry_deeds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transfer_id" uuid NOT NULL,
	"document_id" uuid NOT NULL,
	"deed_number" varchar(80) NOT NULL,
	"final_hash" varchar(64) NOT NULL,
	"registered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" "deed_status" DEFAULT 'REGISTERED' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "application_verification_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transfer_id" uuid NOT NULL,
	"changed_by" uuid NOT NULL,
	"previous_status" "transfer_status",
	"new_status" "transfer_status" NOT NULL,
	"remarks" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "appointment_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"appointment_id" uuid NOT NULL,
	"previous_status" "appointment_status",
	"new_status" "appointment_status" NOT NULL,
	"changed_by" uuid NOT NULL,
	"remarks" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "appointment_slots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"office_id" uuid NOT NULL,
	"sro_user_id" uuid,
	"slot_date" date NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"capacity" integer DEFAULT 1 NOT NULL,
	"booked_count" integer DEFAULT 0 NOT NULL,
	"status" "appointment_slot_status" DEFAULT 'AVAILABLE' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "appointment_slots_capacity_positive_chk" CHECK ("appointment_slots"."capacity" > 0),
	CONSTRAINT "appointment_slots_booked_range_chk" CHECK ("appointment_slots"."booked_count" >= 0 AND "appointment_slots"."booked_count" <= "appointment_slots"."capacity"),
	CONSTRAINT "appointment_slots_time_order_chk" CHECK ("appointment_slots"."end_time" > "appointment_slots"."start_time")
);
--> statement-breakpoint
CREATE TABLE "appointments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transfer_id" uuid NOT NULL,
	"slot_id" uuid NOT NULL,
	"booked_by" uuid NOT NULL,
	"status" "appointment_status" DEFAULT 'BOOKED' NOT NULL,
	"booking_reference" varchar(60) NOT NULL,
	"rescheduled_from_id" uuid,
	"cancelled_at" timestamp with time zone,
	"cancelled_by" uuid,
	"cancellation_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "verification_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transfer_id" uuid NOT NULL,
	"verified_by" uuid NOT NULL,
	"verification_type" "verification_type" NOT NULL,
	"status" "verification_status" DEFAULT 'PENDING' NOT NULL,
	"remarks" text,
	"verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "blockchain_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transfer_id" uuid NOT NULL,
	"network_name" varchar(100) NOT NULL,
	"channel_name" varchar(100) NOT NULL,
	"chaincode_name" varchar(100) NOT NULL,
	"transaction_id" varchar(128) NOT NULL,
	"document_hash" varchar(64) NOT NULL,
	"transaction_type" "blockchain_transaction_type" NOT NULL,
	"status" "blockchain_transaction_status" DEFAULT 'PENDING' NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"confirmed_at" timestamp with time zone,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "digital_signatures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transfer_id" uuid NOT NULL,
	"signer_user_id" uuid,
	"signer_name" varchar(150) NOT NULL,
	"signature_provider" varchar(80) NOT NULL,
	"signature_reference" varchar(255) NOT NULL,
	"document_hash" varchar(64) NOT NULL,
	"status" "signature_status" DEFAULT 'PENDING' NOT NULL,
	"signed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mutation_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transfer_id" uuid NOT NULL,
	"property_id" uuid NOT NULL,
	"status" "mutation_status" DEFAULT 'PENDING' NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"remarks" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ownership_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"property_id" uuid NOT NULL,
	"previous_owner_id" uuid,
	"new_owner_id" uuid,
	"transfer_id" uuid,
	"previous_area" numeric(18, 4),
	"new_area" numeric(18, 4) NOT NULL,
	"event_type" "ownership_event_type" NOT NULL,
	"blockchain_transaction_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_user_id" uuid,
	"action" varchar(120) NOT NULL,
	"entity_type" varchar(80) NOT NULL,
	"entity_id" uuid,
	"old_values" jsonb,
	"new_values" jsonb,
	"ip_address" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" varchar(180) NOT NULL,
	"message" text NOT NULL,
	"notification_type" "notification_type" DEFAULT 'INFO' NOT NULL,
	"is_read" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sro_offices" ADD CONSTRAINT "sro_offices_district_id_districts_id_fk" FOREIGN KEY ("district_id") REFERENCES "public"."districts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tehsils" ADD CONSTRAINT "tehsils_district_id_districts_id_fk" FOREIGN KEY ("district_id") REFERENCES "public"."districts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "villages" ADD CONSTRAINT "villages_tehsil_id_tehsils_id_fk" FOREIGN KEY ("tehsil_id") REFERENCES "public"."tehsils"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "citizen_profiles" ADD CONSTRAINT "citizen_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "citizen_profiles" ADD CONSTRAINT "citizen_profiles_district_id_districts_id_fk" FOREIGN KEY ("district_id") REFERENCES "public"."districts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_verification_tokens" ADD CONSTRAINT "email_verification_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_replaced_by_token_id_refresh_tokens_id_fk" FOREIGN KEY ("replaced_by_token_id") REFERENCES "public"."refresh_tokens"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sro_profiles" ADD CONSTRAINT "sro_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sro_profiles" ADD CONSTRAINT "sro_profiles_office_id_sro_offices_id_fk" FOREIGN KEY ("office_id") REFERENCES "public"."sro_offices"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_district_id_districts_id_fk" FOREIGN KEY ("district_id") REFERENCES "public"."districts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_tehsil_id_tehsils_id_fk" FOREIGN KEY ("tehsil_id") REFERENCES "public"."tehsils"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_village_id_villages_id_fk" FOREIGN KEY ("village_id") REFERENCES "public"."villages"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_parent_property_id_properties_id_fk" FOREIGN KEY ("parent_property_id") REFERENCES "public"."properties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_ownership" ADD CONSTRAINT "property_ownership_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_ownership" ADD CONSTRAINT "property_ownership_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_ownership" ADD CONSTRAINT "property_ownership_source_transfer_id_transfer_applications_id_fk" FOREIGN KEY ("source_transfer_id") REFERENCES "public"."transfer_applications"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subdivisions" ADD CONSTRAINT "subdivisions_parent_property_id_properties_id_fk" FOREIGN KEY ("parent_property_id") REFERENCES "public"."properties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subdivisions" ADD CONSTRAINT "subdivisions_child_property_id_properties_id_fk" FOREIGN KEY ("child_property_id") REFERENCES "public"."properties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_applications" ADD CONSTRAINT "transfer_applications_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_applications" ADD CONSTRAINT "transfer_applications_seller_user_id_users_id_fk" FOREIGN KEY ("seller_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_applications" ADD CONSTRAINT "transfer_applications_withdrawn_by_users_id_fk" FOREIGN KEY ("withdrawn_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_parties" ADD CONSTRAINT "transfer_parties_transfer_id_transfer_applications_id_fk" FOREIGN KEY ("transfer_id") REFERENCES "public"."transfer_applications"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_parties" ADD CONSTRAINT "transfer_parties_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "withdrawal_requests" ADD CONSTRAINT "withdrawal_requests_transfer_id_transfer_applications_id_fk" FOREIGN KEY ("transfer_id") REFERENCES "public"."transfer_applications"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "withdrawal_requests" ADD CONSTRAINT "withdrawal_requests_requested_by_users_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "withdrawal_requests" ADD CONSTRAINT "withdrawal_requests_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "witnesses" ADD CONSTRAINT "witnesses_transfer_id_transfer_applications_id_fk" FOREIGN KEY ("transfer_id") REFERENCES "public"."transfer_applications"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_transfer_id_transfer_applications_id_fk" FOREIGN KEY ("transfer_id") REFERENCES "public"."transfer_applications"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "draft_deeds" ADD CONSTRAINT "draft_deeds_transfer_id_transfer_applications_id_fk" FOREIGN KEY ("transfer_id") REFERENCES "public"."transfer_applications"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "draft_deeds" ADD CONSTRAINT "draft_deeds_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registry_deeds" ADD CONSTRAINT "registry_deeds_transfer_id_transfer_applications_id_fk" FOREIGN KEY ("transfer_id") REFERENCES "public"."transfer_applications"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registry_deeds" ADD CONSTRAINT "registry_deeds_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "application_verification_history" ADD CONSTRAINT "application_verification_history_transfer_id_transfer_applications_id_fk" FOREIGN KEY ("transfer_id") REFERENCES "public"."transfer_applications"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "application_verification_history" ADD CONSTRAINT "application_verification_history_changed_by_users_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointment_history" ADD CONSTRAINT "appointment_history_appointment_id_appointments_id_fk" FOREIGN KEY ("appointment_id") REFERENCES "public"."appointments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointment_history" ADD CONSTRAINT "appointment_history_changed_by_users_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointment_slots" ADD CONSTRAINT "appointment_slots_office_id_sro_offices_id_fk" FOREIGN KEY ("office_id") REFERENCES "public"."sro_offices"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointment_slots" ADD CONSTRAINT "appointment_slots_sro_user_id_users_id_fk" FOREIGN KEY ("sro_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_transfer_id_transfer_applications_id_fk" FOREIGN KEY ("transfer_id") REFERENCES "public"."transfer_applications"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_slot_id_appointment_slots_id_fk" FOREIGN KEY ("slot_id") REFERENCES "public"."appointment_slots"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_booked_by_users_id_fk" FOREIGN KEY ("booked_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_rescheduled_from_id_appointments_id_fk" FOREIGN KEY ("rescheduled_from_id") REFERENCES "public"."appointments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_cancelled_by_users_id_fk" FOREIGN KEY ("cancelled_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verification_records" ADD CONSTRAINT "verification_records_transfer_id_transfer_applications_id_fk" FOREIGN KEY ("transfer_id") REFERENCES "public"."transfer_applications"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verification_records" ADD CONSTRAINT "verification_records_verified_by_users_id_fk" FOREIGN KEY ("verified_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blockchain_transactions" ADD CONSTRAINT "blockchain_transactions_transfer_id_transfer_applications_id_fk" FOREIGN KEY ("transfer_id") REFERENCES "public"."transfer_applications"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "digital_signatures" ADD CONSTRAINT "digital_signatures_transfer_id_transfer_applications_id_fk" FOREIGN KEY ("transfer_id") REFERENCES "public"."transfer_applications"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "digital_signatures" ADD CONSTRAINT "digital_signatures_signer_user_id_users_id_fk" FOREIGN KEY ("signer_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mutation_requests" ADD CONSTRAINT "mutation_requests_transfer_id_transfer_applications_id_fk" FOREIGN KEY ("transfer_id") REFERENCES "public"."transfer_applications"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mutation_requests" ADD CONSTRAINT "mutation_requests_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ownership_history" ADD CONSTRAINT "ownership_history_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ownership_history" ADD CONSTRAINT "ownership_history_previous_owner_id_users_id_fk" FOREIGN KEY ("previous_owner_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ownership_history" ADD CONSTRAINT "ownership_history_new_owner_id_users_id_fk" FOREIGN KEY ("new_owner_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ownership_history" ADD CONSTRAINT "ownership_history_transfer_id_transfer_applications_id_fk" FOREIGN KEY ("transfer_id") REFERENCES "public"."transfer_applications"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ownership_history" ADD CONSTRAINT "ownership_history_blockchain_transaction_id_blockchain_transactions_id_fk" FOREIGN KEY ("blockchain_transaction_id") REFERENCES "public"."blockchain_transactions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "districts_district_code_uidx" ON "districts" USING btree ("district_code");--> statement-breakpoint
CREATE INDEX "districts_state_idx" ON "districts" USING btree ("state");--> statement-breakpoint
CREATE UNIQUE INDEX "sro_offices_office_code_uidx" ON "sro_offices" USING btree ("office_code");--> statement-breakpoint
CREATE INDEX "sro_offices_district_id_idx" ON "sro_offices" USING btree ("district_id");--> statement-breakpoint
CREATE INDEX "sro_offices_status_idx" ON "sro_offices" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "tehsils_tehsil_code_uidx" ON "tehsils" USING btree ("tehsil_code");--> statement-breakpoint
CREATE INDEX "tehsils_district_id_idx" ON "tehsils" USING btree ("district_id");--> statement-breakpoint
CREATE UNIQUE INDEX "villages_village_code_uidx" ON "villages" USING btree ("village_code");--> statement-breakpoint
CREATE INDEX "villages_tehsil_id_idx" ON "villages" USING btree ("tehsil_id");--> statement-breakpoint
CREATE UNIQUE INDEX "citizen_profiles_user_id_uidx" ON "citizen_profiles" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "citizen_profiles_district_id_idx" ON "citizen_profiles" USING btree ("district_id");--> statement-breakpoint
CREATE UNIQUE INDEX "email_verification_tokens_hash_uidx" ON "email_verification_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "email_verification_tokens_user_id_idx" ON "email_verification_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "password_reset_tokens_hash_uidx" ON "password_reset_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "password_reset_tokens_user_id_idx" ON "password_reset_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "refresh_tokens_token_hash_uidx" ON "refresh_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "refresh_tokens_family_id_idx" ON "refresh_tokens" USING btree ("token_family_id");--> statement-breakpoint
CREATE INDEX "refresh_tokens_expires_at_idx" ON "refresh_tokens" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "sro_profiles_user_id_uidx" ON "sro_profiles" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sro_profiles_employee_code_uidx" ON "sro_profiles" USING btree ("employee_code");--> statement-breakpoint
CREATE INDEX "sro_profiles_office_id_idx" ON "sro_profiles" USING btree ("office_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_uidx" ON "users" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "users_phone_uidx" ON "users" USING btree ("phone");--> statement-breakpoint
CREATE INDEX "users_role_idx" ON "users" USING btree ("role");--> statement-breakpoint
CREATE INDEX "users_status_idx" ON "users" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "properties_property_code_uidx" ON "properties" USING btree ("property_code");--> statement-breakpoint
CREATE INDEX "properties_survey_number_idx" ON "properties" USING btree ("survey_number");--> statement-breakpoint
CREATE INDEX "properties_location_idx" ON "properties" USING btree ("district_id","tehsil_id","village_id");--> statement-breakpoint
CREATE INDEX "properties_parent_property_id_idx" ON "properties" USING btree ("parent_property_id");--> statement-breakpoint
CREATE INDEX "properties_status_idx" ON "properties" USING btree ("status");--> statement-breakpoint
CREATE INDEX "properties_verification_status_idx" ON "properties" USING btree ("verification_status");--> statement-breakpoint
CREATE INDEX "property_ownership_property_id_idx" ON "property_ownership" USING btree ("property_id");--> statement-breakpoint
CREATE INDEX "property_ownership_owner_user_id_idx" ON "property_ownership" USING btree ("owner_user_id");--> statement-breakpoint
CREATE INDEX "property_ownership_current_idx" ON "property_ownership" USING btree ("property_id","is_current_owner");--> statement-breakpoint
CREATE INDEX "property_ownership_source_transfer_id_idx" ON "property_ownership" USING btree ("source_transfer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "subdivisions_code_uidx" ON "subdivisions" USING btree ("subdivision_code");--> statement-breakpoint
CREATE UNIQUE INDEX "subdivisions_parent_child_uidx" ON "subdivisions" USING btree ("parent_property_id","child_property_id");--> statement-breakpoint
CREATE INDEX "subdivisions_parent_property_id_idx" ON "subdivisions" USING btree ("parent_property_id");--> statement-breakpoint
CREATE INDEX "subdivisions_child_property_id_idx" ON "subdivisions" USING btree ("child_property_id");--> statement-breakpoint
CREATE UNIQUE INDEX "transfer_applications_number_uidx" ON "transfer_applications" USING btree ("application_number");--> statement-breakpoint
CREATE INDEX "transfer_applications_property_id_idx" ON "transfer_applications" USING btree ("property_id");--> statement-breakpoint
CREATE INDEX "transfer_applications_seller_user_id_idx" ON "transfer_applications" USING btree ("seller_user_id");--> statement-breakpoint
CREATE INDEX "transfer_applications_status_idx" ON "transfer_applications" USING btree ("status");--> statement-breakpoint
CREATE INDEX "transfer_parties_transfer_id_idx" ON "transfer_parties" USING btree ("transfer_id");--> statement-breakpoint
CREATE INDEX "transfer_parties_user_id_idx" ON "transfer_parties" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "transfer_parties_party_type_idx" ON "transfer_parties" USING btree ("transfer_id","party_type");--> statement-breakpoint
CREATE INDEX "withdrawal_requests_transfer_id_idx" ON "withdrawal_requests" USING btree ("transfer_id");--> statement-breakpoint
CREATE INDEX "withdrawal_requests_requested_by_idx" ON "withdrawal_requests" USING btree ("requested_by");--> statement-breakpoint
CREATE INDEX "withdrawal_requests_status_idx" ON "withdrawal_requests" USING btree ("status");--> statement-breakpoint
CREATE INDEX "witnesses_transfer_id_idx" ON "witnesses" USING btree ("transfer_id");--> statement-breakpoint
CREATE INDEX "documents_transfer_id_idx" ON "documents" USING btree ("transfer_id");--> statement-breakpoint
CREATE INDEX "documents_uploaded_by_idx" ON "documents" USING btree ("uploaded_by");--> statement-breakpoint
CREATE INDEX "documents_document_type_idx" ON "documents" USING btree ("document_type");--> statement-breakpoint
CREATE INDEX "documents_sha256_hash_idx" ON "documents" USING btree ("sha256_hash");--> statement-breakpoint
CREATE INDEX "documents_verification_status_idx" ON "documents" USING btree ("verification_status");--> statement-breakpoint
CREATE UNIQUE INDEX "draft_deeds_transfer_version_uidx" ON "draft_deeds" USING btree ("transfer_id","version");--> statement-breakpoint
CREATE INDEX "draft_deeds_document_id_idx" ON "draft_deeds" USING btree ("document_id");--> statement-breakpoint
CREATE UNIQUE INDEX "registry_deeds_transfer_id_uidx" ON "registry_deeds" USING btree ("transfer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "registry_deeds_deed_number_uidx" ON "registry_deeds" USING btree ("deed_number");--> statement-breakpoint
CREATE INDEX "registry_deeds_document_id_idx" ON "registry_deeds" USING btree ("document_id");--> statement-breakpoint
CREATE INDEX "app_verification_history_transfer_id_idx" ON "application_verification_history" USING btree ("transfer_id");--> statement-breakpoint
CREATE INDEX "app_verification_history_changed_by_idx" ON "application_verification_history" USING btree ("changed_by");--> statement-breakpoint
CREATE INDEX "appointment_history_appointment_id_idx" ON "appointment_history" USING btree ("appointment_id");--> statement-breakpoint
CREATE INDEX "appointment_history_changed_by_idx" ON "appointment_history" USING btree ("changed_by");--> statement-breakpoint
CREATE UNIQUE INDEX "appointment_slots_office_date_time_uidx" ON "appointment_slots" USING btree ("office_id","slot_date","start_time","end_time");--> statement-breakpoint
CREATE INDEX "appointment_slots_office_date_idx" ON "appointment_slots" USING btree ("office_id","slot_date");--> statement-breakpoint
CREATE INDEX "appointment_slots_sro_user_id_idx" ON "appointment_slots" USING btree ("sro_user_id");--> statement-breakpoint
CREATE INDEX "appointment_slots_status_idx" ON "appointment_slots" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "appointments_booking_reference_uidx" ON "appointments" USING btree ("booking_reference");--> statement-breakpoint
CREATE INDEX "appointments_transfer_id_idx" ON "appointments" USING btree ("transfer_id");--> statement-breakpoint
CREATE INDEX "appointments_slot_id_idx" ON "appointments" USING btree ("slot_id");--> statement-breakpoint
CREATE INDEX "appointments_booked_by_idx" ON "appointments" USING btree ("booked_by");--> statement-breakpoint
CREATE INDEX "appointments_status_idx" ON "appointments" USING btree ("status");--> statement-breakpoint
CREATE INDEX "appointments_rescheduled_from_id_idx" ON "appointments" USING btree ("rescheduled_from_id");--> statement-breakpoint
CREATE INDEX "verification_records_transfer_id_idx" ON "verification_records" USING btree ("transfer_id");--> statement-breakpoint
CREATE INDEX "verification_records_verified_by_idx" ON "verification_records" USING btree ("verified_by");--> statement-breakpoint
CREATE INDEX "verification_records_status_idx" ON "verification_records" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "blockchain_transactions_tx_id_uidx" ON "blockchain_transactions" USING btree ("transaction_id");--> statement-breakpoint
CREATE INDEX "blockchain_transactions_transfer_id_idx" ON "blockchain_transactions" USING btree ("transfer_id");--> statement-breakpoint
CREATE INDEX "blockchain_transactions_status_idx" ON "blockchain_transactions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "digital_signatures_transfer_id_idx" ON "digital_signatures" USING btree ("transfer_id");--> statement-breakpoint
CREATE INDEX "digital_signatures_signer_user_id_idx" ON "digital_signatures" USING btree ("signer_user_id");--> statement-breakpoint
CREATE INDEX "digital_signatures_status_idx" ON "digital_signatures" USING btree ("status");--> statement-breakpoint
CREATE INDEX "mutation_requests_transfer_id_idx" ON "mutation_requests" USING btree ("transfer_id");--> statement-breakpoint
CREATE INDEX "mutation_requests_property_id_idx" ON "mutation_requests" USING btree ("property_id");--> statement-breakpoint
CREATE INDEX "mutation_requests_status_idx" ON "mutation_requests" USING btree ("status");--> statement-breakpoint
CREATE INDEX "ownership_history_property_id_idx" ON "ownership_history" USING btree ("property_id");--> statement-breakpoint
CREATE INDEX "ownership_history_previous_owner_id_idx" ON "ownership_history" USING btree ("previous_owner_id");--> statement-breakpoint
CREATE INDEX "ownership_history_new_owner_id_idx" ON "ownership_history" USING btree ("new_owner_id");--> statement-breakpoint
CREATE INDEX "ownership_history_transfer_id_idx" ON "ownership_history" USING btree ("transfer_id");--> statement-breakpoint
CREATE INDEX "ownership_history_blockchain_tx_id_idx" ON "ownership_history" USING btree ("blockchain_transaction_id");--> statement-breakpoint
CREATE INDEX "audit_logs_actor_user_id_idx" ON "audit_logs" USING btree ("actor_user_id");--> statement-breakpoint
CREATE INDEX "audit_logs_entity_idx" ON "audit_logs" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX "audit_logs_action_idx" ON "audit_logs" USING btree ("action");--> statement-breakpoint
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "notifications_user_id_idx" ON "notifications" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "notifications_user_read_idx" ON "notifications" USING btree ("user_id","is_read");