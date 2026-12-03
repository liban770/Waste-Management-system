# Module Progress Report

This document tracks progress across the 18 development phases of EcoTrack.
A phase is marked completed only after its features are implemented, typed, tested, documented, and verified end-to-end.

---

## Progress Overview

| Phase | Module Name | Status | Completion Date | Tests Passing |
|:---:|:---|:---:|:---:|:---:|
| **01** | **Project Foundation** | **COMPLETED** | 2026-11-25 | 47 / 47 passing |
| **02** | **Authentication & Organization Management** | **COMPLETED** | 2026-11-25 | 69 / 69 passing |
| **03** | **Roles & Permissions (RBAC)** | **COMPLETED** | 2026-11-26 | 84 / 84 passing |
| **04** | **Dashboard & Analytics** | **COMPLETED** | 2026-11-26 | 91 / 91 passing |
| **05** | **Geographic & Location Management** | **COMPLETED** | 2026-11-29 | 110 / 110 passing |
| **06** | **Customer Management** | **COMPLETED** | 2026-11-29 | 132 / 132 passing |
| **07** | **Waste Management** | **COMPLETED** | 2026-12-01 | 152 / 152 passing |
| **08** | **Collection Management** | **COMPLETED** | 2026-12-01 | 175 / 175 passing |
| **09** | **Schedule & Route Management** | **COMPLETED** | 2026-12-02 | 190 / 190 passing |
| **10** | **Vehicle & Fleet Management** | **COMPLETED** | 2026-12-02 | 204 / 204 passing |
| **11** | **Employee Management** | **COMPLETED** | 2026-12-02 | 216 / 216 passing |
| **12** | **Operational Assignments** | **COMPLETED** | 2026-12-02 | 226 / 226 passing |
| **13** | **Complaints & Illegal Dumping** | **COMPLETED** | 2026-12-02 | 235 / 235 passing |
| **14** | **Contracts & Subscriptions** | **COMPLETED** | 2026-12-03 | 246 / 246 passing |
| **15** | **Billing & Payments** | **COMPLETED** | 2026-12-03 | 256 / 256 passing |
| **16** | **Notifications & Communication** | **COMPLETED** | 2026-12-03 | 264 / 264 passing |
| **17** | **Reporting & Analytics** | **COMPLETED** | 2026-12-03 | 271 / 271 passing |
| **18** | **Testing & Deployment Hardening** | **COMPLETED** | 2026-12-03 | 278 / 278 passing |

---

## Phase 02: Authentication & Organization Management Details

### Objectives & Deliverables
- **Authentication**: JWT access token + httpOnly rotating refresh token; bcrypt password hashing; rate-limited `/auth/login`; `/auth/refresh` rotation; `/auth/logout`; `/auth/me`; `/auth/change-password`.
- **User Management Foundation**: `User`, `RefreshToken`, and `UserStatus` (`ACTIVE`, `PENDING`, `SUSPENDED`).
- **Organization Management**: `Organization` model with types (`MUNICIPALITY`, `PRIVATE_COMPANY`) and statuses (`PENDING`, `ACTIVE`, `SUSPENDED`, `REJECTED`).
- **Organization Approval Workflow**: Super Admin approval, suspension, reactivation, and rejection with reason.
- **Tenant Data Isolation**: Backend data isolation enforcement where non-superadmin users can only view their own organization, and querying other organizations strictly returns 404 NOT FOUND.
- **Audit Logging**: `AuditLog` model and service recording logins, logouts, token refresh, organization registration, and status changes.
- **Frontend Features**:
  - `AuthProvider` context managing session state, credentials, and token attachment.
  - Interactive Login page with real authentication, redirect, and toast notifications.
  - Organization Registration page for municipalities and private companies.
  - Organization Management dashboard with search, status filtering, and Super Admin approval/suspension actions.
  - Header profile displaying authenticated user, role, active organization, and logout button.

### Verification Results
- `npm run typecheck`: **0 errors** across both workspaces
- `npm run lint`: **0 errors, 0 warnings** across both workspaces
- `npm test`: **69 passing tests** (37 backend tests, 32 frontend component tests)
- `npm run build`: Production builds succeeded cleanly for both `@ecotrack/server` and `@ecotrack/client`
- Database Seed: Initial admin and sample organizations verified via `npm run db:seed`.

---

## Phase 03: Roles & Permissions (RBAC) Details

### Objectives & Deliverables
- **Data Model & Schema**:
  - `Role` model supporting both system roles (`isSystem: true`, `organizationId: null`) and custom organization-scoped roles (`isSystem: false`, `organizationId: String`).
  - `Permission` model representing fine-grained permission codes and modules.
  - `RolePermission` join table connecting roles to permissions.
  - `MembershipRole` join table assigning multiple roles to an organization membership.
- **Seeded Permission Matrix**:
  - 36 standard permissions across 15 operational modules.
  - 9 predefined system roles (`SUPER_ADMIN`, `MUNICIPAL_ADMIN`, `COMPANY_ADMIN`, `OPERATIONS_MANAGER`, `SUPERVISOR`, `FINANCE_OFFICER`, `DRIVER`, `WASTE_COLLECTOR`, `CUSTOMER`).
  - Seed script populating permissions, system roles, role-permission links, and initial user role assignments.
- **Backend RBAC Middleware & Security**:
  - `requirePermission(permissionOrPermissions)` middleware enforcing access by verifying resolved user permissions.
  - `requireAnyPermission(permissions)` middleware allowing access if user possesses at least one matching permission.
  - Dynamic user permission resolution via `rolesService.resolveUserPermissions()`, attached to `req.user.permissions` and the `/auth/me` & `/auth/login` profiles.
  - Strict tenant isolation: organizations cannot view, modify, or delete custom roles belonging to other organizations (returns 404).
  - Immutability guards preventing deletion or unauthorized modification of system roles.
- **REST API Endpoints**:
  - `GET /api/v1/roles/permissions` (catalog of all 36 system permissions grouped by module).
  - `GET /api/v1/roles` (list system roles + organization-specific custom roles).
  - `GET /api/v1/roles/:id` (fetch single role with permissions).
  - `POST /api/v1/roles` (create custom role with permission assignments).
  - `PATCH /api/v1/roles/:id` (update role details and permissions).
  - `DELETE /api/v1/roles/:id` (delete custom role with cascade cleanup).
