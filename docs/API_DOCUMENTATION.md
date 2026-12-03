# API Documentation

- **Base URL:** `/api/v1` (development: `http://localhost:4000/api/v1`)
- **Format:** JSON (`Content-Type: application/json`), UTF-8
- **Authentication:** `Authorization: Bearer <accessToken>` header; rotating refresh token in httpOnly cookie `ecotrack_refresh_token`.

## Standard Response Envelopes

### Success
```json
{
  "success": true,
  "data": { },
  "meta": {
    "pagination": { "page": 1, "pageSize": 20, "totalItems": 135, "totalPages": 7 }
  }
}
```

### Error
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "location": "body", "path": "email", "message": "Invalid email" }],
    "requestId": "6f1c..."
  }
}
```

---

## Endpoints

### 1. Health (`/health`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/health` | Public | Liveness probe returning service status and uptime |
| GET | `/api/v1/health/ready` | Public | Readiness probe checking PostgreSQL database connectivity |

---

### 2. Authentication (`/auth`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| POST | `/api/v1/auth/login` | Public (Rate-limited) | Sign in with email and password. Returns access token, user profile, and sets rotating refresh cookie. |
| POST | `/api/v1/auth/register` | Public | Register a new organization application with lead administrator user account (`PENDING` status). |
| POST | `/api/v1/auth/refresh` | Public / Cookie | Rotates refresh token and generates new short-lived JWT access token. |
| POST | `/api/v1/auth/logout` | Public / Cookie | Revokes refresh token in database and clears cookie. |
| GET | `/api/v1/auth/me` | Authenticated | Returns current authenticated user, active organization, and memberships. |
| PATCH | `/api/v1/auth/change-password` | Authenticated | Change current user password after verifying current credentials. |
| PATCH | `/api/v1/auth/profile` | Authenticated | Update user first name, last name, phone number. |

---

### 3. Organizations (`/organizations`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/organizations` | Authenticated | List organizations. Super Admin views all organizations with type, status, and search filters. Organization users receive only their own organization. |
| GET | `/api/v1/organizations/:id` | Authenticated | View organization details. Data isolation enforced: non-superadmin users querying an organization outside their own receive **404 NOT FOUND**. |
| PATCH | `/api/v1/organizations/:id/status` | Super Admin Only | Approve (`ACTIVE`), Suspend (`SUSPENDED`), or Reject (`REJECTED`) an organization. Action is recorded in audit logs. |
| PATCH | `/api/v1/organizations/:id` | Org Admin / Super Admin | Update organization profile details (name, phone, address, tax number). |

---

### 4. Roles & Permissions (`/roles`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/roles/permissions` | `roles:view` | Catalog of all 36 system permissions grouped by system modules. |
| GET | `/api/v1/roles` | `roles:view` | List roles. Super Admin sees all roles across the platform; organization users see system roles plus custom roles belonging to their organization. |
| GET | `/api/v1/roles/:id` | `roles:view` | View role details and assigned permissions. Tenant isolation enforced (404 for foreign organization custom roles). |
| POST | `/api/v1/roles` | `roles:manage` | Create organization-scoped custom role with selected permissions. |
| PATCH | `/api/v1/roles/:id` | `roles:manage` | Update custom role name, description, and permissions. System roles cannot be modified by organization users. |
| DELETE | `/api/v1/roles/:id` | `roles:manage` | Delete organization custom role. System roles cannot be deleted. |

---

### 5. Dashboard & Analytics (`/dashboard`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/dashboard` | Authenticated | Role-tailored operational analytics. Automatically returns Super Admin platform metrics, Municipal sanitation operations data, or Private Company commercial metrics based on caller context. |

---

