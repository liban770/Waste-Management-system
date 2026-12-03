# EcoTrack — Hybrid Waste Management Platform

[![Status](https://img.shields.io/badge/Roadmap-18%2F18%20Phases%20Complete-10b981?style=flat-square)](#key-capabilities--implemented-modules)
[![Tests](https://img.shields.io/badge/Tests-278%2F278%20Passing-10b981?style=flat-square)](#available-scripts)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7%20Strict-3178c6?style=flat-square)](#technology-stack)
[![React](https://img.shields.io/badge/React-19%20%2B%20Vite%206-61dafb?style=flat-square)](#technology-stack)
[![Prisma](https://img.shields.io/badge/PostgreSQL%20%2B%20Prisma-6.x-2d3748?style=flat-square)](#technology-stack)
[![Docker](https://img.shields.io/badge/Docker-Production%20Ready-2496ed?style=flat-square)](#production-deployment-docker)

**EcoTrack** is an enterprise-grade, multi-tenant **Hybrid Waste Management Platform** built to unify sanitation and waste collection operations for **Municipalities**, **Private Waste Management Companies**, and **Platform Super Administrators** in a single platform with strict tenant data isolation, database-backed RBAC, live operational workflows, billing, cross-module reporting, and production Docker hardening.

---

## Architecture Overview

```mermaid
flowchart LR
    Browser["Web Client (React 19 + Vite + Tailwind v4)"] -->|HTTPS / SPA + /api Proxy| Nginx["Nginx Reverse Proxy"]
    Nginx -->|/api/v1/*| API["Express 5 REST API (TypeScript)"]
    API -->|Prisma ORM| DB[("PostgreSQL Database")]
    API -->|Structured Logs| Pino["Pino JSON Logger"]
    API -->|Security Trail| Audit[("audit_logs")]
```

---

## Key Capabilities & Implemented Modules

EcoTrack is built as a modular full-stack TypeScript monorepo (`@ecotrack/server` + `@ecotrack/client`) with **all 18 end-to-end phases live**, **15 PostgreSQL migrations**, **22 backend domain modules**, and **278 passing automated tests**:

| Phase | Module | Capabilities |
| :---: | :--- | :--- |
| **01** | **Project Foundation** | Monorepo workspaces, Express 5 REST API, React 19 + Vite + Tailwind v4 SPA, liveness (`/health`) & readiness (`/health/ready`) probes, Pino structured logging, rate limiting, and standardized API envelopes. |
| **02** | **Authentication & Organizations** | JWT access tokens + `httpOnly` rotating refresh tokens, bcrypt hashing, multi-organization onboarding (`MUNICIPALITY` & `PRIVATE_COMPANY`), Super Admin approval/suspension/rejection workflows, and append-only audit logs. |
| **03** | **Roles & Permissions (RBAC)** | 40 atomic `resource:action` permissions across 15+ operational domains, 9 seeded system roles, custom organization-scoped role creation, server-side permission middleware (`requirePermission`), and permission-filtered navigation. |
| **04** | **Dashboard & Analytics** | Role-tailored dashboards for **Super Administrators** (platform pipeline, audit feed, global waste metrics), **Municipalities** (jurisdiction coverage, tonnage, completion rates), and **Private Companies** (commercial revenue, active accounts, fulfillment). |
| **05** | **Geography & Locations** | Administrative hierarchy (`City` → `District` → `Neighborhood`), organization-scoped `ServiceArea` zones, and GPS-tagged `CollectionLocation` points (`RESIDENTIAL_BIN`, `COMMERCIAL_BIN`, `PUBLIC_DUMPSTER`, `RECYCLING_POINT`, `TRANSFER_STATION`). |
| **06** | **Customer Management** | Organization-scoped customer directory (`RESIDENTIAL`, `COMMERCIAL`, `INDUSTRIAL`, `INSTITUTIONAL`), status lifecycle, and multiple geo-referenced collection addresses per customer with primary address designation. |
| **07** | **Waste Management** | 9 standard system waste categories + custom categories, granular waste types with hazard levels (`NON_HAZARDOUS` to `CRITICAL`), unit-normalized (`KG`/`TONNE` → `quantityKg`) recording, landfill diversion rate KPIs, and disposal tracking. |
| **08** | **Collection Management** | Full state-machine collection lifecycle (`PENDING` → `APPROVED` → `SCHEDULED` → `ASSIGNED` → `IN_PROGRESS` → `COMPLETED` / `CANCELLED` / `FAILED`), immutable status history timeline, and transaction-safe auto `WasteRecord` creation on completion. |
| **09** | **Schedules & Routes** | Depot-to-depot collection routes with ordered stops (`RouteStop`), live execution tracking (`RouteRun`), recurring schedules (`DAILY`, `WEEKLY`, `BIWEEKLY`, `MONTHLY`, `ONE_TIME`), 7-day calendar expansion, and double-booking conflict detection (`409`). |
| **10** | **Vehicle & Fleet Management** | Fleet inventory across 8 vehicle classes, compliance expiry tracking, workshop maintenance logs, fuel consumption & cost logs, automatic `UNDER_MAINTENANCE` status synchronization, and dispatch availability guards. |
| **11** | **Employee Management** | Workforce profiles with department/position/shift tracking, 60-day commercial driver license expiry alerts, and operational `CollectionTeam` crew rosters with active-status eligibility guards. |
| **12** | **Operational Assignments** | Unified dispatch board linking `CollectionTeam`, `Employee` (driver), `Vehicle`, `CollectionRoute`, and `CollectionRequest`, with same-day time-window conflict guards and automatic vehicle status sync (`ASSIGNED` → `IN_SERVICE` → `AVAILABLE`). |
| **13** | **Complaints & Illegal Dumping** | Citizen & customer complaint ticketing plus GPS-tagged illegal dumping hotspot reporting (`isIllegalDumping`), severity triage (`LOW` to `CRITICAL`), cleanup crew assignment, resolution tracking, and threaded investigation comments. |
| **14** | **Contracts & Subscriptions** | Reusable `ServicePlan` catalog with weight allowances & overage rates, recurring `CustomerContract` agreements with normalized MRR/ARR tracking, 30-day expiry alerts, lifecycle state transitions (`activate`, `pause`, `resume`, `renew`, `cancel`), and immutable `ContractEvent` history. |
| **15** | **Billing & Payments** | Itemized `Invoice` management, one-click contract billing, exact subtotal/discount/tax math, transaction-safe `Payment` receipt recording with overpayment guard (`409`), automatic `PARTIALLY_PAID`/`PAID` transitions, refunds, voids, and customer statements. |
| **16** | **Notifications & Communication** | Live header `NotificationBell` with unread counter, personal notification inbox, per-user delivery channel & category preferences, organization/platform-wide broadcast announcements, and cross-module operational alert scanning (`POST /dispatch-alerts`). |
| **17** | **Reporting & Analytics** | Cross-module executive analytics, accounts receivable aging buckets (`Current`, `1–30d`, `31–60d`, `60+d`), per-vehicle fleet operating cost analysis, print/PDF support, and Excel-ready UTF-8 BOM CSV + JSON exports across 6 datasets. |
| **18** | **Users, Settings & Hardening** | Tenant-isolated staff user provisioning & RBAC role assignment (`/users`), organization profile & platform `SystemSetting` management, security `audit_logs` viewer (`/settings`), multi-stage Dockerfiles, hardened Nginx config, and `docker-compose.prod.yml`. |

---

## Technology Stack

### Backend (`server/`)
- **Runtime & Framework:** Node.js (`>= 20`), Express 5 (native ESM, TypeScript 5.7)
- **Database & ORM:** PostgreSQL (`>= 15`), Prisma ORM 6.x (15 incremental SQL migrations)
- **Authentication & Security:** JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, `cookie-parser`
- **Validation & Logging:** Zod request schemas (`422` structured validation errors), Pino + `pino-http` structured JSON logging
- **Testing:** Vitest + Supertest (**199 passing tests** across 20 suites)

### Frontend (`client/`)
- **Framework & Build:** React 19, Vite 6, TypeScript 5.7
- **Routing & State:** React Router v7, TanStack React Query v5
- **Forms & Validation:** React Hook Form + `@hookform/resolvers` + Zod
- **Styling & UI:** Tailwind CSS v4, Radix UI / shadcn-compatible primitives, Lucide React icons, Sonner toast notifications
- **Testing:** Vitest + React Testing Library + jsdom (**79 passing tests** across 23 suites)

---

## Multi-Tenancy & Security Model

1. **Row-Level Tenant Isolation:** Every organization-owned record carries an `organizationId`. Backend services strictly scope queries to the caller's active organization. Cross-organization lookups or mutations return **`404 Not Found`** (never `403`) to prevent resource ID enumeration.
2. **Database-Resolved RBAC:** User permissions are resolved dynamically from `OrganizationMembership` → `MembershipRole` → `RolePermission` → `Permission` on the server. Non-superadmin users are strictly blocked (`403`) from assigning `SUPER_ADMIN` roles or modifying platform-wide settings.
3. **Immutable Audit Trail:** Every authentication event, approval, operational dispatch, billing transaction, report export, and configuration update is recorded in `audit_logs` with actor ID, organization ID, action code, entity metadata, IP address, and user agent.

---

## Repository Structure

```text
.
├── client/                     # React 19 + Vite + Tailwind v4 Frontend SPA
│   ├── Dockerfile              # Multi-stage production Nginx image
│   ├── nginx.conf              # Hardened SPA + /api reverse proxy configuration
│   └── src/
│       ├── components/         # UI primitives (ui/), layout (Sidebar, Topbar), common widgets
│       ├── features/           # All 18 live domain modules (auth, dashboard, geography, customers,
│       │                       #   waste, collections, schedules, routes, vehicles, employees,
│       │                       #   assignments, complaints, contracts, billing, notifications,
│       │                       #   reports, organizations, roles, users, settings)
│       ├── hooks/              # Shared React hooks (useMediaQuery, useSystemHealth)
│       ├── lib/                # TanStack Query client & utility helpers
│       ├── routes/             # Application router & route path definitions
│       ├── services/           # Typed API client & domain service wrappers
│       └── types/              # Shared TypeScript API & auth interfaces
├── server/                     # Node.js + Express 5 + Prisma Backend API
│   ├── Dockerfile              # Multi-stage non-root production Node 20 image
│   ├── prisma/
│   │   ├── migrations/         # 15 PostgreSQL schema migrations
│   │   ├── schema.prisma       # Complete multi-tenant relational data model
│   │   └── seed.ts             # Idempotent database seed (roles, permissions, orgs, sample data)
│   ├── src/
│   │   ├── common/             # AppError, middleware (auth, validate, rateLimiter), API envelopes
│   │   ├── config/             # Zod env loader, Prisma singleton, Pino logger
│   │   ├── modules/            # 22 REST API domain modules (/api/v1/*)
│   │   ├── app.ts              # Express application factory
│   │   └── server.ts           # HTTP server bootstrap & graceful shutdown
│   └── tests/                  # 20 Supertest + Vitest backend test suites (199 tests)
├── docs/                       # Architecture, API, Database Schema, Deployment & Progress docs
├── docker-compose.prod.yml     # Full production stack (PostgreSQL + API + Nginx Web)
├── .dockerignore               # Optimized Docker build context exclusions
├── .env.example                # Environment variable template
└── package.json                # Root npm workspaces configuration
```

---

## Getting Started (Local Development)

### 1. Prerequisites
- **Node.js** `>= 20.0.0` and **npm** `>= 10.0.0`
- **PostgreSQL** `>= 15` running locally or via Docker

### 2. Install Dependencies
From the repository root, install dependencies for both `server` and `client` workspaces:

```bash
npm install
```

### 3. Configure Environment Variables
Copy `server/.env.example` to `server/.env` (and optionally `client/.env.example` to `client/.env`) and configure your PostgreSQL connection string and secrets:

```dotenv
NODE_ENV=development
PORT=4000
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ecotrack_dev?schema=public"

JWT_SECRET="replace-with-a-strong-32-char-minimum-secret-key"
JWT_EXPIRES_IN="15m"
REFRESH_TOKEN_EXPIRES_DAYS=7
COOKIE_SECRET="replace-with-a-strong-cookie-signing-secret"

CORS_ORIGINS="http://localhost:5173"
TRUST_PROXY=false
LOG_LEVEL="info"
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX=120
```

### 4. Run Database Migrations & Seed Sample Data
Generate the Prisma client, apply all PostgreSQL migrations, and seed the platform with default roles, permissions, organizations, and realistic sample records across all modules:

```bash
npm run db:generate
npm run db:migrate
npm run db:seed --workspace server
```

### 5. Start the Development Servers
Run the backend API (`http://localhost:4000`) and the Vite frontend (`http://localhost:5173`) in two terminals:

```bash
# Terminal 1: Start Express API on port 4000
npm run dev:server

# Terminal 2: Start React Vite SPA on port 5173 (proxies /api -> localhost:4000)
npm run dev:client
```

---

## Production Deployment (Docker)

Deploy the entire production stack (PostgreSQL + auto-migrating API + hardened Nginx Web SPA) with Docker Compose:

```bash
# 1. Create a secure .env.prod with POSTGRES_PASSWORD, JWT_SECRET, COOKIE_SECRET, CORS_ORIGINS
# 2. Build and launch the stack
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

See [`docs/DEPLOYMENT_GUIDE.md`](./docs/DEPLOYMENT_GUIDE.md) for bare-metal builds, TLS reverse proxy configuration, health probes, and PostgreSQL backup/recovery runbooks.

---

## Default Seeded Demo Accounts

After running `npm run db:seed --workspace server`, sign in at `http://localhost:5173/login` with any of these seeded personas:

| Role / Persona | Organization | Email | Password |
| :--- | :--- | :--- | :--- |
| **Super Administrator** | *Platform-Wide Scope* | `superadmin@ecotrack.gov` | `Admin@EcoTrack2026!` |
| **Municipal Administrator** | Metro City Sanitation Board (`MUNICIPALITY`) | `municipal.admin@metrocity.gov` | `Admin@EcoTrack2026!` |
| **Company Administrator** | CleanFuture Waste Solutions (`PRIVATE_COMPANY`) | `company.admin@cleanfuture.com` | `Admin@EcoTrack2026!` |

---

## Available Scripts

Run these scripts from the monorepo root:

| Command | Description |
| :--- | :--- |
| `npm run dev:server` | Start the backend Express API with `tsx watch` hot-reloading on port `4000` |
| `npm run dev:client` | Start the frontend Vite dev server on port `5173` |
| `npm run build` | Compile TypeScript and build production bundles for both `server` and `client` |
| `npm run typecheck` | Run strict TypeScript typechecking (`tsc --noEmit`) across both workspaces |
| `npm run lint` | Run ESLint across `server` and `client` (0 errors, 0 warnings) |
| `npm test` | Execute all **278** backend and frontend automated tests via Vitest |
| `npm run db:migrate` | Run Prisma migrations in development (`prisma migrate dev`) |
| `npm run db:generate` | Regenerate the Prisma TypeScript client |
| `npm run db:studio` | Launch Prisma Studio to inspect PostgreSQL tables in the browser |

---

## Documentation Index

Detailed engineering and product documentation is maintained in the [`docs/`](./docs) directory:

- [`docs/SYSTEM_ARCHITECTURE.md`](./docs/SYSTEM_ARCHITECTURE.md) — Monorepo layering, request pipeline, multi-tenancy, and ADR log
- [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md) — Entity relationships, tables, enums, and multi-tenant indexing conventions
- [`docs/API_DOCUMENTATION.md`](./docs/API_DOCUMENTATION.md) — Complete REST API reference for all 21 endpoint groups (`/api/v1/*`)
- [`docs/USER_ROLES_AND_PERMISSIONS.md`](./docs/USER_ROLES_AND_PERMISSIONS.md) — RBAC permission matrix and tenant isolation rules
- [`docs/BUSINESS_WORKFLOWS.md`](./docs/BUSINESS_WORKFLOWS.md) — End-to-end operational state machines and domain invariants
- [`docs/UI_DESIGN_SYSTEM.md`](./docs/UI_DESIGN_SYSTEM.md) — EcoTrack design tokens, color palette, typography, and component standards
- [`docs/DEVELOPMENT_GUIDE.md`](./docs/DEVELOPMENT_GUIDE.md) — Naming conventions, how to add modules, and quality gates
- [`docs/TESTING_STRATEGY.md`](./docs/TESTING_STRATEGY.md) — Testing pyramid, cross-tenant isolation tests, and coverage standards
- [`docs/DEPLOYMENT_GUIDE.md`](./docs/DEPLOYMENT_GUIDE.md) — Docker Compose, Nginx reverse proxy, security hardening, health probes, and backups
- [`docs/MODULE_PROGRESS.md`](./docs/MODULE_PROGRESS.md) — Full 18/18 phase delivery log and verification metrics
