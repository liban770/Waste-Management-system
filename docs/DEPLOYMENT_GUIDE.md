# EcoTrack Production Deployment & Hardening Guide

> Completed and verified in **Phase 18** across all 18 platform modules.

---

## 1. Quick Start with Docker Compose (Recommended)

EcoTrack ships with hardened multi-stage containers (`server/Dockerfile`, `client/Dockerfile`), an nginx SPA + API reverse proxy (`client/nginx.conf`), and `docker-compose.prod.yml`.

### Required Environment Variables
Create a secure `.env.prod` file (never commit it to Git) or inject via your secret manager:

```bash
POSTGRES_DB=ecotrack_prod
POSTGRES_USER=ecotrack
POSTGRES_PASSWORD=<strong-32+-char-db-password>
JWT_SECRET=<strong-64-char-random-hex>
COOKIE_SECRET=<strong-64-char-random-hex>
CORS_ORIGINS=https://app.ecotrack.example
WEB_PORT=8080
```

### Launch Stack
```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

The API container automatically runs `npx prisma migrate deploy` on boot before starting `node server/dist/server.js` as the non-root `ecotrack` user.

---

## 2. Manual Build & Bare-Metal Deployment

```bash
npm ci
npm run build
```

- **Backend API (`server/dist/`):**
  ```bash
  npx --workspace server prisma migrate deploy
  NODE_ENV=production node server/dist/server.js
  ```
- **Frontend SPA (`client/dist/`):** Serve static assets via nginx using [client/nginx.conf](../client/nginx.conf) with `/api/` proxied to the Node API on port `4000`.

---

## 3. Production Environment Variables (`server`)

| Variable | Required | Notes |
| --- | :---: | --- |
| `NODE_ENV` | Yes | Set to `production` |
| `PORT` | Yes | Defaults to `4000` (bind behind TLS-terminating reverse proxy) |
| `DATABASE_URL` | Yes | Least-privilege PostgreSQL credentials (`?sslmode=require` for managed DBs) |
| `JWT_SECRET` | Yes | Minimum 32+ random characters (rotate periodically) |
| `COOKIE_SECRET` | Yes | Minimum 32+ random characters for signed httpOnly cookies |
| `CORS_ORIGINS` | Yes | Comma-separated exact HTTPS origins (`https://app.ecotrack.example`) |
| `TRUST_PROXY` | Yes | Set `true` behind nginx / load balancer so rate limits use real client IPs |
| `LOG_LEVEL` | No | `info` (structured JSON via Pino) |

---

## 4. Security Hardening Checklist

- **Multi-Tenant Isolation:** Every organization-scoped API endpoint enforces tenant boundaries and returns `404 Not Found` (never `403`) on cross-tenant lookups to prevent ID enumeration.
- **RBAC Enforcement:** 40+ granular permissions enforced server-side via `requirePermission` / `requireAnyPermission` and client-side via `<ProtectedRoute>`.
- **Auth & Sessions:** Short-lived JWT access tokens + rotating `httpOnly` refresh tokens stored hashed (SHA-256) in PostgreSQL; bcrypt password hashing; rate-limited `/auth/login`.
- **HTTP Hardening:** Helmet CSP headers on API, strict `X-Frame-Options: DENY` / `nosniff` / `Referrer-Policy` headers on nginx, 1 MB JSON body limit, and Zod runtime input validation (`422`).
- **Audit Logging:** All security-sensitive mutations, approvals, billing events, exports, and settings updates are persisted to `audit_logs` and viewable in `/settings`.

---

## 5. Health Probes & Monitoring

- **Liveness probe:** `GET /api/v1/health` → returns `200 OK` with process uptime & version.
- **Readiness probe:** `GET /api/v1/health/ready` → verifies live PostgreSQL connectivity (`200 OK` or `503 Service Unavailable`).

---

## 6. Database Backups & Disaster Recovery

- Schedule nightly encrypted dumps:
  ```bash
  pg_dump -Fc "$DATABASE_URL" > "ecotrack_$(date +%Y%m%d).dump"
  ```
- Retain daily backups for 30 days off-host and enable PostgreSQL WAL archiving / Point-in-Time Recovery (PITR).
- Run quarterly restore drills into a staging database (`pg_restore --clean --if-exists -d ecotrack_staging ...`).