### 6. Geographic & Location Management (`/geography`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/geography/cities` | `geography:view` | List administrative cities with nested districts and neighborhoods. |
| POST | `/api/v1/geography/cities` | `geography:manage` | Create administrative city. |
| POST | `/api/v1/geography/districts` | `geography:manage` | Create district under a city. |
| POST | `/api/v1/geography/neighborhoods` | `geography:manage` | Create neighborhood under a district. |
| GET | `/api/v1/geography/service-areas` | `geography:view` | List operational service areas. Tenant isolated: non-superadmin only queries their own organization's service areas. |
| GET | `/api/v1/geography/service-areas/:id` | `geography:view` | View service area details and assigned collection locations. Cross-organization access returns 404 NOT FOUND. |
| POST | `/api/v1/geography/service-areas` | `geography:manage` | Create organization-scoped service area. |
| PATCH | `/api/v1/geography/service-areas/:id` | `geography:manage` | Update service area name, status, or neighborhood association. |
| DELETE | `/api/v1/geography/service-areas/:id` | `geography:manage` | Delete service area. |
| GET | `/api/v1/geography/locations` | `geography:view` | List collection locations with GPS coordinates and location types (`RESIDENTIAL_BIN`, `COMMERCIAL_BIN`, `PUBLIC_DUMPSTER`, `RECYCLING_POINT`, `TRANSFER_STATION`). Tenant isolated. |
| GET | `/api/v1/geography/locations/:id` | `geography:view` | View collection location details. Cross-organization access returns 404 NOT FOUND. |
| POST | `/api/v1/geography/locations` | `geography:manage` | Register new collection location with GPS coordinates and assign to service area. |
| PATCH | `/api/v1/geography/locations/:id` | `geography:manage` | Update collection location coordinates, address, type, or maintenance status. |
| DELETE | `/api/v1/geography/locations/:id` | `geography:manage` | Delete collection location. |

---

### 7. Customer Management (`/customers`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/customers` | `customers:view` | List customers with pagination, type, status, and search filters. Tenant isolated: non-superadmin only queries their own organization's customers. |
| GET | `/api/v1/customers/:id` | `customers:view` | Retrieve customer profile and all registered collection addresses. Cross-organization access returns 404 NOT FOUND. |
| POST | `/api/v1/customers` | `customers:manage` | Register new customer (`RESIDENTIAL`, `COMMERCIAL`, `INDUSTRIAL`, `INSTITUTIONAL`) with optional initial collection address. |
| PATCH | `/api/v1/customers/:id` | `customers:manage` | Update customer profile, type, status, contact info, or notes. |
| DELETE | `/api/v1/customers/:id` | `customers:manage` | Delete customer account and cascade delete their registered addresses. |
| POST | `/api/v1/customers/:id/addresses` | `customers:manage` | Add a collection address (with GPS coordinates and service area link) to an existing customer. |
| PATCH | `/api/v1/customers/:id/addresses/:addressId` | `customers:manage` | Update collection address details or set as primary. Setting primary automatically updates existing addresses. |
| DELETE | `/api/v1/customers/:id/addresses/:addressId` | `customers:manage` | Delete a customer collection address. |

---

### 8. Waste Management (`/waste`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/waste/categories` | `waste:view` | List standard system waste categories plus the caller's custom organization categories, with nested waste types and record counts. |
| POST | `/api/v1/waste/categories` | `waste:manage` | Create a custom organization waste category (or system category for Super Admin) with color tag, recyclability, and hazard flags. |
| PATCH | `/api/v1/waste/categories/:id` | `waste:manage` | Update custom waste category. System categories are protected (403); foreign org categories return 404. |
| DELETE | `/api/v1/waste/categories/:id` | `waste:manage` | Delete custom waste category (fails with 409 if referenced by waste records). |
| GET | `/api/v1/waste/types` | `waste:view` | List waste types filterable by `categoryId`, `hazardLevel`, and `search`. |
| POST | `/api/v1/waste/types` | `waste:manage` | Create a waste type under a category with hazard level (`NON_HAZARDOUS`, `LOW`, `MODERATE`, `HIGH`, `CRITICAL`), default mass unit, and handling instructions. |
| PATCH | `/api/v1/waste/types/:id` | `waste:manage` | Update custom waste type. |
| DELETE | `/api/v1/waste/types/:id` | `waste:manage` | Delete custom waste type. |
| GET | `/api/v1/waste/records` | `waste:view` | Paginated tenant-isolated list of recorded waste quantities filterable by category, type, disposal method, location, service area, and date range. |
| GET | `/api/v1/waste/records/:id` | `waste:view` | Retrieve a specific waste record with category, type, location, and disposal metadata. Cross-organization access returns 404 NOT FOUND. |
| POST | `/api/v1/waste/records` | `waste:manage` | Record collected waste quantity in `KG` or `TONNE` (automatically normalized to `quantityKg`), linked to category, optional waste type, collection location, and disposal tracking. |
| PATCH | `/api/v1/waste/records/:id` | `waste:manage` | Update waste quantity/unit (recomputing `quantityKg`) or log disposal method (`LANDFILL`, `RECYCLING`, `COMPOSTING`, `INCINERATION`, `SPECIAL_TREATMENT`, `ENERGY_RECOVERY`), facility, and notes. |
| DELETE | `/api/v1/waste/records/:id` | `waste:manage` | Delete a waste record. |
| GET | `/api/v1/waste/reports/summary` | `waste:view` | Real-time aggregated waste report: total mass (kg & tonnes), landfill diversion rate, hazardous volume, pending disposal count, and breakdowns by category, disposal method, and location. |

