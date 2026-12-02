import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { AppError } from '../../common/errors/AppError.js';
import { toPrismaPagination } from '../../common/validators/common.schemas.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuthenticatedUser } from '../../common/middleware/authenticate.js';
import type {
  OrganizationQuery,
  UpdateOrganizationStatusInput,
  UpdateOrganizationInput,
} from './organization.schemas.js';

export const organizationService = {
  async listOrganizations(query: OrganizationQuery, caller: AuthenticatedUser) {
    const where: Prisma.OrganizationWhereInput = {};

    // Organization data isolation: non-superadmins can ONLY see their own organization
    if (!caller.isSuperAdmin) {
      if (!caller.organizationId) {
        return { items: [], total: 0 };
      }
      where.id = caller.organizationId;
    } else {
      if (query.type) where.type = query.type;
      if (query.status) where.status = query.status;
      if (query.search) {
        where.OR = [
          { name: { contains: query.search, mode: 'insensitive' } },
          { registrationNumber: { contains: query.search, mode: 'insensitive' } },
          { email: { contains: query.search, mode: 'insensitive' } },
        ];
      }
    }

    const { skip, take } = toPrismaPagination(query);

    const [items, total] = await Promise.all([
      prisma.organization.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: query.sortOrder },
        include: {
          memberships: {
            take: 5,
            include: {
              user: {
                select: { id: true, firstName: true, lastName: true, email: true },
              },
            },
          },
        },
      }),
      prisma.organization.count({ where }),
    ]);

    return { items, total };
  },

  async getOrganizationById(id: string, caller: AuthenticatedUser) {
    // Data isolation rule: users from Organization A cannot view Organization B
    if (!caller.isSuperAdmin && caller.organizationId !== id) {
      throw AppError.notFound('Organization not found');
    }

    const org = await prisma.organization.findUnique({
      where: { id },
      include: {
        memberships: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                status: true,
                phoneNumber: true,
                lastLoginAt: true,
              },
            },
          },
        },
      },
    });

    if (!org) {
      throw AppError.notFound('Organization not found');
    }

    return org;
  },

  async updateOrganizationStatus(
    id: string,
    input: UpdateOrganizationStatusInput,
    caller: AuthenticatedUser,
    clientContext?: { ipAddress?: string | null; userAgent?: string | null },
  ) {
    if (!caller.isSuperAdmin) {
      throw AppError.forbidden('Only Super Administrators can approve or change organization status');
    }

    const org = await prisma.organization.findUnique({ where: { id } });
    if (!org) {
      throw AppError.notFound('Organization not found');
    }

    const updated = await prisma.organization.update({
      where: { id },
      data: {
        status: input.status,
        rejectionReason: input.status === 'REJECTED' ? input.rejectionReason : null,
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: id,
      action: `ORG_STATUS_${input.status}`,
      entity: 'Organization',
      entityId: id,
      details: {
        previousStatus: org.status,
        newStatus: input.status,
        rejectionReason: input.rejectionReason,
      },
      ipAddress: clientContext?.ipAddress,
      userAgent: clientContext?.userAgent,
    });

    return updated;
  },

  async updateOrganization(
    id: string,
    input: UpdateOrganizationInput,
    caller: AuthenticatedUser,
    clientContext?: { ipAddress?: string | null; userAgent?: string | null },
  ) {
    // SuperAdmin or organization admin for this specific org
    if (!caller.isSuperAdmin && caller.organizationId !== id) {
      throw AppError.notFound('Organization not found');
    }

    const updated = await prisma.organization.update({
      where: { id },
      data: input,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: id,
      action: 'ORG_PROFILE_UPDATE',
      entity: 'Organization',
      entityId: id,
      details: input,
      ipAddress: clientContext?.ipAddress,
      userAgent: clientContext?.userAgent,
    });

    return updated;
  },
};
