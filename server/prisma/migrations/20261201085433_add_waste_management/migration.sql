-- CreateEnum
CREATE TYPE "MassUnit" AS ENUM ('KG', 'TONNE');

-- CreateEnum
CREATE TYPE "HazardLevel" AS ENUM ('NON_HAZARDOUS', 'LOW', 'MODERATE', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "DisposalMethod" AS ENUM ('PENDING', 'LANDFILL', 'RECYCLING', 'COMPOSTING', 'INCINERATION', 'SPECIAL_TREATMENT', 'ENERGY_RECOVERY');

-- CreateTable
CREATE TABLE "waste_categories" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "description" TEXT,
    "color_hex" VARCHAR(20) NOT NULL DEFAULT '#10b981',
    "is_hazardous" BOOLEAN NOT NULL DEFAULT false,
    "is_recyclable" BOOLEAN NOT NULL DEFAULT false,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "organization_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "waste_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "waste_types" (
    "id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "description" TEXT,
    "hazard_level" "HazardLevel" NOT NULL DEFAULT 'NON_HAZARDOUS',
    "handling_instructions" TEXT,
    "default_unit" "MassUnit" NOT NULL DEFAULT 'KG',
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "organization_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "waste_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "waste_records" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "waste_category_id" UUID NOT NULL,
    "waste_type_id" UUID,
    "collection_location_id" UUID,
    "service_area_id" UUID,
    "recorded_by_id" UUID,
    "record_number" VARCHAR(50) NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "unit" "MassUnit" NOT NULL DEFAULT 'KG',
    "quantity_kg" DOUBLE PRECISION NOT NULL,
    "collection_date" TIMESTAMPTZ(3) NOT NULL,
    "location_name" VARCHAR(200),
    "disposal_method" "DisposalMethod" NOT NULL DEFAULT 'PENDING',
    "disposal_facility" VARCHAR(200),
    "disposed_at" TIMESTAMPTZ(3),
    "disposal_notes" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "waste_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "waste_categories_organization_id_idx" ON "waste_categories"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "waste_categories_organization_id_code_key" ON "waste_categories"("organization_id", "code");

-- CreateIndex
CREATE INDEX "waste_types_category_id_idx" ON "waste_types"("category_id");

-- CreateIndex
CREATE INDEX "waste_types_organization_id_idx" ON "waste_types"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "waste_types_category_id_code_key" ON "waste_types"("category_id", "code");

-- CreateIndex
CREATE INDEX "waste_records_organization_id_collection_date_idx" ON "waste_records"("organization_id", "collection_date");

-- CreateIndex
CREATE INDEX "waste_records_organization_id_waste_category_id_idx" ON "waste_records"("organization_id", "waste_category_id");

-- CreateIndex
CREATE INDEX "waste_records_organization_id_disposal_method_idx" ON "waste_records"("organization_id", "disposal_method");

-- CreateIndex
CREATE UNIQUE INDEX "waste_records_organization_id_record_number_key" ON "waste_records"("organization_id", "record_number");

-- AddForeignKey
ALTER TABLE "waste_categories" ADD CONSTRAINT "waste_categories_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waste_types" ADD CONSTRAINT "waste_types_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "waste_categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waste_types" ADD CONSTRAINT "waste_types_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waste_records" ADD CONSTRAINT "waste_records_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waste_records" ADD CONSTRAINT "waste_records_waste_category_id_fkey" FOREIGN KEY ("waste_category_id") REFERENCES "waste_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waste_records" ADD CONSTRAINT "waste_records_waste_type_id_fkey" FOREIGN KEY ("waste_type_id") REFERENCES "waste_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waste_records" ADD CONSTRAINT "waste_records_collection_location_id_fkey" FOREIGN KEY ("collection_location_id") REFERENCES "collection_locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waste_records" ADD CONSTRAINT "waste_records_service_area_id_fkey" FOREIGN KEY ("service_area_id") REFERENCES "service_areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waste_records" ADD CONSTRAINT "waste_records_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