---

### 9. Collection Management (`/collections`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/collections` | `collections:view` | Paginated tenant-isolated list of collection requests filterable by `status`, `priority`, `requestType`, `customerId`, `wasteCategoryId`, `serviceAreaId`, and `search`. |
| GET | `/api/v1/collections/summary` | `collections:view` | Live operational KPI summary: active requests, counts by status across all 8 workflow states, total verified mass (kg/tonnes), and completion rate %. |
| GET | `/api/v1/collections/:id` | `collections:view` | Retrieve collection request details including the full chronological `CollectionStatusHistory` audit timeline. Cross-organization access returns 404 NOT FOUND. |
| POST | `/api/v1/collections` | `collections:create` | Create a new customer or municipal collection request in `PENDING` status and log initial history entry. |
| PATCH | `/api/v1/collections/:id` | `collections:update` | Update request details while not finalized (`COMPLETED`, `CANCELLED`, or `FAILED` return 409 Conflict). |
| POST | `/api/v1/collections/:id/approve` | `collections:approve` | Transition `PENDING → APPROVED`, recording approver and timestamp. |
| POST | `/api/v1/collections/:id/schedule` | `collections:approve` | Transition `APPROVED / SCHEDULED → SCHEDULED` with date and time window. |
| POST | `/api/v1/collections/:id/assign` | `collections:update` | Transition `SCHEDULED / ASSIGNED → ASSIGNED` with collection team, driver, and vehicle registration. |
| POST | `/api/v1/collections/:id/start` | `collections:update` | Transition `ASSIGNED → IN_PROGRESS`, recording on-site start timestamp. |
| POST | `/api/v1/collections/:id/complete` | `collections:update` | Transition `IN_PROGRESS / ASSIGNED → COMPLETED` with collected mass (`KG`/`TONNE`), normalized `actualQuantityKg`, and optional automatic linked `WasteRecord` creation. |
| POST | `/api/v1/collections/:id/cancel` | `collections:update` | Transition `PENDING / APPROVED / SCHEDULED / ASSIGNED → CANCELLED` with required cancellation reason. |
| POST | `/api/v1/collections/:id/fail` | `collections:update` | Transition `ASSIGNED / IN_PROGRESS → FAILED` with required failure reason. |
| DELETE | `/api/v1/collections/:id` | `collections:update` | Delete collection request. |

---

