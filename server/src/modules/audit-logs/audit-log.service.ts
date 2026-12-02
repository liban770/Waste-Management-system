import { prisma } from '../../config/database.js';
import { logger } from '../../config/logger.js';

export interface CreateAuditLogParams {
  userId?: string | null;
  organizationId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  details?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export const auditLogService = {
  async record(params: CreateAuditLogParams): Promise<void> {
    try {
      await prisma.auditLog.create({
        data: {
          userId: params.userId ?? null,
          organizationId: params.organizationId ?? null,
          action: params.action,
          entity: params.entity,
          entityId: params.entityId ?? null,
          details: params.details ? JSON.parse(JSON.stringify(params.details)) : undefined,
          ipAddress: params.ipAddress ?? null,
          userAgent: params.userAgent ?? null,
        },
      });
    } catch (error) {
      // Audit log recording must never throw and crash the primary transaction,
      // but should log an error.
      logger.error({ err: error, auditParams: params }, 'Failed to write audit log entry');
    }
  },
};
