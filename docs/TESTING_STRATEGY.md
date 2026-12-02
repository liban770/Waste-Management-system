# Testing Strategy

## Tooling

| Layer | Tools | Location |
| --- | --- | --- |
| Backend unit/integration | Vitest + Supertest | `server/tests/*.test.ts` |
| Frontend component | Vitest + Testing Library + jsdom | `client/src/**/*.test.tsx` |
| End-to-end (Phase 18) | Playwright | `e2e/` |

```bash
npm test                         # everything
npm run test --workspace server  # API only
npm run test --workspace client  # web only
```

## Backend

- Tests build the app with `createApp()` (no network listen) and call it via Supertest.
- `tests/setup.ts` forces `NODE_ENV=test`, silences logs and loads `server/.env`. If `DATABASE_URL` is missing, DB-backed tests are skipped (`ECOTRACK_SKIP_DB_TESTS`).
- From Phase 02: a dedicated `ecotrack_test` database, reset per run with `prisma migrate reset --force`; each test creates its own organizations/users.

## Frontend

- Render the real route tree with `renderApp(path)` (memory router + fresh QueryClient).
- Mock `fetch` with `vi.stubGlobal` – never call a real server from component tests.
- Query by role/label (accessibility-first selectors).

## Mandatory test categories (per phase as features land)

| Category | Examples |
| --- | --- |
| Validation | 422 with field details for invalid input |
| Authentication | login, refresh rotation, logout, locked/suspended accounts |
| Authorization | missing permission → 403; role matrix |
| **Tenant isolation** | Org A user requesting Org B record → 404; lists never include Org B rows |
| Transactions | partial failures roll back (assignments, payments) |
| Business rules | status transitions, vehicle availability, schedule conflicts, decimal money math |

**Acceptance requirement:** a user from Organization A must never access Organization B's private records – every organization-owned endpoint has an isolation test.

## E2E scenarios (Phase 18)

Organization registration → approval → user login → customer registration → collection request → assignment → completion → invoice → payment.

## Phase 01 coverage

- Server: health liveness/readiness (real DB + simulated outage), security headers, request ID, CORS allow/deny, 404/400/413/500 envelopes, validation middleware, pagination helpers.
- Client: login form validation & UX, navigation/active state/collapse persistence, 404 page, dashboard live status (healthy, degraded, offline), API client envelope handling, status badge mapping, uptime formatting.