- **Frontend Features**:
  - `useAuth` hook extended with `hasPermission` and `hasAnyPermission` helpers.
  - `ProtectedRoute` wrapper guarding routes by permission requirement with access denied UI.
  - Sidebar navigation dynamic filtering: hides sections and navigation links when the user lacks required permissions.
  - `RolesPage` featuring:
    - Search and type filters (All, System, Custom).
    - Role cards displaying permissions count, assigned user count, and type badge.
    - View Permissions modal showing assigned permissions grouped by module.
    - Create Custom Role dialog allowing authorized users (`roles:manage`) to configure new roles with permission checkboxes.
    - Delete confirmation for custom roles.
- **Verification Results**:
  - `npm run typecheck`: **0 errors** across both workspaces
  - `npm run lint`: **0 errors, 0 warnings** across both workspaces
  - `npm test`: **84 passing tests** (49 server tests, 35 client tests)
  - `npm run build`: Production builds succeeded cleanly for both `@ecotrack/server` and `@ecotrack/client`.

---

## Phase 04: Dashboard & Analytics Details

### Objectives & Deliverables
- **Role-Tailored Analytics Engine**:
  - `dashboardService`: Computes role-specific metrics via database queries and scoping logic:
    - **Super Administrator Dashboard**: Total organizations, municipal vs. private company breakdown, total platform users, roles, audit trails, registration pipelines (active vs. pending), recent organizations, recent audit logs, and platform-wide waste volume & category distribution trends.
    - **Municipal Dashboard**: Scoped strictly to the caller's municipality (`organizationId`). Displays service coverage (districts, neighborhoods), total waste collected (tonnes), active teams and staff, available fleet, collection completion & on-time rates, monthly waste trends, collection run status distribution, and waste stream classification.
    - **Private Company Dashboard**: Scoped strictly to the caller's private company (`organizationId`). Displays monthly revenue, active customer accounts, subscriptions, fleet readiness, completed collections, monthly revenue trends, collection fulfillment counts, and commercial client waste stream distributions.
- **REST API Endpoint**:
  - `GET /api/v1/dashboard`: Authenticated endpoint automatically resolving the caller's role and organization context.
- **Frontend Dashboard Visualization**:
  - `SuperAdminDashboard`: Executive overview cards, registration pipeline metrics, SVG monthly collection bar charts, waste stream distribution bars, recent organizations table, and audit trail stream.
  - `MunicipalDashboard`: Jurisdiction banner, operational readiness KPIs, municipal collection trend chart, status distribution counts, and waste stream breakdown cards.
  - `CompanyDashboard`: Commercial KPIs (revenue, customers, completion rate), monthly revenue SVG bar chart, collection fulfillment chart, and client waste streams.
  - Preserved platform health infrastructure monitoring (API liveness, PostgreSQL readiness, uptime, auto-refresh).
- **Verification Results**:
  - `npm run typecheck`: **0 errors** across both workspaces
  - `npm run lint`: **0 errors, 0 warnings** across both workspaces
  - `npm test`: **91 passing tests** (53 server tests, 38 client tests)
  - `npm run build`: Production builds succeeded cleanly for both `@ecotrack/server` and `@ecotrack/client`.

---

## Phase 05: Geographic & Location Management Details

### Objectives & Deliverables
- **Spatial Data Hierarchy & Prisma Migration**:
  - `City`: Top-level administrative city/county entity with unique code, state, and country.
  - `District`: Administrative district mapped to parent city with composite unique constraint (`[cityId, code]`).
  - `Neighborhood`: Local community or borough zone with postal code and composite unique constraint (`[districtId, code]`).
  - `ServiceArea`: Operational waste management zone mapped to an organization and optional neighborhood, with status (`ACTIVE`, `INACTIVE`) and composite unique constraint (`[organizationId, code]`).
  - `CollectionLocation`: Geo-referenced waste collection station with precise GPS coordinates (`latitude`, `longitude`), street address, assigned service area, and location type (`RESIDENTIAL_BIN`, `COMMERCIAL_BIN`, `PUBLIC_DUMPSTER`, `RECYCLING_POINT`, `TRANSFER_STATION`).
  - Database migration applied: `20261128142329_add_geography_and_locations`.
- **Seeded Geographic Foundation**:
  - Seeded Nairobi/Metro City with Central and Westlands districts, Commercial CBD and Parklands neighborhoods.
  - Seeded municipal service area (`SA-MUN-CBD01`) and private company service area (`SA-PVT-WST01`).
  - Seeded geo-tagged public dumpster and commercial collection points with real coordinates.
- **Backend API & Strict Tenant Isolation**:
  - REST endpoints for cities, districts, neighborhoods, service areas, and collection locations.
  - Non-superadmin users querying or modifying service areas or collection locations belonging to other organizations strictly receive **404 NOT FOUND**.
  - All mutating actions recorded to `audit_logs`.
- **Frontend Geographic & Location Management UI**:
  - Created `GeographyPage.tsx` with 3 interactive views:
    - **Service Areas Tab**: Card list with jurisdiction metadata, status badges, collection point counts, and delete actions.
    - **Collection Points Tab**: Collection location cards with GPS coordinates (`latitude`, `longitude`), location type badges, direct Google Maps link, and delete action.
    - **Hierarchy Explorer Tab**: Hierarchical tree visualization of Cities → Districts → Neighborhoods.
    - **Modals**: Create Service Area modal and Register Collection Point modal with coordinate validation.
- **Verification Results**:
  - `npm run typecheck`: **0 errors** across both workspaces
  - `npm run lint`: **0 errors, 0 warnings** across both workspaces
  - `npm test`: **110 passing tests** (68 server tests, 42 client tests across 15 test files)
  - `npm run build`: Production builds succeeded cleanly for both `@ecotrack/server` and `@ecotrack/client`.

---

## Phase 06: Customer Management Details

