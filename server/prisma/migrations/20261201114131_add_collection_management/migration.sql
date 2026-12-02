-- CreateEnum
CREATE TYPE "CollectionStatus" AS ENUM ('PENDING', 'APPROVED', 'SCHEDULED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'FAILED');

-- CreateEnum
CREATE TYPE "CollectionPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "CollectionRequestType" AS ENUM ('CUSTOMER_REQUEST', 'MUNICIPAL_SCHEDULED', 'PUBLIC_ON_DEMAND', 'EMERGENCY');

-- CreateTable
CREATE TABLE "collection_requests" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "request_number" VARCHAR(50) NOT NULL,
    "request_type" "CollectionRequestType" NOT NULL DEFAULT 'CUSTOMER_REQUEST',
    "status" "CollectionStatus" NOT NULL DEFAULT 'PENDING',
    "priority" "CollectionPriority" NOT NULL DEFAULT 'NORMAL',
    "customer_id" UUID,
    "customer_address_id" UUID,
    "service_area_id" UUID,
    "collection_location_id" UUID,
    "waste_category_id" UUID NOT NULL,
    "waste_type_id" UUID,
    "location_summary" VARCHAR(255) NOT NULL,
    "estimated_quantity" DOUBLE PRECISION,
    "estimated_unit" "MassUnit" NOT NULL DEFAULT 'KG',
    "actual_quantity" DOUBLE PRECISION,
    "actual_unit" "MassUnit",
    "actual_quantity_kg" DOUBLE PRECISION,
    "requested_date" TIMESTAMPTZ(3) NOT NULL,
    "scheduled_date" TIMESTAMPTZ(3),
    "scheduled_time_slot" VARCHAR(60),
    "assigned_team_name" VARCHAR(120),
    "assigned_driver_name" VARCHAR(120),
    "assigned_vehicle_plate" VARCHAR(50),
    "started_at" TIMESTAMPTZ(3),
    "completed_at" TIMESTAMPTZ(3),
    "cancelled_at" TIMESTAMPTZ(3),
    "cancellation_reason" TEXT,
    "failed_at" TIMESTAMPTZ(3),
    "failure_reason" TEXT,
    "notes" TEXT,
    "completion_notes" TEXT,
    "requested_by_id" UUID,
    "approved_by_id" UUID,
    "approved_at" TIMESTAMPTZ(3),
    "waste_record_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "collection_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collection_status_history" (
    "id" UUID NOT NULL,
    "collection_request_id" UUID NOT NULL,
    "from_status" "CollectionStatus",
    "to_status" "CollectionStatus" NOT NULL,
    "changed_by_id" UUID,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "collection_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "collection_requests_waste_record_id_key" ON "collection_requests"("waste_record_id");

-- CreateIndex
CREATE INDEX "collection_requests_organization_id_status_idx" ON "collection_requests"("organization_id", "status");

-- CreateIndex
CREATE INDEX "collection_requests_organization_id_scheduled_date_idx" ON "collection_requests"("organization_id", "scheduled_date");

-- CreateIndex
CREATE INDEX "collection_requests_organization_id_customer_id_idx" ON "collection_requests"("organization_id", "customer_id");

-- CreateIndex
CREATE UNIQUE INDEX "collection_requests_organization_id_request_number_key" ON "collection_requests"("organization_id", "request_number");

-- CreateIndex
CREATE INDEX "collection_status_history_collection_request_id_created_at_idx" ON "collection_status_history"("collection_request_id", "created_at");

-- AddForeignKey
ALTER TABLE "collection_requests" ADD CONSTRAINT "collection_requests_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_requests" ADD CONSTRAINT "collection_requests_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_requests" ADD CONSTRAINT "collection_requests_customer_address_id_fkey" FOREIGN KEY ("customer_address_id") REFERENCES "customer_addresses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_requests" ADD CONSTRAINT "collection_requests_service_area_id_fkey" FOREIGN KEY ("service_area_id") REFERENCES "service_areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_requests" ADD CONSTRAINT "collection_requests_collection_location_id_fkey" FOREIGN KEY ("collection_location_id") REFERENCES "collection_locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_requests" ADD CONSTRAINT "collection_requests_waste_category_id_fkey" FOREIGN KEY ("waste_category_id") REFERENCES "waste_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_requests" ADD CONSTRAINT "collection_requests_waste_type_id_fkey" FOREIGN KEY ("waste_type_id") REFERENCES "waste_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_requests" ADD CONSTRAINT "collection_requests_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_requests" ADD CONSTRAINT "collection_requests_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_requests" ADD CONSTRAINT "collection_requests_waste_record_id_fkey" FOREIGN KEY ("waste_record_id") REFERENCES "waste_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_status_history" ADD CONSTRAINT "collection_status_history_collection_request_id_fkey" FOREIGN KEY ("collection_request_id") REFERENCES "collection_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_status_history" ADD CONSTRAINT "collection_status_history_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
