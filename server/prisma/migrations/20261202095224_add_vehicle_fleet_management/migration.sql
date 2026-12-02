-- CreateEnum
CREATE TYPE "VehicleType" AS ENUM ('COMPACTOR_TRUCK', 'TIPPER_TRUCK', 'SKIP_LOADER', 'ROLL_OFF_TRUCK', 'VACUUM_TANKER', 'PICKUP_VAN', 'HAZMAT_TRUCK', 'ELECTRIC_CART');

-- CreateEnum
CREATE TYPE "VehicleStatus" AS ENUM ('AVAILABLE', 'ASSIGNED', 'IN_SERVICE', 'UNDER_MAINTENANCE', 'OUT_OF_SERVICE');

-- CreateEnum
CREATE TYPE "FuelType" AS ENUM ('DIESEL', 'PETROL', 'CNG', 'ELECTRIC', 'HYBRID');

-- CreateEnum
CREATE TYPE "MaintenanceType" AS ENUM ('PREVENTIVE', 'CORRECTIVE', 'INSPECTION', 'TIRE_SERVICE', 'HYDRAULIC_REPAIR', 'EMERGENCY');

-- CreateEnum
CREATE TYPE "MaintenanceStatus" AS ENUM ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "vehicles" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "registration_number" VARCHAR(50) NOT NULL,
    "fleet_code" VARCHAR(50),
    "vehicle_type" "VehicleType" NOT NULL DEFAULT 'COMPACTOR_TRUCK',
    "make" VARCHAR(80) NOT NULL,
    "model" VARCHAR(80) NOT NULL,
    "year" INTEGER,
    "capacity_tonnes" DOUBLE PRECISION NOT NULL,
    "fuel_type" "FuelType" NOT NULL DEFAULT 'DIESEL',
    "odometer_km" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" "VehicleStatus" NOT NULL DEFAULT 'AVAILABLE',
    "assigned_driver_name" VARCHAR(120),
    "assigned_team_name" VARCHAR(120),
    "insurance_expiry" TIMESTAMPTZ(3),
    "inspection_expiry" TIMESTAMPTZ(3),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_maintenance_records" (
    "id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "maintenance_type" "MaintenanceType" NOT NULL DEFAULT 'PREVENTIVE',
    "status" "MaintenanceStatus" NOT NULL DEFAULT 'SCHEDULED',
    "description" TEXT NOT NULL,
    "service_provider" VARCHAR(150),
    "cost_usd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "odometer_km" DOUBLE PRECISION,
    "scheduled_date" TIMESTAMPTZ(3) NOT NULL,
    "completed_date" TIMESTAMPTZ(3),
    "next_service_date" TIMESTAMPTZ(3),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "vehicle_maintenance_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_fuel_records" (
    "id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "fuel_date" TIMESTAMPTZ(3) NOT NULL,
    "liters" DOUBLE PRECISION NOT NULL,
    "cost_per_liter" DOUBLE PRECISION NOT NULL,
    "total_cost" DOUBLE PRECISION NOT NULL,
    "odometer_km" DOUBLE PRECISION,
    "fuel_station" VARCHAR(150),
    "receipt_number" VARCHAR(80),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "vehicle_fuel_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "vehicles_organization_id_status_idx" ON "vehicles"("organization_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_organization_id_registration_number_key" ON "vehicles"("organization_id", "registration_number");

-- CreateIndex
CREATE INDEX "vehicle_maintenance_records_vehicle_id_status_idx" ON "vehicle_maintenance_records"("vehicle_id", "status");

-- CreateIndex
CREATE INDEX "vehicle_fuel_records_vehicle_id_fuel_date_idx" ON "vehicle_fuel_records"("vehicle_id", "fuel_date");

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_maintenance_records" ADD CONSTRAINT "vehicle_maintenance_records_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_fuel_records" ADD CONSTRAINT "vehicle_fuel_records_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
