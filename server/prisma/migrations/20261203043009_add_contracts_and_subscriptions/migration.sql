-- CreateEnum
CREATE TYPE "BillingCycle" AS ENUM ('WEEKLY', 'MONTHLY', 'QUARTERLY', 'SEMI_ANNUAL', 'ANNUAL', 'ONE_TIME');

-- CreateEnum
CREATE TYPE "PickupFrequency" AS ENUM ('DAILY', 'TWICE_WEEKLY', 'WEEKLY', 'BIWEEKLY', 'MONTHLY', 'ON_DEMAND');

-- CreateEnum
CREATE TYPE "ContractStatus" AS ENUM ('DRAFT', 'ACTIVE', 'PAUSED', 'EXPIRED', 'CANCELLED', 'TERMINATED');

-- CreateEnum
CREATE TYPE "ContractEventType" AS ENUM ('CREATED', 'ACTIVATED', 'PAUSED', 'RESUMED', 'RENEWED', 'PLAN_CHANGED', 'CANCELLED', 'TERMINATED');

-- CreateTable
CREATE TABLE "service_plans" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "plan_code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "description" TEXT,
    "target_customer_type" "CustomerType" NOT NULL DEFAULT 'COMMERCIAL',
    "waste_category_id" UUID,
    "pickup_frequency" "PickupFrequency" NOT NULL DEFAULT 'WEEKLY',
    "pickups_per_period" INTEGER NOT NULL DEFAULT 4,
    "included_weight_kg" DOUBLE PRECISION,
    "billing_cycle" "BillingCycle" NOT NULL DEFAULT 'MONTHLY',
    "price_usd" DOUBLE PRECISION NOT NULL,
    "overage_rate_per_kg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'USD',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "service_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_contracts" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "contract_number" VARCHAR(50) NOT NULL,
    "customer_id" UUID NOT NULL,
    "service_plan_id" UUID,
    "service_area_id" UUID,
    "title" VARCHAR(200) NOT NULL,
    "status" "ContractStatus" NOT NULL DEFAULT 'ACTIVE',
    "billing_cycle" "BillingCycle" NOT NULL DEFAULT 'MONTHLY',
    "pickup_frequency" "PickupFrequency" NOT NULL DEFAULT 'WEEKLY',
    "cycle_price_usd" DOUBLE PRECISION NOT NULL,
    "monthly_equivalent_usd" DOUBLE PRECISION NOT NULL,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'USD',
    "start_date" TIMESTAMPTZ(3) NOT NULL,
    "end_date" TIMESTAMPTZ(3),
    "next_billing_date" TIMESTAMPTZ(3),
    "auto_renew" BOOLEAN NOT NULL DEFAULT true,
    "renewal_count" INTEGER NOT NULL DEFAULT 0,
    "sla_response_hours" INTEGER,
    "terms_and_conditions" TEXT,
    "notes" TEXT,
    "suspended_at" TIMESTAMPTZ(3),
    "cancelled_at" TIMESTAMPTZ(3),
    "cancellation_reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "customer_contracts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_events" (
    "id" UUID NOT NULL,
    "contract_id" UUID NOT NULL,
    "event_type" "ContractEventType" NOT NULL,
    "actor_id" UUID,
    "previous_status" "ContractStatus",
    "new_status" "ContractStatus",
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contract_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "service_plans_organization_id_is_active_idx" ON "service_plans"("organization_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "service_plans_organization_id_plan_code_key" ON "service_plans"("organization_id", "plan_code");

-- CreateIndex
CREATE INDEX "customer_contracts_organization_id_status_idx" ON "customer_contracts"("organization_id", "status");

-- CreateIndex
CREATE INDEX "customer_contracts_organization_id_customer_id_idx" ON "customer_contracts"("organization_id", "customer_id");

-- CreateIndex
CREATE INDEX "customer_contracts_organization_id_end_date_idx" ON "customer_contracts"("organization_id", "end_date");

-- CreateIndex
CREATE UNIQUE INDEX "customer_contracts_organization_id_contract_number_key" ON "customer_contracts"("organization_id", "contract_number");

-- CreateIndex
CREATE INDEX "contract_events_contract_id_created_at_idx" ON "contract_events"("contract_id", "created_at");

-- AddForeignKey
ALTER TABLE "service_plans" ADD CONSTRAINT "service_plans_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_plans" ADD CONSTRAINT "service_plans_waste_category_id_fkey" FOREIGN KEY ("waste_category_id") REFERENCES "waste_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_contracts" ADD CONSTRAINT "customer_contracts_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_contracts" ADD CONSTRAINT "customer_contracts_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_contracts" ADD CONSTRAINT "customer_contracts_service_plan_id_fkey" FOREIGN KEY ("service_plan_id") REFERENCES "service_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_contracts" ADD CONSTRAINT "customer_contracts_service_area_id_fkey" FOREIGN KEY ("service_area_id") REFERENCES "service_areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_events" ADD CONSTRAINT "contract_events_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "customer_contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_events" ADD CONSTRAINT "contract_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
