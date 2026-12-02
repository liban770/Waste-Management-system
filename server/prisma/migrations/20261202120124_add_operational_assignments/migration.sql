-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('SCHEDULED', 'DISPATCHED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "operational_assignments" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "assignment_code" VARCHAR(50) NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "assignment_date" TIMESTAMPTZ(3) NOT NULL,
    "shift_type" "ShiftType" NOT NULL DEFAULT 'MORNING',
    "start_time" VARCHAR(10) NOT NULL,
    "end_time" VARCHAR(10) NOT NULL,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'SCHEDULED',
    "team_id" UUID,
    "driver_id" UUID,
    "vehicle_id" UUID,
    "route_id" UUID,
    "collection_request_id" UUID,
    "dispatched_at" TIMESTAMPTZ(3),
    "started_at" TIMESTAMPTZ(3),
    "completed_at" TIMESTAMPTZ(3),
    "notes" TEXT,
    "completion_notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "operational_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "operational_assignments_organization_id_assignment_date_sta_idx" ON "operational_assignments"("organization_id", "assignment_date", "status");

-- CreateIndex
CREATE INDEX "operational_assignments_vehicle_id_assignment_date_idx" ON "operational_assignments"("vehicle_id", "assignment_date");

-- CreateIndex
CREATE INDEX "operational_assignments_driver_id_assignment_date_idx" ON "operational_assignments"("driver_id", "assignment_date");

-- CreateIndex
CREATE UNIQUE INDEX "operational_assignments_organization_id_assignment_code_key" ON "operational_assignments"("organization_id", "assignment_code");

-- AddForeignKey
ALTER TABLE "operational_assignments" ADD CONSTRAINT "operational_assignments_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operational_assignments" ADD CONSTRAINT "operational_assignments_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "collection_teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operational_assignments" ADD CONSTRAINT "operational_assignments_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operational_assignments" ADD CONSTRAINT "operational_assignments_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operational_assignments" ADD CONSTRAINT "operational_assignments_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "collection_routes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operational_assignments" ADD CONSTRAINT "operational_assignments_collection_request_id_fkey" FOREIGN KEY ("collection_request_id") REFERENCES "collection_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;