### Objectives & Deliverables
- **Customer Data Models & Prisma Migration**:
  - `CustomerType` enum: `RESIDENTIAL`, `COMMERCIAL`, `INDUSTRIAL`, `INSTITUTIONAL`.
  - `CustomerStatus` enum: `ACTIVE`, `INACTIVE`, `SUSPENDED`.
  - `Customer` model: Organization-scoped customer entity with composite unique constraint (`[organizationId, customerNumber]`), contact information, type, status, and relationship to `CustomerAddress` and `Organization`.
  - `CustomerAddress` model: Multiple geo-referenced collection addresses per customer (`latitude`, `longitude`, `label`, `addressLine1`, `addressLine2`, `isPrimary`) linked to `ServiceArea` and `Neighborhood`.
  - Applied migration: `20261129071226_add_customer_management`.
- **Seeded Customer Records**:
  - Seeded realistic customer accounts for both `CleanFuture Waste Solutions` (`CUST-PVT-001`, Grand View Towers) and `Metro City Sanitation Board` (`CUST-MUN-001`, City Market Traders Association).
- **Backend API & Strict Tenant Isolation**:
  - Endpoints implemented:
    - `GET /api/v1/customers`: Paginated customer search, type filtering, and status filtering. Tenant-isolated.
    - `GET /api/v1/customers/:id`: Customer details with full addresses list. Cross-organization access returns 404 NOT FOUND.
    - `POST /api/v1/customers`: Register customer with optional initial collection address.
    - `PATCH /api/v1/customers/:id`: Update customer details.
    - `DELETE /api/v1/customers/:id`: Delete customer.
    - `POST /api/v1/customers/:id/addresses`: Add new collection address.
    - `PATCH /api/v1/customers/:id/addresses/:addressId`: Update address or set as primary.
    - `DELETE /api/v1/customers/:id/addresses/:addressId`: Delete address.
  - All mutating customer and address operations logged to `audit_logs`.
- **Frontend Customer Management UI**:
  - Created `CustomersPage.tsx`:
    - Summary metrics: Total Customers, Active Customers, Residential Units, Commercial & Industrial Generators.
    - Filter bar: Search input, Type filter pills (`All`, `Residential`, `Commercial`, `Industrial`, `Institutional`), Status filter dropdown.
    - Customer cards displaying customer number badge, name, type badge, status badge, contact person, phone, email, and primary address with location counts.
    - "Register Customer" modal dialog with customer metadata and optional initial collection location.
    - "Edit Customer" modal dialog.
    - "Customer Addresses" modal dialog with list of addresses, primary indicator, set primary action, delete action, and "Add New Address" form.
  - Mounted `/customers` route protected by `customers:view` permission.
- **Verification Results**:
  - `npm run typecheck`: **0 errors** across both workspaces
  - `npm run lint`: **0 errors, 0 warnings** across both workspaces
  - `npm test`: **132 passing tests** (85 server tests, 47 client tests across 17 test files)
  - `npm run build`: Production builds succeeded cleanly for both `@ecotrack/server` and `@ecotrack/client`.

---

## Phase 07: Waste Management Details

### Objectives & Deliverables
- **Waste Classification & Recording Schema (`20261201085433_add_waste_management`)**:
  - Enums: `MassUnit` (`KG`, `TONNE`), `HazardLevel` (`NON_HAZARDOUS`, `LOW`, `MODERATE`, `HIGH`, `CRITICAL`), `DisposalMethod` (`PENDING`, `LANDFILL`, `RECYCLING`, `COMPOSTING`, `INCINERATION`, `SPECIAL_TREATMENT`, `ENERGY_RECOVERY`).
  - `WasteCategory`: System-wide standard categories (`isSystem: true`) and organization-specific custom categories with color coding, `isHazardous`, and `isRecyclable` attributes.
  - `WasteType`: Granular waste streams linked to categories with `hazardLevel`, `defaultUnit`, and `handlingInstructions`.
  - `WasteRecord`: Tenant-isolated waste quantity log storing raw `quantity` + `unit` alongside normalized `quantityKg` for exact reporting, linked to `WasteCategory`, `WasteType`, `CollectionLocation`, `ServiceArea`, `User`, and disposal tracking fields (`disposalMethod`, `disposalFacility`, `disposedAt`, `disposalNotes`).
- **Seeded Data**:
  - Seeded all 9 standard system categories (Organic, Plastic, Paper & Cardboard, Glass, Metal, Electronic, Construction, General, Hazardous), 6 detailed waste types, and realistic municipal and private company waste/disposal records.
  - Granted `waste:view` and `waste:manage` permissions to `COMPANY_ADMIN` and `OPERATIONS_MANAGER`.
- **Backend REST API (`/api/v1/waste`)**:
  - Full CRUD for `/categories`, `/types`, and `/records`, plus real-time SQL aggregation endpoint `/reports/summary`.
  - Strict tenant data isolation (foreign tenant queries return `404 Not Found`; system categories/types protected from org edits with `403 Forbidden`; categories with active records protected from deletion with `409 Conflict`).
  - Complete audit logging across all mutations.
- **Frontend Waste Management UI**:
  - Built `WastePage.tsx` with summary KPI cards (Total Collected Tonnes/KG, Landfill Diversion Rate, Hazardous Waste Volume, Pending Disposal) and 3 tabs:
    - **Waste Records:** Filterable log of collected loads with unit-normalized display, disposal badges, "Record Waste" modal (with live KG ↔ Tonne conversion preview), and "Disposal Tracking" modal.
    - **Categories & Types:** Card grid showing all standard and custom categories, nested waste types with hazard badges, and creation modals for both.
    - **Waste Reports:** Visual breakdown bars by Category, Disposal Method, and Collection Location.
  - Mounted `/waste` route protected by `waste:view` permission.
- **Verification Results**:
  - `npm run typecheck`: **0 errors** across both workspaces
  - `npm run lint`: **0 errors, 0 warnings** across both workspaces
  - `npm test`: **152 passing tests** (100 server tests across 9 suites, 52 client tests across 10 suites)
  - `npm run build`: Production builds succeeded cleanly for both `@ecotrack/server` and `@ecotrack/client`.

---

## Phase 08: Collection Management Details

