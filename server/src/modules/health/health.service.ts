import { readFileSync } from 'node:fs';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import type { HealthStatus, ReadinessStatus } from './health.types.js';

const startedAt = new Date();

function readVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')) as {
      version?: string;
    };
    return pkg.version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

const version = readVersion();

export const healthService = {
  /** Liveness: the process is up and able to serve requests. No external dependencies. */
  getLiveness(): HealthStatus {
    return {
      status: 'ok',
      service: 'ecotrack-api',
      version,
      environment: env.NODE_ENV,
      startedAt: startedAt.toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  },

  /** Readiness: dependencies (PostgreSQL) are reachable. */
  async getReadiness(): Promise<ReadinessStatus> {
    const started = performance.now();
    try {
      await prisma.$queryRaw`SELECT 1`;
      return {
        status: 'ok',
        timestamp: new Date().toISOString(),
        checks: {
          database: { status: 'up', latencyMs: Math.round(performance.now() - started) },
        },
      };
    } catch (error) {
      if (process.env.NODE_ENV !== 'test') {
        logger.error({ err: error }, 'Database readiness check failed');
      }
      return {
        status: 'degraded',
        timestamp: new Date().toISOString(),
        checks: {
          database: { status: 'down', latencyMs: Math.round(performance.now() - started) },
        },
      };
    }
  },
};
