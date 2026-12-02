-- CreateEnum
CREATE TYPE "EmployeeDepartment" AS ENUM ('SANITATION_OPERATIONS', 'FLEET_LOGISTICS', 'CUSTOMER_SERVICE', 'FINANCE_BILLING', 'COMPLIANCE_SAFETY', 'ADMINISTRATION', 'MAINTENANCE');

-- CreateEnum
CREATE TYPE "EmployeePosition" AS ENUM ('DRIVER', 'WASTE_COLLECTOR', 'SUPERVISOR', 'OPERATIONS_MANAGER', 'DISPATCHER', 'MECHANIC', 'FINANCE_OFFICER', 'CUSTOMER_SUPPORT', 'SAFETY_INSPECTOR', 'ADMINISTRATOR');

-- CreateEnum
CREATE TYPE "EmploymentStatus" AS ENUM ('ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED');

-- CreateEnum
CREATE TYPE "ShiftType" AS ENUM ('MORNING', 'AFTERNOON', 'NIGHT', 'ROTATIONAL');

-- CreateTable
CREATE TABLE "employees" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "user_id" UUID,
    "employee_number" VARCHAR(50) NOT NULL,
    "first_name" VARCHAR(100) NOT NULL,
    "last_name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(254),
    "phone" VARCHAR(50) NOT NULL,
    "national_id" VARCHAR(60),
    "department" "EmployeeDepartment" NOT NULL DEFAULT 'SANITATION_OPERATIONS',
    "position" "EmployeePosition" NOT NULL DEFAULT 'WASTE_COLLECTOR',
    "employment_status" "EmploymentStatus" NOT NULL DEFAULT 'ACTIVE',
    "shift_type" "ShiftType" NOT NULL DEFAULT 'MORNING',
    "hire_date" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "license_number" VARCHAR(80),
    "license_class" VARCHAR(50),
    "license_expiry" TIMESTAMPTZ(3),
    "emergency_contact_name" VARCHAR(120),
    "emergency_contact_phone" VARCHAR(50),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "employees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collection_teams" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "team_code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "shift_type" "ShiftType" NOT NULL DEFAULT 'MORNING',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "supervisor_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "collection_teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_members" (
    "id" UUID NOT NULL,
    "team_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "role_in_team" VARCHAR(60) NOT NULL DEFAULT 'COLLECTOR',
    "joined_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "team_members_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "employees_user_id_key" ON "employees"("user_id");

-- CreateIndex
CREATE INDEX "employees_organization_id_employment_status_idx" ON "employees"("organization_id", "employment_status");

-- CreateIndex
CREATE INDEX "employees_organization_id_position_idx" ON "employees"("organization_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "employees_organization_id_employee_number_key" ON "employees"("organization_id", "employee_number");

-- CreateIndex
CREATE INDEX "collection_teams_organization_id_is_active_idx" ON "collection_teams"("organization_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "collection_teams_organization_id_team_code_key" ON "collection_teams"("organization_id", "team_code");

-- CreateIndex
CREATE UNIQUE INDEX "team_members_team_id_employee_id_key" ON "team_members"("team_id", "employee_id");

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_teams" ADD CONSTRAINT "collection_teams_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_teams" ADD CONSTRAINT "collection_teams_supervisor_id_fkey" FOREIGN KEY ("supervisor_id") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "collection_teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;
