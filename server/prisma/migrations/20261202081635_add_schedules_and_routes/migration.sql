-- CreateEnum
CREATE TYPE "RouteStatus" AS ENUM ('ACTIVE', 'IN_PROGRESS', 'COMPLETED', 'INACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "RouteRunStatus" AS ENUM ('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'ABORTED');

-- CreateEnum
CREATE TYPE "ScheduleFrequency" AS ENUM ('DAILY', 'WEEKLY', 'BIWEEKLY', 'MONTHLY', 'ONE_TIME');

-- CreateEnum
CREATE TYPE "ScheduleTargetType" AS ENUM ('NEIGHBORHOOD', 'SERVICE_AREA', 'CUSTOMER', 'ROUTE');

-- CreateEnum
CREATE TYPE "ScheduleStatus" AS ENUM ('ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "collection_routes" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "description" TEXT,
    "start_location" VARCHAR(255) NOT NULL,
    "end_location" VARCHAR(255) NOT NULL,
    "service_area_id" UUID,
    "neighborhood_id" UUID,
    "assigned_team_name" VARCHAR(120),
    "assigned_driver_name" VARCHAR(120),
    "assigned_vehicle_plate" VARCHAR(50),
    "estimated_distance_km" DOUBLE PRECISION,
    "estimated_duration_min" INTEGER,
    "status" "RouteStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "collection_routes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "route_stops" (
    "id" UUID NOT NULL,
    "route_id" UUID NOT NULL,
    "stop_order" INTEGER NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "address" VARCHAR(255) NOT NULL,
    "collection_location_id" UUID,
    "customer_id" UUID,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "estimated_arrival_min" INTEGER,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "route_stops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "route_runs" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "route_id" UUID NOT NULL,
    "run_date" TIMESTAMPTZ(3) NOT NULL,
    "status" "RouteRunStatus" NOT NULL DEFAULT 'PLANNED',
    "team_name" VARCHAR(120),
    "driver_name" VARCHAR(120),
    "vehicle_plate" VARCHAR(50),
    "stops_completed" INTEGER NOT NULL DEFAULT 0,
    "total_stops" INTEGER NOT NULL DEFAULT 0,
    "actual_distance_km" DOUBLE PRECISION,
    "actual_duration_min" INTEGER,
    "started_at" TIMESTAMPTZ(3),
    "completed_at" TIMESTAMPTZ(3),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "route_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collection_schedules" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "schedule_code" VARCHAR(50) NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "description" TEXT,
    "frequency" "ScheduleFrequency" NOT NULL DEFAULT 'WEEKLY',
    "target_type" "ScheduleTargetType" NOT NULL DEFAULT 'ROUTE',
    "status" "ScheduleStatus" NOT NULL DEFAULT 'ACTIVE',
    "days_of_week" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "day_of_month" INTEGER,
    "start_time" VARCHAR(10) NOT NULL,
    "end_time" VARCHAR(10) NOT NULL,
    "effective_from" TIMESTAMPTZ(3) NOT NULL,
    "effective_to" TIMESTAMPTZ(3),
    "route_id" UUID,
    "customer_id" UUID,
    "neighborhood_id" UUID,
    "service_area_id" UUID,
    "waste_category_id" UUID,
    "assigned_team_name" VARCHAR(120),
    "assigned_driver_name" VARCHAR(120),
    "assigned_vehicle_plate" VARCHAR(50),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "collection_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "collection_routes_organization_id_status_idx" ON "collection_routes"("organization_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "collection_routes_organization_id_code_key" ON "collection_routes"("organization_id", "code");

-- CreateIndex
CREATE INDEX "route_stops_route_id_idx" ON "route_stops"("route_id");

-- CreateIndex
CREATE UNIQUE INDEX "route_stops_route_id_stop_order_key" ON "route_stops"("route_id", "stop_order");

-- CreateIndex
CREATE INDEX "route_runs_organization_id_run_date_idx" ON "route_runs"("organization_id", "run_date");

-- CreateIndex
CREATE INDEX "route_runs_route_id_status_idx" ON "route_runs"("route_id", "status");

-- CreateIndex
CREATE INDEX "collection_schedules_organization_id_status_idx" ON "collection_schedules"("organization_id", "status");

-- CreateIndex
CREATE INDEX "collection_schedules_organization_id_frequency_idx" ON "collection_schedules"("organization_id", "frequency");

-- CreateIndex
CREATE UNIQUE INDEX "collection_schedules_organization_id_schedule_code_key" ON "collection_schedules"("organization_id", "schedule_code");

-- AddForeignKey
ALTER TABLE "collection_routes" ADD CONSTRAINT "collection_routes_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_routes" ADD CONSTRAINT "collection_routes_service_area_id_fkey" FOREIGN KEY ("service_area_id") REFERENCES "service_areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_routes" ADD CONSTRAINT "collection_routes_neighborhood_id_fkey" FOREIGN KEY ("neighborhood_id") REFERENCES "neighborhoods"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_stops" ADD CONSTRAINT "route_stops_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "collection_routes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_stops" ADD CONSTRAINT "route_stops_collection_location_id_fkey" FOREIGN KEY ("collection_location_id") REFERENCES "collection_locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_stops" ADD CONSTRAINT "route_stops_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_runs" ADD CONSTRAINT "route_runs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_runs" ADD CONSTRAINT "route_runs_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "collection_routes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_schedules" ADD CONSTRAINT "collection_schedules_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_schedules" ADD CONSTRAINT "collection_schedules_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "collection_routes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_schedules" ADD CONSTRAINT "collection_schedules_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_schedules" ADD CONSTRAINT "collection_schedules_neighborhood_id_fkey" FOREIGN KEY ("neighborhood_id") REFERENCES "neighborhoods"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_schedules" ADD CONSTRAINT "collection_schedules_service_area_id_fkey" FOREIGN KEY ("service_area_id") REFERENCES "service_areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_schedules" ADD CONSTRAINT "collection_schedules_waste_category_id_fkey" FOREIGN KEY ("waste_category_id") REFERENCES "waste_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;
