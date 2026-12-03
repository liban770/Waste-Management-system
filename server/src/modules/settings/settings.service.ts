import { prisma } from '../../config/database.js';
import { AppError } from '../../common/errors/AppError.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuthenticatedUser } from '../../common/middleware/authenticate.js';
import type {
  UpdateOrganizationProfileInput,
  UpsertSystemSettingInput,
  AuditLogQuery,
} from './settings.schemas.js';

export interface ClientContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

export const settingsService = {
  async getOrganizationSettings(caller: AuthenticatedUser) {
    if (!caller.organizationId) {
      return null;
    }
    const org = await prisma.organization.findUnique({
      where: { id: caller.organizationId },
      select: {
        id: true,
        name: true,
        type: true,
        status: true,
        registrationNumber: true,
        taxNumber: true,
        email: true,
        phone: true,
        address: true,
        city: true,
        country: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!org) throw AppError.notFound('Organization not found');
    return org;
  },

  async updateOrganizationSettings(
    input: UpdateOrganizationProfileInput,
    caller: AuthenticatedUser,
    context?: ClientContext
  ) {
    if (!caller.organizationId) {
      throw AppError.badRequest('No active organization context for profile update');
    }

    const updated = await prisma.organization.update({
      where: { id: caller.organizationId },
      data: {
        name: input.name,
        taxNumber: input.taxNumber,
        email: input.email,
        phone: input.phone,
        address: input.address,
        city: input.city,
        country: input.country,
      },
      select: {
        id: true,
        name: true,
        type: true,
        status: true,
        registrationNumber: true,
        taxNumber: true,
        email: true,
        phone: true,
        address: true,
        city: true,
        country: true,
        updatedAt: true,
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: caller.organizationId,
      action: 'ORGANIZATION_SETTINGS_UPDATED',
      entity: 'Organization',
      entityId: updated.id,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async listSystemSettings(caller: AuthenticatedUser) {
    return prisma.systemSetting.findMany({
      where: caller.isSuperAdmin ? {} : { isPublic: true },
      orderBy: { key: 'asc' },
    });
  },

  async upsertSystemSetting(
    key: string,
    input: UpsertSystemSettingInput,
    caller: AuthenticatedUser,
    context?: ClientContext
  ) {
    if (!caller.isSuperAdmin) {
      throw AppError.forbidden('Only Super Administrators can modify platform system settings');
    }

    const jsonVal = JSON.parse(JSON.stringify(input.value ?? null));
    const setting = await prisma.systemSetting.upsert({
      where: { key },
      update: {
        value: jsonVal,
        description: input.description,
        isPublic: input.isPublic,
      },
      create: {
        key,
        value: jsonVal,
        description: input.description,
        isPublic: input.isPublic,
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: null,
      action: 'SYSTEM_SETTING_UPDATED',
      entity: 'SystemSetting',
      entityId: setting.id,
      details: { key, isPublic: setting.isPublic },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return setting;
  },

  async listAuditLogs(query: AuditLogQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    if (query.action) {
      where.action = { contains: query.action, mode: 'insensitive' };
    }
    if (query.entity) {
      where.entity = { contains: query.entity, mode: 'insensitive' };
    }
    if (query.search) {
      where.OR = [
        { action: { contains: query.search, mode: 'insensitive' } },
        { entity: { contains: query.search, mode: 'insensitive' } },
        { user: { email: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    return prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: query.limit ?? 50,
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
        organization: { select: { id: true, name: true, type: true } },
      },
    });
  },
};