### 10. Route Management (`/routes`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/routes` | `routes:view` | List tenant-isolated collection routes with ordered stops, latest runs, service area, and neighborhood metadata. |
| GET | `/api/v1/routes/:id` | `routes:view` | Retrieve route details, ordered stops, execution runs, and linked recurring schedules. Cross-organization access returns 404. |
| POST | `/api/v1/routes` | `routes:manage` | Create collection route with start/end locations, estimated distance/duration, crew/vehicle assignment, and optional initial ordered stops. |
| PATCH | `/api/v1/routes/:id` | `routes:manage` | Update route details, status (`ACTIVE`, `IN_PROGRESS`, `COMPLETED`, `INACTIVE`, `ARCHIVED`), or crew assignments. |
| DELETE | `/api/v1/routes/:id` | `routes:manage` | Delete collection route. |
| POST | `/api/v1/routes/:id/stops` | `routes:manage` | Append or insert an ordered stop on the route (prevents duplicate `stopOrder` with 409). |
| PATCH | `/api/v1/routes/:id/stops/:stopId` | `routes:manage` | Update route stop details or arrival ETA offset. |
| DELETE | `/api/v1/routes/:id/stops/:stopId` | `routes:manage` | Remove a stop from the route. |
| POST | `/api/v1/routes/:id/runs` | `routes:manage` | Start or plan a route execution run (transitions route to `IN_PROGRESS` when started). |
| PATCH | `/api/v1/routes/:id/runs/:runId` | `routes:manage` | Update route run progress (`stopsCompleted`, `actualDistanceKm`, `actualDurationMin`) or complete/abort the run. |

---

### 11. Schedule Management (`/schedules`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/schedules` | `schedules:view` | List tenant-isolated daily, weekly, biweekly, monthly, and one-time collection schedules. |
| GET | `/api/v1/schedules/calendar` | `schedules:view` | Expand active recurring schedules into a day-by-day schedule calendar (`?startDate=YYYY-MM-DD&days=7`). |
| GET | `/api/v1/schedules/:id` | `schedules:view` | Retrieve schedule details. Cross-organization access returns 404. |
| POST | `/api/v1/schedules` | `schedules:manage` | Create recurring or one-time schedule. Automatically blocks overlapping active assignments for the same vehicle, driver, or route with **409 Conflict**. |
| PATCH | `/api/v1/schedules/:id` | `schedules:manage` | Update schedule timing, assignments, or status (`ACTIVE`, `PAUSED`, `COMPLETED`, `CANCELLED`), re-checking conflicts when active. |
| DELETE | `/api/v1/schedules/:id` | `schedules:manage` | Delete collection schedule. |

---

### 12. Vehicle & Fleet Management (`/vehicles`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/vehicles` | `vehicles:view` | List tenant-isolated fleet vehicles filterable by `status`, `vehicleType`, `availableOnly`, and `search`. Includes recent maintenance and fuel records. |
| GET | `/api/v1/vehicles/summary` | `vehicles:view` | Live fleet KPI summary: total vehicles, operational availability rate %, total capacity (tonnes), status distribution, maintenance spend, and fuel consumption. |
| GET | `/api/v1/vehicles/:id` | `vehicles:view` | Retrieve vehicle profile with full maintenance and fuel history. Cross-organization access returns 404 NOT FOUND. |
| POST | `/api/v1/vehicles` | `vehicles:manage` | Register a fleet vehicle (`COMPACTOR_TRUCK`, `TIPPER_TRUCK`, `SKIP_LOADER`, `ROLL_OFF_TRUCK`, `VACUUM_TANKER`, `PICKUP_VAN`, `HAZMAT_TRUCK`, `ELECTRIC_CART`) with capacity and compliance dates. |
| PATCH | `/api/v1/vehicles/:id` | `vehicles:manage` | Update vehicle specifications, odometer, or status (`AVAILABLE`, `ASSIGNED`, `IN_SERVICE`, `UNDER_MAINTENANCE`, `OUT_OF_SERVICE`). |
| POST | `/api/v1/vehicles/:id/assign-driver` | `vehicles:manage` | Assign or unassign a driver/team. Strictly blocks assigning vehicles with status `UNDER_MAINTENANCE` or `OUT_OF_SERVICE` (**409 Conflict**). |
| DELETE | `/api/v1/vehicles/:id` | `vehicles:manage` | Delete vehicle and cascade maintenance/fuel history. |
| POST | `/api/v1/vehicles/:id/maintenance` | `vehicles:manage` | Log preventive/corrective maintenance. Logging `IN_PROGRESS` maintenance automatically sets vehicle status to `UNDER_MAINTENANCE` and clears active driver assignment. |
| PATCH | `/api/v1/vehicles/:id/maintenance/:maintenanceId` | `vehicles:manage` | Update or complete maintenance. Completing the final active maintenance record automatically returns the vehicle to `AVAILABLE`. |
| POST | `/api/v1/vehicles/:id/fuel` | `vehicles:manage` | Log fuel refill (`liters`, `costPerLiter`), automatically computing `totalCost` and advancing vehicle odometer when higher. |
| DELETE | `/api/v1/vehicles/:id/fuel/:fuelId` | `vehicles:manage` | Delete a fuel record. |

