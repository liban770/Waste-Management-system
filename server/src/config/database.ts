import { PrismaClient, Prisma } from '@prisma/client';
import { isProduction } from './env.js';
import { logger } from './logger.js';

/**
 * Single shared Prisma client for the whole process.
 * In development, the instance is cached on globalThis so `tsx watch`
 * restarts do not exhaust the PostgreSQL connection pool.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient<Prisma.PrismaClientOptions, 'warn' | 'error'> };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient<Prisma.PrismaClientOptions, 'warn' | 'error'>({
    log: [
      { emit: 'event', level: 'warn' },
      { emit: 'event', level: 'error' },
    ],
  });

prisma.$on('warn', (event) => logger.warn({ prisma: event }, 'Prisma warning'));
prisma.$on('error', (event) => logger.error({ prisma: event }, 'Prisma error'));

if (!isProduction) {
  globalForPrisma.prisma = prisma;
}

export async function connectDatabase(): Promise<void> {
  await prisma.$connect();
  logger.info('Database connection established');
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
  logger.info('Database connection closed');
}
