# Deployment Guide

> Phase 01 baseline. Hardened and completed in Phase 18.

## Build artifacts

```bash
npm ci
npm run build
```

- API: `server/dist/` → run with `node server/dist/server.js` (requires `server/node_modules` and generated Prisma client).
- Web: `client/dist/` → static files served by nginx / CDN.

## Production environment (server)

| Variable | Notes |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | e.g. `4000` (behind reverse proxy) |
| `DATABASE_URL` | dedicated least-privilege DB user; `?sslmode=require` for remote DBs |
| `CORS_ORIGINS` | exact production web origin(s), e.g. `https://app.ecotrack.example` |
| `TRUST_PROXY` | `true` when behind nginx/load balancer (correct client IPs for rate limiting) |
| `RATE_LIMIT_*` | tune to traffic |
| `LOG_LEVEL` | `info` |

Secrets are provided by the host's secret manager / environment, never committed.

## Database migrations

```bash
cd server && npx prisma migrate deploy
```

Run once per release before starting new API instances. Never use `migrate dev` in production.

## Reverse proxy (recommended topology)

```
https://app.example.com      → nginx → client/dist (SPA, fallback to index.html)
https://app.example.com/api  → nginx → Node API :4000
```

Serving the SPA and API from the same origin keeps auth cookies first-party (`SameSite=Strict`) and removes CORS in production.

## Health probes

- Liveness: `GET /api/v1/health` (restart if failing)
- Readiness: `GET /api/v1/health/ready` (remove from load balancer on 503)

## Backups (baseline)

- Nightly `pg_dump -Fc ecotrack_prod > ecotrack_YYYYMMDD.dump`, retained 30 days, stored off-host and encrypted.
- Enable WAL archiving / point-in-time recovery on managed PostgreSQL.
- Quarterly restore drill into a staging database (`pg_restore -d ecotrack_restore ...`).