---

### 13. Employee & Collection Team Management (`/employees`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/employees` | `employees:view` | List tenant-isolated workforce directory filterable by `department`, `position`, `employmentStatus`, `shiftType`, and `search`. Includes team memberships. |
| GET | `/api/v1/employees/summary` | `employees:view` | Workforce KPI summary: active headcount, drivers/collectors count, active teams, and driver licenses expiring within 60 days. |
| GET | `/api/v1/employees/:id` | `employees:view` | Retrieve employee profile and team roster memberships. Cross-organization access returns 404. |
| POST | `/api/v1/employees` | `employees:manage` | Register employee with department, position, shift, emergency contact, and commercial driver license details. |
| PATCH | `/api/v1/employees/:id` | `employees:manage` | Update employee profile, employment status (`ACTIVE`, `ON_LEAVE`, `SUSPENDED`, `TERMINATED`), shift, or license expiry. |
| DELETE | `/api/v1/employees/:id` | `employees:manage` | Delete employee record. |
| GET | `/api/v1/employees/teams` | `employees:view` | List tenant-isolated collection teams with supervisors and crew roster members. |
| POST | `/api/v1/employees/teams` | `employees:manage` | Create collection team with shift type and optional supervisor. |
| PATCH | `/api/v1/employees/teams/:teamId` | `employees:manage` | Update team name, shift, active state, or supervisor. |
| DELETE | `/api/v1/employees/teams/:teamId` | `employees:manage` | Delete collection team. |
| POST | `/api/v1/employees/teams/:teamId/members` | `employees:manage` | Add employee to team roster with role (`DRIVER`, `LEAD_COLLECTOR`, `COLLECTOR`). Rejects `SUSPENDED` or `TERMINATED` staff with **409 Conflict**. |
| DELETE | `/api/v1/employees/teams/:teamId/members/:employeeId` | `employees:manage` | Remove employee from team roster. |

---

### 14. Operational Assignments & Dispatch (`/assignments`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/assignments` | `assignments:view` | List tenant-isolated operational dispatch assignments filterable by `status`, `shiftType`, `date`, `vehicleId`, `driverId`, `teamId`, and `search`. |
| GET | `/api/v1/assignments/summary` | `assignments:view` | Live dispatch board KPIs: active dispatches, counts by status (`SCHEDULED`, `DISPATCHED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`). |
| GET | `/api/v1/assignments/:id` | `assignments:view` | Retrieve full dispatch assignment with linked team, driver, vehicle, route, and collection request. Cross-organization access returns 404. |
| POST | `/api/v1/assignments` | `assignments:manage` | Create operational assignment. Enforces **Vehicle Availability Guard** (blocks `UNDER_MAINTENANCE`/`OUT_OF_SERVICE`), **Employee Status Guard** (requires `ACTIVE`), and **Same-Day Time-Window Double-Booking Guard** for vehicle, driver, and team (**409 Conflict**). |
| PATCH | `/api/v1/assignments/:id` | `assignments:manage` | Update non-finalized assignment details with conflict re-validation. |
| POST | `/api/v1/assignments/:id/dispatch` | `assignments:manage` | Transition `SCHEDULED → DISPATCHED` and mark assigned vehicle `ASSIGNED`. |
| POST | `/api/v1/assignments/:id/start` | `assignments:manage` | Transition `SCHEDULED / DISPATCHED → IN_PROGRESS` and mark assigned vehicle `IN_SERVICE`. |
| POST | `/api/v1/assignments/:id/complete` | `assignments:manage` | Transition `DISPATCHED / IN_PROGRESS → COMPLETED` and automatically release vehicle back to `AVAILABLE`. |
| POST | `/api/v1/assignments/:id/cancel` | `assignments:manage` | Cancel a non-completed assignment. |
| DELETE | `/api/v1/assignments/:id` | `assignments:manage` | Delete assignment record. |

