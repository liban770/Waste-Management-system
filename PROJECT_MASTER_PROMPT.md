# EcoTrack – Project Master Prompt

This file is the condensed, authoritative brief for any engineer or AI coding agent working on EcoTrack.
Read it, then `docs/MODULE_PROGRESS.md`, before changing code.

## Product

EcoTrack is a **hybrid multi-organization waste management platform**. One application serves:

1. **Central Platform Administration** – Super Administrator & Platform Support Administrator.
2. **Municipal Management Environment** – cities, districts, neighborhoods, public collection, illegal dumping, sanitation complaints.
3. **Private Company Management Environment** – customers, service plans, subscriptions, contracts, collection requests, invoices, payments.

Organization types: `MUNICIPALITY`, `PRIVATE_COMPANY`. Organization statuses: `PENDING`, `ACTIVE`, `SUSPENDED`, `REJECTED`.

## Fixed technical decisions

| Concern | Decision |
| --- | --- |
| Frontend | React + Vite + TypeScript, React Router, TanStack Query, React Hook Form, Zod, Tailwind CSS v4, shadcn/ui, Recharts, Lucide |
| Backend | Node.js + Express 5 + TypeScript (ESM, NodeNext) |
| Database | PostgreSQL via Prisma 6 |
| API | REST, base path `/api/v1`, standard JSON envelope |
| Auth (Phase 02) | JWT access token + rotating refresh token (httpOnly cookie), Argon2id hashing |
| Architecture | Feature-based frontend, modular backend (controller / service / routes / schemas per module) |

## 18 modules → 18 phases

| # | Module | Phase |
| --- | --- | --- |
| 01 | Authentication & Authorization | 02–03 |
| 02 | Organization Management | 02 |
| 03 | Dashboard & Analytics | 04 |
| 04 | Customer Management | 06 |
| 05 | Geographic & Location Management | 05 |
| 06 | Waste Management | 07 |
| 07 | Collection Management | 08 |
| 08 | Schedule Management | 09 |
| 09 | Route Management | 09 |
| 10 | Vehicle & Fleet Management | 10 |
| 11 | Employee Management | 11 |
| 12 | Assignment Management | 12 |
| 13 | Complaints & Illegal Dumping | 13 |
| 14 | Contracts & Subscriptions | 14 |
| 15 | Billing & Payments | 15 |
| 16 | Notifications & Communication | 16 |
| 17 | Reports & Analytics | 17 |
| 18 | Settings & Audit Logs | 18 (audit logging infrastructure starts in Phase 02) |

Phase 01 = Project Foundation. Phase 18 = Testing & Deployment hardening.

## Non-negotiable rules

1. Read the docs and inspect the codebase before modifying anything.
2. Implement **one phase at a time**; never proceed without verifying the current phase.
3. Never rewrite working modules unnecessarily; never duplicate components.
4. Business logic lives in backend **services**; controllers stay thin.
5. Validate every input with Zod (backend is the source of truth; frontend validation is UX only).
6. Every organization-owned record carries `organizationId`; every query is scoped by the caller's organization.
   **A user from Organization A must never access Organization B's private records.**
7. Never infer privileges (especially Super Admin) from a frontend label; the backend resolves permissions from the database.
8. Use transactions for multi-step critical operations; use `Decimal` for money; soft-delete records that need history.
9. Never expose internal details (stack traces, SQL) or sensitive data (password hashes, tokens).
10. No fake production data, no nonfunctional buttons, no hard-coded dashboard numbers.
11. Test every API and workflow you implement; fix errors before moving on.
12. Update documentation (`docs/*`) and `docs/MODULE_PROGRESS.md` whenever something changes.

## Phase completion report template

- Features implemented
- Files created
- Files modified
- Database changes
- API endpoints
- Tests performed
- Test results
- Known issues
- Next phase

## Open questions / ambiguities to resolve before the relevant phase

| Topic | Question | Needed by |
| --- | --- | --- |
| Customer accounts | Can one customer person be a customer of several organizations (one login, multiple `CustomerAccount`s)? Current plan: yes. | Phase 02/06 |
| Self-registration | Do customers self-register publicly, and how do they pick an organization? | Phase 02/06 |
| Geography ownership | Are cities/districts shared platform-wide reference data (owned by Super Admin) with organizations assigned via service areas? Current plan: yes, to avoid duplicated geography. | Phase 05 |
| Currency | Single currency per organization (configurable) vs. multi-currency invoices. Current plan: one currency per organization. | Phase 15 |
| Payment providers | Which local payment services (e.g. mobile money) must be supported first? | Phase 15 |
| Tax | Are taxes (VAT) applied on invoices, and per-organization rates? | Phase 15 |
| File storage | Local disk vs. S3-compatible storage for complaint photos in production. | Phase 13 |
