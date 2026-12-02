# EcoTrack

**Hybrid Waste Management Platform** for municipalities and private waste management companies.

EcoTrack connects platform administrators, municipal sanitation departments, private waste companies, employees and customers through one multi-organization system: collections, schedules, routes, fleet, workforce, customers, contracts, billing, complaints and analytics.

> **Current status:** Phase 01 – Project Foundation ✅ (see [docs/MODULE_PROGRESS.md](docs/MODULE_PROGRESS.md))

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, TypeScript, React Router, TanStack Query, React Hook Form, Zod, Tailwind CSS v4, shadcn/ui, Lucide, Recharts (Phase 04) |
| Backend | Node.js 20+, Express 5, TypeScript (ESM), Zod, Pino, Helmet, express-rate-limit |
| Database | PostgreSQL 14+ (developed on 18), Prisma ORM 6 |
| Testing | Vitest, Supertest, Testing Library |

## Repository layout

```
.
├── client/                 # React SPA (feature-based architecture)
├── server/                 # Express REST API (modular architecture)
│   └── prisma/             # Prisma schema + migrations
├── docs/                   # Architecture, API, DB, workflows, progress
├── PROJECT_MASTER_PROMPT.md
└── package.json            # npm workspaces root
```

## Quick start

### Prerequisites

- Node.js **20+** and npm 10+
- PostgreSQL **14+** running locally (or reachable over the network)

### 1. Install dependencies

```bash
npm install
```

### 2. Create the database

```sql
-- as a PostgreSQL superuser (psql -U postgres)
CREATE ROLE ecotrack WITH LOGIN PASSWORD 'choose_a_strong_password' CREATEDB;
CREATE DATABASE ecotrack_dev OWNER ecotrack;
```

`CREATEDB` is required in development because `prisma migrate dev` creates a temporary shadow database.

### 3. Configure environment

```bash
cp server/.env.example server/.env    # then edit DATABASE_URL
cp client/.env.example client/.env    # optional, defaults work
```

### 4. Apply migrations

```bash
npm run db:migrate
```

### 5. Run

```bash
npm run dev:server   # API  → http://localhost:4000/api/v1
npm run dev:client   # Web  → http://localhost:5173
```

Verify: `GET http://localhost:4000/api/v1/health` and `GET http://localhost:4000/api/v1/health/ready`.

## Scripts (root)

| Script | Description |
| --- | --- |
| `npm run dev:server` / `dev:client` | Start API / web app in watch mode |
| `npm run build` | Production build of server and client |
| `npm run typecheck` | Strict TypeScript check of both workspaces |
| `npm run lint` | ESLint both workspaces |
| `npm test` | Run all server and client tests |
| `npm run db:migrate` | Create/apply Prisma migrations (dev) |
| `npm run db:generate` | Regenerate Prisma client |
| `npm run db:studio` | Open Prisma Studio |

## Documentation

| Document | Purpose |
| --- | --- |
| [SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) | High-level architecture, layering, decisions |
| [DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) | Schema conventions, entities, change log |
| [API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) | REST conventions, envelopes, endpoints |
| [USER_ROLES_AND_PERMISSIONS.md](docs/USER_ROLES_AND_PERMISSIONS.md) | RBAC model |
| [BUSINESS_WORKFLOWS.md](docs/BUSINESS_WORKFLOWS.md) | Municipal, company and customer workflows |
| [UI_DESIGN_SYSTEM.md](docs/UI_DESIGN_SYSTEM.md) | Brand, tokens, components |
| [DEVELOPMENT_GUIDE.md](docs/DEVELOPMENT_GUIDE.md) | Conventions and how to add a module |
| [DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) | Production configuration and backups |
| [TESTING_STRATEGY.md](docs/TESTING_STRATEGY.md) | Test levels and acceptance criteria |
| [MODULE_PROGRESS.md](docs/MODULE_PROGRESS.md) | Phase-by-phase progress report |
| [PROJECT_MASTER_PROMPT.md](PROJECT_MASTER_PROMPT.md) | Master specification and rules for AI agents |
