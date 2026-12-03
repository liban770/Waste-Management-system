import { prisma } from '../../config/database.js';
import { AppError } from '../../common/errors/AppError.js';
import { securityUtils } from '../auth/auth.utils.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuthenticatedUser } from '../../common/middleware/authenticate.js';
import type { CreateUserInput, UpdateUserInput, UserQuery } from './users.schemas.js';

export interface ClientContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

const USER_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phoneNumber: true,
  status: true,
  isSuperAdmin: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  memberships: {
    select: {
      id: true,
      organizationId: true,
      roleTitle: true,
      status: true,
      organization: { select: { id: true, name: true, type: true } },
      membershipRoles: {
        select: {
          role: { select: { id: true, code: true, name: true, isSystem: true } },
        },
      },
    },
  },
};

async function validateAssignableRoles(roleIds: string[], targetOrgId: string, caller: AuthenticatedUser) {
  const roles = await prisma.role.findMany({ where: { id: { in: roleIds } } });
  if (roles.length !== roleIds.length) {
    throw AppError.notFound('One or more specified roles were not found');
  }

  for (const role of roles) {
    if (role.code === 'SUPER_ADMIN' && !caller.isSuperAdmin) {
      throw AppError.forbidden('Only Super Administrators can assign the SUPER_ADMIN role');
    }
    if (!role.isSystem && role.organizationId !== targetOrgId) {
      throw AppError.notFound('Specified custom role does not belong to this organization');
    }
  }
}

export const usersService = {
  async listUsers(query: UserQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.memberships = { some: { organizationId: caller.organizationId } };
      where.isSuperAdmin = false;
    } else if (query.organizationId) {
      where.memberships = { some: { organizationId: query.organizationId } };
    }

    if (query.status) where.status = query.status;

    if (query.search) {
      where.OR = [
        { email: { contains: query.search, mode: 'insensitive' } },
        { firstName: { contains: query.search, mode: 'insensitive' } },
        { lastName: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    return prisma.user.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      select: USER_SELECT,
    });
  },

  async getUserById(id: string, caller: AuthenticatedUser) {
    const user = await prisma.user.findUnique({ where: { id }, select: USER_SELECT });
    if (!user) throw AppError.notFound('User not found');

    if (!caller.isSuperAdmin) {
      const belongs = user.memberships.some((m) => m.organizationId === caller.organizationId);
      if (!belongs || user.isSuperAdmin) {
        throw AppError.notFound('User not found');
      }
    }

    return user;
  },

  async createUser(input: CreateUserInput, caller: AuthenticatedUser, context?: ClientContext) {
    const targetOrgId = caller.isSuperAdmin
      ? input.organizationId ?? caller.organizationId
      : caller.organizationId;

    if (!targetOrgId) {
      throw AppError.badRequest('An organizationId is required to create an organization user');
    }

    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      throw AppError.conflict(`A user with email ${input.email} already exists`);
    }

    await validateAssignableRoles(input.roleIds, targetOrgId, caller);

    const passwordHash = await securityUtils.hashPassword(input.password);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          firstName: input.firstName,
          lastName: input.lastName,
          phoneNumber: input.phoneNumber || null,
          status: input.status,
          isSuperAdmin: false,
          memberships: {
            create: {
              organizationId: targetOrgId,
              roleTitle: input.roleTitle,
              isDefault: true,
              status: 'ACTIVE',
              membershipRoles: {
                create: input.roleIds.map((roleId) => ({ roleId })),
              },
            },
          },
        },
        select: USER_SELECT,
      });

      return user;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: 'USER_CREATED',
      entity: 'User',
      entityId: created.id,
      details: { email: created.email, roleTitle: input.roleTitle, roleIds: input.roleIds },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return created;
  },

  async updateUser(id: string, input: UpdateUserInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await this.getUserById(id, caller);

    if (id === caller.id && input.status && input.status !== 'ACTIVE') {
      throw AppError.conflict('You cannot suspend or deactivate your own active account');
    }

    if (existing.isSuperAdmin && !caller.isSuperAdmin) {
      throw AppError.forbidden('Cannot modify a Super Administrator account');
    }

    const targetMembership = caller.isSuperAdmin
      ? existing.memberships[0]
      : existing.memberships.find((m) => m.organizationId === caller.organizationId);

    if (input.roleIds && targetMembership) {
      await validateAssignableRoles(input.roleIds, targetMembership.organizationId, caller);
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          firstName: input.firstName,
          lastName: input.lastName,
          phoneNumber: input.phoneNumber,
          status: input.status,
        },
      });

      if (targetMembership && (input.roleTitle || input.roleIds)) {
        if (input.roleTitle) {
          await tx.organizationMembership.update({
            where: { id: targetMembership.id },
            data: { roleTitle: input.roleTitle },
          });
        }
        if (input.roleIds) {
          await tx.membershipRole.deleteMany({ where: { membershipId: targetMembership.id } });
          await tx.membershipRole.createMany({
            data: input.roleIds.map((roleId) => ({ membershipId: targetMembership.id, roleId })),
          });
        }
      }

      return tx.user.findUniqueOrThrow({ where: { id }, select: USER_SELECT });
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetMembership?.organizationId ?? caller.organizationId,
      action: 'USER_UPDATED',
      entity: 'User',
      entityId: id,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async deleteUser(id: string, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await this.getUserById(id, caller);

    if (id === caller.id) {
      throw AppError.conflict('You cannot delete your own user account');
    }
    if (existing.isSuperAdmin) {
      throw AppError.forbidden('Super Administrator accounts cannot be deleted');
    }

    await prisma.user.delete({ where: { id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: caller.organizationId,
      action: 'USER_DELETED',
      entity: 'User',
      entityId: id,
      details: { email: existing.email },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },
};