### Objectives & Deliverables
- **Collection Workflow Schema (`20261201114131_add_collection_management`)**:
  - Enums: `CollectionStatus` (`PENDING`, `APPROVED`, `SCHEDULED`, `ASSIGNED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`, `FAILED`), `CollectionPriority` (`LOW`, `NORMAL`, `HIGH`, `URGENT`), `CollectionRequestType` (`CUSTOMER_REQUEST`, `MUNICIPAL_SCHEDULED`, `PUBLIC_ON_DEMAND`, `EMERGENCY`).
  - `CollectionRequest`: Central operational entity linking `Organization`, `Customer`, `CustomerAddress`, `ServiceArea`, `CollectionLocation`, `WasteCategory`, `WasteType`, `User` (requester & approver), scheduling/dispatch metadata, estimated vs actual mass (`actualQuantityKg`), cancellation/failure tracking, and a 1:1 link to the auto-created `WasteRecord`.
  - `CollectionStatusHistory`: Immutable transition audit trail recording every state change (`fromStatus`, `toStatus`, `changedById`, `reason`, timestamp).
- **Seeded Collection Operations**:
  - Seeded multi-stage collection requests and status history timelines across both `Metro City Sanitation Board` (`COL-MUN-001` SCHEDULED, `COL-MUN-002` PENDING URGENT) and `CleanFuture Waste Solutions` (`COL-PVT-001` IN_PROGRESS, `COL-PVT-002` COMPLETED).
- **Backend State-Machine API (`/api/v1/collections`)**:
  - Enforced workflow state transitions via dedicated endpoints (`/approve`, `/schedule`, `/assign`, `/start`, `/complete`, `/cancel`, `/fail`) with `409 Conflict` guards against invalid state jumps or edits to finalized records.
  - Transaction-safe completion flow that normalizes collected mass (`KG`/`TONNE` → `actualQuantityKg`) and automatically creates a linked `WasteRecord` for live waste analytics.
  - Strict multi-tenant isolation (`404 Not Found` for cross-organization lookups/mutations) and full audit logging.
- **Frontend Collection Management UI**:
  - Built `CollectionsPage.tsx` with 4 KPI cards (Active Pipeline, Scheduled & Dispatched, Completed Collections, Collected Volume), status filter pills, priority filter, and contextual workflow action buttons per collection state.
  - Implemented interactive modals for Request Creation, Scheduling, Team & Vehicle Assignment, Completion Weighing (with auto WasteRecord linking), Cancellation/Failure Reason entry, and the full Collection History Timeline.
  - Mounted `/collections` route protected by `collections:view` permission.
- **Verification Results**:
  - `npm run typecheck`: **0 errors** across both workspaces
  - `npm run lint`: **0 errors, 0 warnings** across both workspaces
  - `npm test`: **175 passing tests** (118 server tests across 10 suites, 57 client tests across 11 suites)
  - `npm run build`: Production builds succeeded cleanly for both `@ecotrack/server` and `@ecotrack/client`.

---

## Phase 09: Schedule & Route Management Details

### Objectives & Deliverables
- **Schedule & Route Schema (`20261202081635_add_schedules_and_routes`)**:
  - Enums: `RouteStatus`, `RouteRunStatus`, `ScheduleFrequency` (`DAILY`, `WEEKLY`, `BIWEEKLY`, `MONTHLY`, `ONE_TIME`), `ScheduleTargetType` (`NEIGHBORHOOD`, `SERVICE_AREA`, `CUSTOMER`, `ROUTE`), `ScheduleStatus` (`ACTIVE`, `PAUSED`, `COMPLETED`, `CANCELLED`).
  - `CollectionRoute`, `RouteStop` (unique `[routeId, stopOrder]`), and `RouteRun` (live route execution & completion history).
  - `CollectionSchedule` with `daysOfWeek Int[]`, `dayOfMonth`, `startTime`/`endTime`, effective date range, and links to `CollectionRoute`, `Customer`, `Neighborhood`, `ServiceArea`, and `WasteCategory`.
- **Seeded Operations Data**:
  - Seeded municipal route `RT-MUN-CBD01` (with 2 stops & 1 completed run), private company route `RT-PVT-WST01` (with 2 stops & 1 completed run), and active recurring schedules `SCH-MUN-001` (Daily) and `SCH-PVT-001` (Mon/Wed/Fri).
- **Backend REST APIs (`/api/v1/routes` & `/api/v1/schedules`)**:
  - Full tenant-isolated CRUD for routes, ordered stops, route runs, and recurring schedules.
  - **Conflict Detection Engine**: Automatically detects and blocks (`409 Conflict`) overlapping active schedules that double-book the same vehicle plate, driver, or route across overlapping days and time windows.
  - **Schedule Calendar Endpoint**: Expands recurring schedules into multi-day calendar grids (`GET /api/v1/schedules/calendar`).
- **Frontend UI Pages**:
  - Built `SchedulesPage.tsx` (`/schedules`, guarded by `schedules:view`): KPI cards, filterable Schedule Directory with pause/resume controls, interactive 7-Day Calendar view, and Create Schedule modal with weekday picker and conflict alerts.
  - Built `RoutesPage.tsx` (`/routes`, guarded by `routes:view`): KPI cards, route cards with depot-to-depot metadata, Manage Ordered Stops modal, Route Run Start/Complete controls, and Execution History modal.
- **Verification Results**:
  - `npm run typecheck`: **0 errors** across both workspaces
  - `npm run lint`: **0 errors, 0 warnings** across both workspaces
  - `npm test`: **190 passing tests** (129 server tests across 11 suites, 61 client tests across 13 suites)
  - `npm run build`: Production builds succeeded cleanly for both `@ecotrack/server` and `@ecotrack/client`.

---

## Phase 10: Vehicle & Fleet Management Details

### Objectives & Deliverables
- **Fleet, Maintenance & Fuel Schema (`20261202095224_add_vehicle_fleet_management`)**:
  - Enums: `VehicleType` (8 fleet classes), `VehicleStatus` (`AVAILABLE`, `ASSIGNED`, `IN_SERVICE`, `UNDER_MAINTENANCE`, `OUT_OF_SERVICE`), `FuelType`, `MaintenanceType`, `MaintenanceStatus`.
  - `Vehicle`: Organization-scoped fleet inventory with unique `[organizationId, registrationNumber]`, payload capacity (`capacityTonnes`), odometer tracking, compliance expiry dates, and driver/team assignment fields.
  - `VehicleMaintenanceRecord` & `VehicleFuelRecord`: Full workshop repair logs and fuel consumption/cost logs linked to each vehicle.