---

### 15. Complaints & Illegal Dumping (`/complaints`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/complaints` | `complaints:view` | List tenant-isolated sanitation complaints and illegal dumping reports filterable by `status`, `category`, `severity`, `isIllegalDumping`, and `search`. |
| GET | `/api/v1/complaints/summary` | `complaints:view` | Live triage KPIs: open count, in-progress count, illegal dumping hotspot count, critical open count, resolved count, and resolution rate %. |
| GET | `/api/v1/complaints/:id` | `complaints:view` | Retrieve ticket details including GPS coordinates and chronological investigation comments. Cross-organization access returns 404. |
| POST | `/api/v1/complaints` | `complaints:create` | Submit complaint or geo-tagged illegal dumping report (auto-prefixes `DMP-` and sets `isIllegalDumping: true` for `ILLEGAL_DUMPING`). |
| PATCH | `/api/v1/complaints/:id` | `complaints:manage` | Update complaint triage severity, category, or location metadata. |
| POST | `/api/v1/complaints/:id/assign` | `complaints:manage` | Assign an inspector (`assignedEmployeeId`) and/or cleanup squad (`assignedTeamId`), transitioning `OPEN` → `ASSIGNED` with an audit note. |
| POST | `/api/v1/complaints/:id/status` | `complaints:manage` | Transition ticket status (`UNDER_INVESTIGATION`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`, `REJECTED`) with resolution summary and timestamps. |
| POST | `/api/v1/complaints/:id/comments` | `complaints:view` | Post an investigation note or reporter update comment. |
| DELETE | `/api/v1/complaints/:id` | `complaints:manage` | Delete complaint ticket. |

---

### 16. Contracts & Subscriptions (`/contracts`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/contracts/plans` | `contracts:view` | List tenant-isolated reusable waste collection service plans filterable by `isActive`, `targetCustomerType`, `billingCycle`, and `search`. |
| POST | `/api/v1/contracts/plans` | `contracts:manage` | Create a reusable service plan with pickup frequency, weight allowance (`includedWeightKg`), billing cycle, cycle price, and overage rate per kg. |
| PATCH | `/api/v1/contracts/plans/:id` | `contracts:manage` | Update service plan pricing, terms, or active state (`isActive`). |
| DELETE | `/api/v1/contracts/plans/:id` | `contracts:manage` | Delete an unlinked service plan. Rejects deletion with **409 Conflict** if linked to active, paused, or draft customer contracts. |
| GET | `/api/v1/contracts` | `contracts:view` | List tenant-isolated customer contracts and subscriptions filterable by `status`, `customerId`, `servicePlanId`, `billingCycle`, `expiringSoon`, and `search`. |
| GET | `/api/v1/contracts/summary` | `contracts:view` | Live commercial KPI summary: active plans/contracts, paused/draft/cancelled counts, contracts expiring within 30 days, Monthly Recurring Revenue (MRR), and Annualized Run Rate (ARR). |
| GET | `/api/v1/contracts/:id` | `contracts:view` | Retrieve contract details including full chronological `ContractEvent` lifecycle history. Cross-organization access returns 404. |
| POST | `/api/v1/contracts` | `contracts:manage` | Enroll a customer in a recurring contract/subscription (inheriting defaults from an active `servicePlanId` if specified) and compute normalized `monthlyEquivalentUsd`. |
| PATCH | `/api/v1/contracts/:id` | `contracts:manage` | Update contract metadata, pricing, SLA hours, or auto-renew setting on non-cancelled contracts. |
| POST | `/api/v1/contracts/:id/activate` | `contracts:manage` | Activate a `DRAFT` contract (`DRAFT → ACTIVE`), setting `nextBillingDate` and recording an `ACTIVATED` event. |
| POST | `/api/v1/contracts/:id/pause` | `contracts:manage` | Temporarily suspend an `ACTIVE` contract (`ACTIVE → PAUSED`, setting `suspendedAt`). |
| POST | `/api/v1/contracts/:id/resume` | `contracts:manage` | Resume a `PAUSED` contract (`PAUSED → ACTIVE`). |
| POST | `/api/v1/contracts/:id/renew` | `contracts:manage` | Extend contract term (`extensionMonths`), increment `renewalCount`, optionally adjust cycle pricing/plan, and record a `RENEWED` event. Blocks cancelled/terminated contracts (**409 Conflict**). |
| POST | `/api/v1/contracts/:id/cancel` | `contracts:manage` | Cancel or terminate a contract (`CANCELLED` / `TERMINATED`), disable `autoRenew`, record reason, and log event. |
| DELETE | `/api/v1/contracts/:id` | `contracts:manage` | Delete a contract record and cascade lifecycle events. |

---

### 17. Billing & Payments (`/billing`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/billing/summary` | `billing:view` | Live financial KPIs: total billed, total collected, outstanding balance, overdue receivables, collection rate %, invoice status breakdown, and payment method totals. |
| GET | `/api/v1/billing/invoices` | `billing:view` | List tenant-isolated invoices filterable by `status`, `customerId`, `contractId`, `overdueOnly`, and `search`. |
| GET | `/api/v1/billing/invoices/:id` | `billing:view` | Retrieve full invoice details including itemized `InvoiceItem` lines and recorded `Payment` receipts. Cross-organization access returns 404. |
| POST | `/api/v1/billing/invoices` | `billing:manage` | Create a custom itemized invoice (`DRAFT` or `ISSUED`) with exact subtotal, discount clamping, tax %, and balance calculations. |
| POST | `/api/v1/billing/invoices/generate-from-contract` | `billing:manage` | Auto-generate an invoice directly from an `ACTIVE` customer contract's recurring pricing plus optional extra overage items and tax rate. |
| POST | `/api/v1/billing/invoices/:id/issue` | `billing:manage` | Finalize and issue a `DRAFT` invoice (`DRAFT → ISSUED` or `OVERDUE`). |
| POST | `/api/v1/billing/invoices/:id/void` | `billing:manage` | Void an unpaid invoice (`balanceDueUsd = 0`). Blocks voiding invoices that have recorded payments (**409 Conflict**). |
| DELETE | `/api/v1/billing/invoices/:id` | `billing:manage` | Delete a `DRAFT`, `VOID`, or `CANCELLED` invoice with zero payment records. |
| GET | `/api/v1/billing/payments` | `billing:view` | List tenant-isolated payment receipts filterable by `invoiceId`, `customerId`, `paymentMethod`, `status`, and `search`. |
| POST | `/api/v1/billing/payments` | `billing:manage` | Record a payment receipt inside a transaction, enforcing **Overpayment Guard** (**409 Conflict** if amount exceeds `balanceDueUsd`), blocking `DRAFT`/`VOID`/`PAID` invoices, and auto-transitioning invoice status (`PARTIALLY_PAID` / `PAID`). |
| POST | `/api/v1/billing/payments/:id/refund` | `billing:manage` | Refund a completed payment inside a transaction, accurately restoring invoice `amountPaidUsd`, `balanceDueUsd`, and status (`PARTIALLY_PAID` / `ISSUED` / `OVERDUE`). |
| GET | `/api/v1/billing/customers/:id/statement` | `billing:view` | Generate a tenant-scoped customer financial statement with total invoiced, paid, outstanding, overdue balances, invoice list, and payment ledger. |

---

### 18. Notifications & Communication (`/notifications`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/notifications` | Authenticated | List caller's personal notification inbox filterable by `isRead`, `type`, `priority`, `search`, and `limit`. Strictly scoped to `recipientId = req.user.id`. |
| GET | `/api/v1/notifications/summary` | Authenticated | Live inbox counts: total, unreadCount, urgentUnreadCount, announcementCount, and breakdown by type. |
| PATCH | `/api/v1/notifications/:id/read` | Authenticated | Mark a single notification as read (`readAt` timestamp). Cross-user access returns 404. |
| POST | `/api/v1/notifications/read-all` | Authenticated | Mark all unread notifications in the caller's inbox as read. |
| DELETE | `/api/v1/notifications/:id` | Authenticated | Delete a notification from the caller's inbox. Cross-user access returns 404. |
| GET | `/api/v1/notifications/preferences` | Authenticated | Fetch (or auto-initialize) per-user delivery channel (`inAppEnabled`, `emailEnabled`, `smsEnabled`) and alert category preferences. |
| PATCH | `/api/v1/notifications/preferences` | Authenticated | Update personal notification delivery channels and category opt-ins. |
| GET | `/api/v1/notifications/announcements` | Authenticated | List active organization-scoped and platform-wide announcements visible to the caller. |
| POST | `/api/v1/notifications/announcements` | `settings:manage` / `users:manage` / `complaints:manage` | Publish an organization (or platform-wide Super Admin) broadcast announcement and fan out in-app notifications to eligible active users (optionally filtered by `targetRoleCode`). |
| DELETE | `/api/v1/notifications/announcements/:id` | `settings:manage` / `users:manage` / `complaints:manage` | Delete a tenant-scoped announcement. Cross-organization access returns 404. |
| POST | `/api/v1/notifications/dispatch-alerts` | `settings:manage` / `billing:manage` / `contracts:manage` / `complaints:manage` | Trigger a cross-module operational alert sweep scanning overdue invoices, contracts expiring within 30 days, critical illegal dumping hotspots, and driver licenses expiring within 60 days, generating deduplicated actionable notifications. |

---

### 19. Reporting & Analytics (`/reports`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/reports/executive` | `reports:view` | Cross-module executive analytics (Waste & Diversion %, Collection Completion %, Fleet Fuel/Maintenance Costs, Workforce Headcount, MRR/ARR & Revenue Collection Rate %, Complaint Resolution %) filterable by `from`/`to` dates. Strictly tenant-isolated. |
| GET | `/api/v1/reports/financial` | `reports:view` | Financial receivables aging buckets (`currentUsd`, `days1To30Usd`, `days31To60Usd`, `days60PlusUsd`), payment method totals, and per-customer billing balances. |
| GET | `/api/v1/reports/fleet` | `reports:view` | Per-vehicle operating cost analysis (maintenance spend, fuel liters/spend, odometer, dispatch count, total operating cost). |
| GET | `/api/v1/reports/export` | `reports:export` | Downloadable report export (`reportType`: `waste`, `collections`, `financial`, `fleet`, `complaints`, `contracts`; `format`: `csv` with UTF-8 BOM for Excel or `json`). Logs `REPORT_EXPORTED` to `audit_logs`. |

---

### 20. User Management (`/users`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/users` | `users:view` | List tenant-isolated staff user accounts with memberships and assigned RBAC roles (Super Admin sees all users). |
| GET | `/api/v1/users/:id` | `users:view` | Retrieve user account details. Cross-organization access returns 404. |
| POST | `/api/v1/users` | `users:manage` | Provision a new staff user with bcrypt-hashed password, active organization membership, and RBAC roles. Blocks `SUPER_ADMIN` escalation by non-superadmins (**403 Forbidden**). |
| PATCH | `/api/v1/users/:id` | `users:manage` | Update user profile, status (`ACTIVE`/`SUSPENDED`/`PENDING`), job title, or RBAC roles. Blocks self-suspension (**409 Conflict**). |
| DELETE | `/api/v1/users/:id` | `users:manage` | Delete a non-superadmin user account. Blocks self-deletion (**409 Conflict**). |

---

### 21. Settings & Security Audit Trail (`/settings`)

| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| GET | `/api/v1/settings/organization` | `settings:view` | Retrieve active organization profile & contact configuration. |
| PATCH | `/api/v1/settings/organization` | `settings:manage` | Update organization profile details (contact email, phone, tax number, address, city, country) and record `ORGANIZATION_SETTINGS_UPDATED` audit log. |
| GET | `/api/v1/settings/system` | `settings:view` | List platform `SystemSetting` entries (public entries for org users; all entries for Super Admin). |
| PUT | `/api/v1/settings/system/:key` | `settings:manage` (Super Admin) | Upsert a platform-wide `SystemSetting` key/value. Returns **403 Forbidden** for non-superadmins. |
| GET | `/api/v1/settings/audit-logs` | `audit-logs:view` | Paginated, filterable security and activity audit log stream (`action`, `entity`, `search`, `limit`), strictly tenant-isolated. |








