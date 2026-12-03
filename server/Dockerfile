# EcoTrack API — Production Multi-Stage Dockerfile
FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
COPY server/package.json ./server/
COPY client/package.json ./client/
RUN npm ci --workspace server --include-workspace-root=false

COPY server ./server
RUN npx --workspace server prisma generate
RUN npm run build --workspace server

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Non-root security user
RUN addgroup -S ecotrack && adduser -S ecotrack -G ecotrack

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/server/package.json ./server/package.json
COPY --from=builder /app/server/prisma ./server/prisma
COPY --from=builder /app/server/dist ./server/dist

USER ecotrack
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4000/api/v1/health || exit 1

CMD ["sh", "-c", "npx prisma migrate deploy --schema=server/prisma/schema.prisma && node server/dist/server.js"]