- **Seeded Fleet Data**:
  - Seeded municipal fleet (`GK-A 204M` Compactor Assigned, `GK-B 311M` Tipper Under Maintenance) and private company fleet (`KDD 412T` Compactor Assigned, `KDJ 889Q` Skip Loader Available) with sample maintenance and fuel logs.
- **Backend REST API (`/api/v1/vehicles`) & Availability Guards**:
  - Full tenant-isolated CRUD for vehicles, maintenance logs, and fuel logs, plus real-time fleet KPIs (`/summary`).
  - **Strict Availability Guards**: Prevents assigning drivers (`POST /vehicles/:id/assign-driver`) or collection requests (`POST /collections/:id/assign`) to any vehicle with status `UNDER_MAINTENANCE` or `OUT_OF_SERVICE` (`409 Conflict`).
  - **Automatic Status Synchronization**: Logging `IN_PROGRESS` maintenance automatically transitions the vehicle to `UNDER_MAINTENANCE` (clearing active assignments); completing the last active maintenance automatically returns it to `AVAILABLE`.
  - Automatic fuel cost calculation (`liters × costPerLiter`) and monotonic odometer advancement.
- **Frontend Fleet Management UI**:
  - Built `VehiclesPage.tsx` (`/vehicles`, guarded by `vehicles:view`): KPI cards (Fleet Readiness %, Payload Capacity, Maintenance Spend, Fuel Consumed), status filter pills, disabled assignment guard indicators on unavailable vehicles, and interactive modals for Register Vehicle, Assign Driver, Maintenance Log, and Fuel Refill Log.
- **Verification Results**:
  - `npm run typecheck`: **0 errors** across both workspaces
  - `npm run lint`: **0 errors, 0 warnings** across both workspaces
  - `npm test`: **204 passing tests** (140 server tests across 12 suites, 64 client tests across 14 suites)
  - `npm run build`: Production builds succeeded cleanly for both `@ecotrack/server` and `@ecotrack/client`.

---

## Phase 11: Employee Management Details

### Objectives & Deliverables
- **Workforce & Collection Team Schema (`20261202110703_add_employee_management`)**:
  - Enums: `EmployeeDepartment`, `EmployeePosition`, `EmploymentStatus` (`ACTIVE`, `ON_LEAVE`, `SUSPENDED`, `TERMINATED`), `ShiftType` (`MORNING`, `AFTERNOON`, `NIGHT`, `ROTATIONAL`).
  - `Employee`: Organization-scoped workforce profile with composite unique `[organizationId, employeeNumber]`, optional 1:1 link to platform `User`, commercial driver license tracking (`licenseNumber`, `licenseClass`, `licenseExpiry`), shift, and emergency contacts.
  - `CollectionTeam` & `TeamMember`: Operational field squads with shift type, optional supervisor, and role-tagged crew roster (`[teamId, employeeId]` unique).
- **Seeded Workforce Data**:
  - Seeded municipal staff (`EMP-MUN-001` Joseph Mwangi, `EMP-MUN-002` Beatrice Atieno) + `TEAM-MUN-CBD1`, and private company staff (`EMP-CF-001` Daniel Ochieng, `EMP-CF-002` Grace Muthoni) + `TEAM-CF-ALPHA`.
- **Backend REST API (`/api/v1/employees` & `/api/v1/employees/teams`)**:
  - Full tenant-isolated CRUD for employees and collection teams, workforce summary KPIs with 60-day commercial driver license expiry alerts, and roster membership guards (`409 Conflict` blocking `SUSPENDED`/`TERMINATED` staff from joining active teams).
- **Frontend Workforce Management UI**:
  - Built `EmployeesPage.tsx` (`/employees`, guarded by `employees:view`): KPI cards (Active Workforce, Drivers/Collectors, Active Teams, License Alerts), 2 tabs (Workforce Directory with inline status selector & driver license alerts, and Collection Teams roster manager), plus modals for Register Employee, Create Team, and Add Team Member.
- **Verification Results**:
  - `npm run typecheck`: **0 errors** across both workspaces
  - `npm run lint`: **0 errors, 0 warnings** across both workspaces
  - `npm test`: **216 passing tests** (150 server tests across 13 suites, 66 client tests across 15 suites)
  - `npm run build`: Production builds succeeded cleanly for both `@ecotrack/server` and `@ecotrack/client`.

---

## Phase 12: Operational Assignments Details

### Objectives & Deliverables
- **Operational Assignments Schema (`20261202120124_add_operational_assignments`)**:
  - Enum: `AssignmentStatus` (`SCHEDULED`, `DISPATCHED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`).
  - `OperationalAssignment`: Unified dispatch model linking `Organization`, `CollectionTeam`, `Employee` (driver), `Vehicle`, `CollectionRoute`, and `CollectionRequest` with shift timing, dispatch/start/completion timestamps, and composite unique `[organizationId, assignmentCode]`.
- **Seeded Dispatch Operations**:
  - Seeded active dispatches for both `Metro City Sanitation Board` (`ASN-MUN-001` Dispatched) and `CleanFuture Waste Solutions` (`ASN-PVT-001` In Progress).
- **Backend Dispatch Engine (`/api/v1/assignments`)**:
  - **Vehicle Availability Guard**: Blocks (`409 Conflict`) assigning vehicles currently `UNDER_MAINTENANCE` or `OUT_OF_SERVICE`.
  - **Employee Eligibility Guard**: Blocks (`409 Conflict`) assigning drivers who are not `ACTIVE`.
  - **Same-Day Time-Window Double-Booking Guard**: Blocks (`409 Conflict`) overlapping active dispatches for the same vehicle, driver, or collection team.
  - **Live Fleet Synchronization**: Dispatching sets `AVAILABLE` vehicles to `ASSIGNED`, starting sets them to `IN_SERVICE`, and completing automatically releases them back to `AVAILABLE`.
