# System Architecture

## 1. Overview

```mermaid
flowchart LR
  Browser["React SPA (Vite)"] -- "HTTPS /api/v1 (JSON)" --> API["Express API"]
  API --> Prisma["Prisma Client"]
  Prisma --> PG[("PostgreSQL")]
  API -. "Phase 16+" .-> Ext["Email / SMS / WhatsApp"]
```

- **Single deployable API** serving all three environments (platform, municipal, private company). Behavior differs by the caller's organization type and permissions, not by separate apps.
- **Multi-tenancy model:** shared database, shared schema, row-level isolation via `organization_id` on every organization-owned table, enforced in backend services/middleware (Phase 02+).
- In development, Vite proxies `/api` to the API so the browser uses same-origin requests (simplifies cookies and CORS).

## 2. Backend layering

```
server/src/
  config/           env (Zod-validated), logger (Pino), database (Prisma singleton)
  common/
    errors/         AppError + error codes
    middleware/     requestLogger, rateLimiter, validate, notFound, errorHandler
    utils/          apiResponse helpers (envelopes, pagination)
    validators/     shared Zod schemas (pagination, uuid params)
  modules/
    index.ts        /api/v1 root router – mounts each module router
    <module>/
      <module>.routes.ts      HTTP wiring + middleware (auth, permission, validate)
      <module>.controller.ts  thin: read validated input → call service → send envelope
      <module>.service.ts     business rules, transactions, organization scoping
      <module>.schemas.ts     Zod request schemas
      <module>.types.ts       DTOs where needed
  app.ts            builds the Express app (testable, no listen)
  server.ts         bootstrap: DB connect, listen, graceful shutdown
server/prisma/      schema.prisma + migrations
```

### Request pipeline

1. `helmet` – secure headers (strict CSP for a JSON API).
2. `cors` – explicit origin allow-list (`CORS_ORIGINS`), credentials enabled.
3. `requestLogger` – Pino HTTP logs, `X-Request-Id` correlation (sanitized incoming id or new UUID).
4. Body parsers – JSON / urlencoded, 1 MB limit.
5. `apiRateLimiter` – global limit on `/api` (stricter `authRateLimiter` for credential routes in Phase 02).
6. Module routers under `/api/v1`.
7. `notFoundHandler` → `errorHandler` (normalizes AppError, Prisma, body-parser errors; never leaks internals).

### Planned cross-cutting middleware (Phase 02–03)

- `authenticate` – verifies JWT access token, loads user + active organization membership.
- `requirePermission('customers:create')` – checks the permission set resolved **from the database**.
- `organizationScope` – injects `organizationId` that services must use in every query. Super Admin bypass is a server-side permission check, never a client flag.
- `auditLog` service – append-only records for security-relevant actions.

## 3. Frontend architecture

```
client/src/
  components/ui/       shadcn/ui primitives (button, input, card, badge, alert, ...)
  components/common/   app-level reusable pieces (PageHeader, StatCard, StatusBadge, EmptyState, Logo)
  components/layout/   AppLayout, Sidebar, Topbar, Breadcrumbs, navigation config
  components/forms/    form helpers (FormField)
  components/tables/   data-table building blocks (Phase 02+)
  features/<feature>/  pages, components, hooks, schemas, api calls for one domain
  hooks/               cross-feature hooks
  lib/                 utils (cn), queryClient
  services/            apiClient (fetch wrapper aware of the API envelope) + shared services
  types/               shared TS types (API envelopes)
  routes/              paths, router, NotFoundPage
```

- **Server state** via TanStack Query (no global client store needed so far).
- **Forms** via React Hook Form + Zod resolvers.
- **Navigation** is data-driven (`navigation.ts`), each item declares a `permission` key; Phase 03 filters items by the authenticated user's permissions.

## 4. Key architectural decisions (ADR log)

| # | Decision | Rationale | Date |
| --- | --- | --- | --- |
| 1 | npm workspaces monorepo (`client`, `server`) | One install, shared scripts, independent deployables | Phase 01 |
| 2 | Prisma schema at `server/prisma/` (not `server/src/prisma/`) | Prisma CLI convention; avoids custom schema path config. Deviation from the spec's folder sketch | Phase 01 |
| 3 | Prisma **6.x** pinned | Stable `prisma-client-js` generator; avoids driver-adapter migration of newer majors | Phase 01 |
| 4 | Express 5 | Native async error propagation (no asyncHandler wrappers) | Phase 01 |
| 5 | Server ESM with `NodeNext` resolution | Native Node ESM; imports use `.js` extensions | Phase 01 |
| 6 | UUID primary keys | Non-enumerable identifiers; satisfies "never expose internal IDs unnecessarily" | Phase 01 |
| 7 | Validated values on `res.locals.validated` | Express 5 makes `req.query` read-only | Phase 01 |
| 8 | Health split into liveness `/health` and readiness `/health/ready` | Orchestrator-friendly probes; readiness returns 503 when DB is down | Phase 01 |
| 9 | Tailwind CSS v4 with CSS-first tokens | shadcn/ui v4-compatible; brand palette mapped to semantic variables | Phase 01 |
| 10 | Shared geography (planned) | Cities/districts as platform reference data; organizations linked via service areas to avoid duplication | Phase 05 (proposed) |

## 5. Future-proofing

- GPS tracking, live route monitoring, IoT bins: add a `telemetry` module and time-series tables; routes/vehicles already modeled as first-class entities.
- Mobile apps: the REST API with JWT is client-agnostic.
- Notifications channels: Notification module will use a channel abstraction (in-app first, then email/SMS/WhatsApp providers).
