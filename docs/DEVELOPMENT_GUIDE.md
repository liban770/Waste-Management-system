# Development Guide

## Workflow rules

1. Read `PROJECT_MASTER_PROMPT.md` and `docs/MODULE_PROGRESS.md` first.
2. One phase at a time. A phase is done only when typecheck, lint, tests and manual verification pass and docs are updated.
3. Do not rewrite working code without a reason; extend existing components.

## Naming conventions

| Item | Convention | Example |
| --- | --- | --- |
| Backend module folder | kebab-case | `audit-logs/` |
| Backend files | `<module>.<layer>.ts` | `customers.service.ts` |
| React components | PascalCase file + export | `CustomerTable.tsx` |
| Hooks | `useX.ts` | `useCustomers.ts` |
| Zod schemas | `<thing>Schema` | `createCustomerSchema` |
| Permissions | `resource:action` | `collections:approve` |
| DB tables / columns | snake_case | `collection_requests.organization_id` |
| Env vars | UPPER_SNAKE | `RATE_LIMIT_MAX` |

## Adding a backend module

1. Prisma: add models (with `organizationId`, timestamps, indexes) → `npm run db:migrate -- --name <change>`. Update `docs/DATABASE_SCHEMA.md`.
2. Create `server/src/modules/<module>/`:
   - `<module>.schemas.ts` – Zod schemas for body/query/params.
   - `<module>.service.ts` – business logic; **every query filters by `organizationId`**; transactions for multi-step writes.
   - `<module>.controller.ts` – read `res.locals.validated`, call service, respond with `sendSuccess` / `sendPaginated` / `sendCreated`.
   - `<module>.routes.ts` – `authenticate`, `requirePermission`, `validate(...)`, controller.
3. Mount the router in `server/src/modules/index.ts`.
4. Tests in `server/tests/` (happy path, validation, authorization, cross-organization isolation).
5. Document endpoints in `docs/API_DOCUMENTATION.md`.

Throw `AppError.*` for expected failures; let unexpected errors bubble to the error handler (Express 5 forwards async rejections).

## Adding a frontend feature

1. `client/src/features/<feature>/` with `pages/`, `components/`, `hooks/`, `schemas/`, `api.ts`.
2. API calls through `apiClient`; server state via TanStack Query hooks with query-key factories.
3. Forms: React Hook Form + `zodResolver` + `FormField`.
4. Register routes in `routes/router.tsx` (replacing the placeholder) and keep `navigation.ts` in sync.
5. Reuse `components/ui` and `components/common`; add new shared components there rather than inside features.
6. Tests next to components (`*.test.tsx`).

## Local environment

| Service | URL |
| --- | --- |
| Web | http://localhost:5173 |
| API | http://localhost:4000/api/v1 |
| PostgreSQL | localhost:5432 / `ecotrack_dev` |
| Prisma Studio | `npm run db:studio` |

## Quality gates (run before finishing any change)

```bash
npm run typecheck && npm run lint && npm test && npm run build
```