- **Frontend Dispatch Board UI**:
  - Built `AssignmentsPage.tsx` (`/assignments`, guarded by `assignments:view`): KPI cards, status filter pills, contextual workflow buttons (`Dispatch`, `Start`, `Complete`, `Cancel`), and Create Operational Dispatch modal with real-time team/driver/vehicle/route selectors (disabling unavailable maintenance vehicles).
- **Verification Results**:
  - `npm run typecheck`: **0 errors** across both workspaces
  - `npm run lint`: **0 errors, 0 warnings** across both workspaces
  - `npm test`: **226 passing tests** (158 server tests across 14 suites, 68 client tests across 16 suites)
  - `npm run build`: Production builds succeeded cleanly for both `@ecotrack/server` and `@ecotrack/client`.

---

## Phase 13: Complaints & Illegal Dumping Details

### Objectives & Deliverables
- **Complaints & Illegal Dumping Schema (`20261202121833_add_complaints_and_illegal_dumping`)**:
  - Enums: `ComplaintCategory` (9 categories including `ILLEGAL_DUMPING`, `HAZARDOUS_SPILL`, `MISSED_COLLECTION`), `ComplaintSeverity` (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), `ComplaintStatus` (`OPEN`, `UNDER_INVESTIGATION`, `ASSIGNED`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`, `REJECTED`).
  - `Complaint`: Organization-scoped ticket with unique `[organizationId, ticketNumber]`, `isIllegalDumping` flag, GPS geo-tagging (`latitude`, `longitude`), reporter contact info, assigned inspector/team, and resolution timestamps.
  - `ComplaintComment`: Chronological investigation notes and public updates linked to `User`.
- **Seeded Cases**:
  - Seeded critical municipal illegal dumping hotspot `DMP-MUN-001` (geo-tagged River Road Drainage Reserve) and commercial missed-pickup complaint `CMP-PVT-001` (Grand View Towers).
- **Backend REST API (`/api/v1/complaints`)**:
  - Full tenant-isolated ticket intake, KPI summary (`/summary`), crew assignment (`/assign`), status resolution (`/status`), and threaded investigation comments (`/comments`).
- **Frontend Complaints & Illegal Dumping UI**:
  - Built `ComplaintsPage.tsx` (`/complaints`, guarded by `complaints:view`): KPI cards, filter tabs (`All Reports`, `Illegal Dumping`, `Service Complaints`), GPS Google Maps links on geo-tagged hotspots, and modals for Log Report, Assign Crew, Resolve Ticket, and Case Updates thread.
- **Verification Results**:
  - `npm run typecheck`: **0 errors** across both workspaces
  - `npm run lint`: **0 errors, 0 warnings** across both workspaces
  - `npm test`: **235 passing tests** (165 server tests across 15 suites, 70 client tests across 17 suites)
  - `npm run build`: Production builds succeeded cleanly for both `@ecotrack/server` and `@ecotrack/client`.

---

## Phase 14: Contracts & Subscriptions Details

### Objectives & Deliverables
- **Contracts & Service Plans Schema (`20261203043009_add_contracts_and_subscriptions`)**:
  - Enums: `BillingCycle` (`WEEKLY`, `MONTHLY`, `QUARTERLY`, `SEMI_ANNUAL`, `ANNUAL`, `ONE_TIME`), `PickupFrequency` (`DAILY`, `TWICE_WEEKLY`, `WEEKLY`, `BIWEEKLY`, `MONTHLY`, `ON_DEMAND`), `ContractStatus` (`DRAFT`, `ACTIVE`, `PAUSED`, `EXPIRED`, `CANCELLED`, `TERMINATED`), `ContractEventType` (`CREATED`, `ACTIVATED`, `PAUSED`, `RESUMED`, `RENEWED`, `PLAN_CHANGED`, `CANCELLED`, `TERMINATED`).
  - `ServicePlan`: Organization-scoped reusable waste collection tiers (`[organizationId, planCode]` unique) with target customer type, optional `WasteCategory`, pickup frequency, weight allowance (`includedWeightKg`), billing cycle, cycle price, and overage rate per kg.
  - `CustomerContract`: Organization-scoped recurring customer agreements (`[organizationId, contractNumber]` unique) linking `Customer`, `ServicePlan`, and `ServiceArea` with normalized Monthly Recurring Revenue (`monthlyEquivalentUsd`), term dates, `nextBillingDate`, `autoRenew`, `renewalCount`, SLA hours, and cancellation metadata.
  - `ContractEvent`: Immutable lifecycle audit timeline recording every creation, activation, pause, resumption, renewal, cancellation, and termination with actor tracking.
- **Seeded Commercial & Municipal Agreements**:
  - Granted `contracts:view` and `contracts:manage` to `MUNICIPAL_ADMIN` and `contracts:manage` to `FINANCE_OFFICER` (alongside `SUPER_ADMIN` and `COMPANY_ADMIN`).
  - Seeded CleanFuture Waste Solutions plans (`PLAN-CF-COM-PRO`, `PLAN-CF-RES-STD`) + active contract `CTR-CF-2026-001` (Grand View Towers, \$450/mo), and Metro City Sanitation Board plan (`PLAN-MUN-MKT-01`) + active agreement `CTR-MUN-2026-001` (City Market Traders Association, \$600/quarter, expiring within 30 days).
- **Backend REST API (`/api/v1/contracts`) & Lifecycle Guards**:
  - Full tenant-isolated CRUD for `/plans` and contracts plus live commercial KPIs (`/summary`: MRR, ARR, active counts, 30-day expiring-soon alert count).
  - Automatic plan pricing/cycle inheritance when enrolling a customer into an active service plan, with `409 Conflict` guards preventing enrollment into inactive plans, preventing deletion of plans linked to active/paused/draft contracts, and enforcing valid lifecycle transitions (`activate`, `pause`, `resume`, `renew`, `cancel`).
  - Strict multi-tenant isolation (`404 Not Found` for cross-organization lookups/mutations) and full `audit_logs` recording.
- **Frontend Contracts & Subscriptions UI**:
  - Built `ContractsPage.tsx` (`/contracts`, guarded by `contracts:view`): 4 KPI cards (Active Contracts, MRR/ARR, Active Service Plans, Expiring in 30 Days), 2 interactive tabs (**Subscriptions & Contracts** with status filters, expiring-soon badges, and inline Activate/Pause/Resume/Renew/Cancel/History controls; **Service Plans** catalog with activate/deactivate and delete controls), plus modals for Create Service Plan, Create Contract (auto-filling pricing on plan selection), Renew Contract, Cancel/Terminate Contract, and Contract Lifecycle History timeline.
- **Verification Results**:
  - `npm run typecheck`: **0 errors** across both workspaces
  - `npm run lint`: **0 errors, 0 warnings** across both workspaces
  - `npm test`: **246 passing tests** (174 server tests across 16 suites, 72 client tests across 18 suites)
  - `npm run build`: Production builds succeeded cleanly for both `@ecotrack/server` and `@ecotrack/client`.

---

## Phase 15: Billing & Payments Details

### Objectives & Deliverables
- **Billing, Invoicing & Payments Schema (`20261203054225_add_billing_and_payments`)**:
  - Enums: `InvoiceStatus` (`DRAFT`, `ISSUED`, `PARTIALLY_PAID`, `PAID`, `OVERDUE`, `VOID`, `CANCELLED`), `PaymentMethod` (`CASH`, `BANK_TRANSFER`, `MOBILE_MONEY`, `CREDIT_CARD`, `CHEQUE`, `ONLINE_PORTAL`), `PaymentStatus` (`COMPLETED`, `PENDING`, `FAILED`, `REFUNDED`).
  - `Invoice`: Organization-scoped billing document (`[organizationId, invoiceNumber]` unique) linking `Customer`, optional `CustomerContract`, and `User` (`issuedBy`) with subtotal, discount, tax rate/amount, total, `amountPaidUsd`, `balanceDueUsd`, `dueDate`, `paidAt`, and `voidReason`.
  - `InvoiceItem`: Itemized billing lines (`description`, `quantity`, `unit`, `unitPriceUsd`, `lineTotalUsd`) linked to `Invoice`.
  - `Payment`: Organization-scoped payment receipts (`[organizationId, receiptNumber]` unique) linking `Invoice`, `Customer`, and `User` (`recordedBy`) with method, external reference code, status, and payment timestamp.
- **Seeded Invoices & Receipts**:
  - Granted `billing:view` and `billing:manage` to `MUNICIPAL_ADMIN` alongside `SUPER_ADMIN`, `COMPANY_ADMIN`, and `FINANCE_OFFICER`.
  - Seeded CleanFuture Waste Solutions paid invoice `INV-CF-2026-001` (\$522.00, receipt `RCP-CF-2026-001` via Bank Transfer) and partially paid invoice `INV-CF-2026-002` (\$563.76 incl. 300 kg overage, \$250 paid via Mobile Money `RCP-CF-2026-002`, balance \$313.76), plus Metro City Sanitation Board overdue invoice `INV-MUN-2026-001` (\$600.00).
- **Backend REST API (`/api/v1/billing`) & Financial Guards**:
  - Full tenant-isolated endpoints for `/summary`, `/invoices`, `/invoices/generate-from-contract`, `/invoices/:id/issue`, `/invoices/:id/void`, `/payments`, `/payments/:id/refund`, and `/customers/:id/statement`.
  - **Overpayment & Status Guards**: Transaction-safe payment recording blocks payments against `DRAFT`/`VOID`/`PAID` invoices and rejects amounts exceeding `balanceDueUsd` (`409 Conflict`), automatically transitioning invoices through `ISSUED → PARTIALLY_PAID → PAID`.
  - **Refund & Void Integrity**: Refunding a payment atomically restores invoice `amountPaidUsd`, `balanceDueUsd`, and status; voiding an invoice with existing payments is blocked (`409 Conflict`).
  - Strict multi-tenant isolation (`404 Not Found` on cross-org access) and complete `audit_logs` tracking.
- **Frontend Billing & Payments UI (`/billing`)**:
  - Built `BillingPage.tsx` (`/billing`, guarded by `billing:view`): 4 KPI cards (Total Collected & Collection Rate %, Outstanding Balance, Overdue Receivables, Paid Invoices), 2 interactive tabs (**Invoices** with status pills and inline Issue / Record Payment / Void / Details controls; **Payment Receipts** ledger with Refund action), plus modals for Create Custom Invoice (with live tax/discount total preview), Bill Active Contract, Record Payment, Void Invoice, and Itemized Invoice Detail & Payment History.
- **Verification Results**:
  - `npm run typecheck`: **0 errors** across both workspaces
  - `npm run lint`: **0 errors, 0 warnings** across both workspaces
  - `npm test`: **256 passing tests** (182 server tests across 17 suites, 74 client tests across 19 suites)
  - `npm run build`: Production builds succeeded cleanly for both `@ecotrack/server` and `@ecotrack/client`.

---

## Phase 16: Notifications & Communication Details

### Objectives & Deliverables
- **Notifications, Broadcasts & Preferences Schema (`20261203061358_add_notifications_and_communication`)**:
  - Enums: `NotificationType` (10 categories), `NotificationPriority` (`LOW`, `NORMAL`, `HIGH`, `URGENT`), `NotificationChannel` (`IN_APP`, `EMAIL`, `SMS`).
  - `Notification`: Recipient-scoped alert record with optional `organizationId`, `senderId`, deep-link `actionUrl`, `entityType`/`entityId` deduplication keys, `isRead`, and `readAt`.
  - `Announcement`: Organization-scoped or platform-wide broadcast bulletin supporting optional `targetRoleCode` filtering and recipient delivery count tracking.
  - `NotificationPreference`: Per-user channel opt-in (`inAppEnabled`, `emailEnabled`, `smsEnabled`) and category subscription preferences (`billingAlerts`, `collectionAlerts`, `complaintAlerts`, `contractAlerts`, `fleetAlerts`, `announcementsEnabled`).
- **Seeded Alerts & Bulletins**:
  - Seeded realistic unread/read alerts across `superAdmin`, `municipalAdmin`, and `companyAdmin` referencing live complaints (`DMP-MUN-001`), expiring contracts (`CTR-MUN-2026-001`), overdue invoices (`INV-MUN-2026-001`), and payments (`RCP-CF-2026-002`), plus organization announcements and default user preferences.
- **Backend REST API (`/api/v1/notifications`) & Operational Alert Engine**:
  - Personal inbox endpoints (`GET /`, `/summary`, `PATCH /:id/read`, `POST /read-all`, `DELETE /:id`) strictly isolated to `recipientId === caller.id` (`404 Not Found` for cross-user access).
  - Preference endpoints (`GET /preferences`, `PATCH /preferences`).
  - Broadcast endpoints (`GET /announcements`, `POST /announcements`, `DELETE /announcements/:id`) with transaction-safe fan-out to eligible active staff respecting opt-out preferences and strict tenant isolation.
  - **Cross-Module Operational Alert Sweep (`POST /dispatch-alerts`)**: Scans live overdue invoices, contracts expiring within 30 days, critical/high illegal dumping hotspots, and driver licenses expiring within 60 days, generating deduplicated actionable notifications with direct module deep links.
- **Frontend Notification Bell & Communication Center UI**:
  - Added live `NotificationBell` component in `Topbar.tsx` with unread counter badge, quick dropdown preview, and Mark All Read control.
  - Built `NotificationsPage.tsx` (`/notifications`, linked in sidebar navigation) with 4 KPI cards, **Inbox** (filterable + unread toggle + Mark Read/All Read + Run Alert Scan), **Announcements** feed with Broadcast Announcement modal, and **Preferences** channel/category switches.
- **Verification Results**:
  - `npm run typecheck`: **0 errors** across both workspaces
  - `npm run lint`: **0 errors, 0 warnings** across both workspaces
  - `npm test`: **264 passing tests** (188 server tests across 18 suites, 76 client tests across 20 suites)
  - `npm run build`: Production builds succeeded cleanly for both `@ecotrack/server` and `@ecotrack/client`.

---

## Phase 17: Reporting & Analytics Details

### Objectives & Deliverables
- **Cross-Module Backend Reporting Engine (`/api/v1/reports`)**:
  - `GET /api/v1/reports/executive` (`reports:view`): Computes live multi-module analytics across Waste & Environmental Diversion, Collection Completion & Route Distance, Fleet Maintenance & Fuel Costs, Workforce Headcount & License Alerts, Contracts MRR/ARR & Revenue Collection Rate, and Complaint Resolution SLA — all strictly tenant-isolated and filterable by `from`/`to` dates.
  - `GET /api/v1/reports/financial` (`reports:view`): Computes Accounts Receivable aging buckets (`Current`, `1–30 Days`, `31–60 Days`, `60+ Days`), payment method totals, and per-customer billing & outstanding balance statements.
  - `GET /api/v1/reports/fleet` (`reports:view`): Computes per-vehicle operating cost analysis (maintenance spend, fuel liters/spend, odometer, dispatch count, total operating cost).
  - `GET /api/v1/reports/export` (`reports:export`): Streams Excel-compatible RFC 4180 CSV (with UTF-8 BOM) or JSON downloads for 6 datasets (`waste`, `collections`, `financial`, `fleet`, `complaints`, `contracts`), recording `REPORT_EXPORTED` events in `audit_logs`.
- **Frontend Reporting & Export Center UI (`/reports`)**:
  - Built `ReportsPage.tsx` (`/reports`, guarded by `reports:view`; exports gated by `reports:export`): Date range filter bar, Print/PDF button, 4 headline KPI cards, and 4 interactive tabs (**Executive & Waste**, **Financial & Aging**, **Fleet Cost Analysis**, and **Export Center**).
- **Verification Results**:
  - `npm run typecheck`: **0 errors** across both workspaces
  - `npm run lint`: **0 errors, 0 warnings** across both workspaces
  - `npm test`: **271 passing tests** (194 server tests across 19 suites, 77 client tests across 21 suites)
  - `npm run build`: Production builds succeeded cleanly for both `@ecotrack/server` and `@ecotrack/client`.

---

## Phase 18: Users, Settings, Audit Trail & Deployment Hardening Details

### Objectives & Deliverables
- **Backend User Management API (`/api/v1/users`)**:
  - Tenant-isolated staff user CRUD (`GET`, `GET /:id`, `POST`, `PATCH /:id`, `DELETE /:id`) with bcrypt password hashing, RBAC role validation, privilege-escalation guard blocking non-superadmins from assigning `SUPER_ADMIN` (`403`), self-suspension/self-deletion guards (`409`), cross-tenant `404` isolation, and full `audit_logs` recording.
- **Backend Settings & Security Audit Trail API (`/api/v1/settings`)**:
  - Organization profile read/update (`GET/PATCH /organization`), platform `SystemSetting` read/upsert (`GET /system`, Super Admin-only `PUT /system/:key`), and tenant-isolated security audit log viewer (`GET /audit-logs`, also granted to `COMPANY_ADMIN`).
- **Frontend Users & Settings UI (`/users`, `/settings`)**:
  - Built `UsersPage.tsx` (`/users`, guarded by `users:view`) and `SettingsPage.tsx` (`/settings`, guarded by `settings:view`) with Organization Profile editor, filterable Audit Logs viewer, and System & Security Hardening panel.
  - All 18 sidebar navigation modules are now 100% live with zero placeholder routes remaining.
- **Production Deployment & Hardening Assets**:
  - Created multi-stage `server/Dockerfile` (non-root `ecotrack` user, Prisma migrate deploy on boot, live `/api/v1/health` healthcheck), multi-stage `client/Dockerfile`, hardened `client/nginx.conf` (gzip, immutable asset caching, `X-Frame-Options: DENY`, `nosniff`, `/api/` reverse proxy, SPA fallback), `docker-compose.prod.yml`, `.dockerignore`, and finalized `docs/DEPLOYMENT_GUIDE.md`.
- **Final Platform Verification Results (All 18 Phases Complete)**:
  - `npm run typecheck`: **0 errors** across both workspaces
  - `npm run lint`: **0 errors, 0 warnings** across both workspaces
  - `npm test`: **278 passing tests** (199 server tests across 20 suites, 79 client tests across 23 suites)
  - `npm run build`: Production builds succeeded cleanly for both `@ecotrack/server` and `@ecotrack/client`.








