import { prisma } from '../../config/database.js';
import { AppError } from '../../common/errors/AppError.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuthenticatedUser } from '../../common/middleware/authenticate.js';
import type { CreateRoleInput, UpdateRoleInput, RoleQuery } from './roles.schemas.js';

export const rolesService = {
  /**
   * Resolves effective permission codes for a user in an optional organization context.
   * Super Admins receive all permissions.
   */
  async resolveUserPermissions(userId: string, organizationId?: string): Promise<string[]> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { isSuperAdmin: true },
    });

    if (!user) return [];

    if (user.isSuperAdmin) {
      // Super admin has all permissions
      const all = await prisma.permission.findMany({ select: { code: true } });
      return all.map((p) => p.code);
    }

    if (!organizationId) {
      return [];
    }

    const membership = await prisma.organizationMembership.findFirst({
      where: {
        userId,
        organizationId,
        status: 'ACTIVE',
      },
      include: {
        membershipRoles: {
          include: {
            role: {
              include: {
                rolePermissions: {
                  include: {
                    permission: {
                      select: { code: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!membership) return [];

    const permissions = new Set<string>();
    for (const mr of membership.membershipRoles) {
      for (const rp of mr.role.rolePermissions) {
        permissions.add(rp.permission.code);
      }
    }

    return Array.from(permissions);
  },

  async listPermissions() {
    return prisma.permission.findMany({
      orderBy: [{ module: 'asc' }, { code: 'asc' }],
    });
  },

  async listRoles(query: RoleQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      // Non-superadmins can only see system roles and roles from their own organization
      where.OR = [
        { isSystem: true },
        { organizationId: caller.organizationId },
      ];
    } else if (query.organizationId) {
      where.OR = [
        { isSystem: true },
        { organizationId: query.organizationId },
      ];
    }

    const roles = await prisma.role.findMany({
      where,
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
      include: {
        rolePermissions: {
          include: {
            permission: {
              select: { code: true, name: true, module: true },
            },
          },
        },
        _count: {
          select: { membershipRoles: true },
        },
      },
    });

    return roles;
  },

  async getRoleById(id: string, caller: AuthenticatedUser) {
    const role = await prisma.role.findUnique({
      where: { id },
      include: {
        rolePermissions: {
          include: {
            permission: true,
          },
        },
      },
    });

    if (!role) {
      throw AppError.notFound('Role not found');
    }

    if (!caller.isSuperAdmin && role.organizationId && role.organizationId !== caller.organizationId) {
      throw AppError.notFound('Role not found');
    }

    return role;
  },

  async createCustomRole(input: CreateRoleInput, caller: AuthenticatedUser, clientContext?: { ipAddress?: string | null; userAgent?: string | null }) {
    if (!caller.isSuperAdmin && !caller.organizationId) {
      throw AppError.forbidden('Must belong to an organization to create custom roles');
    }

    const targetOrgId = caller.isSuperAdmin ? null : caller.organizationId;

    // Check if role code exists in this organization
    const existing = await prisma.role.findFirst({
      where: {
        code: input.code,
        organizationId: targetOrgId,
      },
    });
    if (existing) {
      throw AppError.conflict(`A role with code ${input.code} already exists`);
    }

    // Verify all permission codes exist
    const permissions = await prisma.permission.findMany({
      where: { code: { in: input.permissionCodes } },
      select: { id: true, code: true },
    });

    if (permissions.length !== input.permissionCodes.length) {
      throw AppError.badRequest('One or more permission codes are invalid');
    }

    const role = await prisma.role.create({
      data: {
        name: input.name,
        code: input.code,
        description: input.description,
        isSystem: false,
        organizationId: targetOrgId,
        rolePermissions: {
          create: permissions.map((p) => ({
            permissionId: p.id,
          })),
        },
      },
      include: {
        rolePermissions: {
          include: { permission: true },
        },
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: 'ROLE_CREATED',
      entity: 'Role',
      entityId: role.id,
      details: { roleName: role.name, code: role.code, permissions: input.permissionCodes },
      ipAddress: clientContext?.ipAddress,
      userAgent: clientContext?.userAgent,
    });

    return role;
  },

  async updateRole(id: string, input: UpdateRoleInput, caller: AuthenticatedUser, clientContext?: { ipAddress?: string | null; userAgent?: string | null }) {
    const role = await prisma.role.findUnique({ where: { id } });
    if (!role) throw AppError.notFound('Role not found');

    if (role.isSystem && !caller.isSuperAdmin) {
      throw AppError.forbidden('System roles cannot be modified by organization users');
    }

    if (!caller.isSuperAdmin && role.organizationId !== caller.organizationId) {
      throw AppError.notFound('Role not found');
    }

    const result = await prisma.$transaction(async (tx) => {
      if (input.permissionCodes) {
        const permissions = await tx.permission.findMany({
          where: { code: { in: input.permissionCodes } },
          select: { id: true },
        });

        // Delete existing and re-insert
        await tx.rolePermission.deleteMany({ where: { roleId: id } });
        await tx.rolePermission.createMany({
          data: permissions.map((p) => ({
            roleId: id,
            permissionId: p.id,
          })),
        });
      }

      return tx.role.update({
        where: { id },
        data: {
          name: input.name,
          description: input.description,
        },
        include: {
          rolePermissions: {
            include: { permission: true },
          },
        },
      });
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: role.organizationId,
      action: 'ROLE_UPDATED',
      entity: 'Role',
      entityId: role.id,
      details: input,
      ipAddress: clientContext?.ipAddress,
      userAgent: clientContext?.userAgent,
    });

    return result;
  },

  async deleteCustomRole(id: string, caller: AuthenticatedUser, clientContext?: { ipAddress?: string | null; userAgent?: string | null }) {
    const role = await prisma.role.findUnique({ where: { id } });
    if (!role) throw AppError.notFound('Role not found');

    if (role.isSystem) {
      throw AppError.forbidden('System roles cannot be deleted');
    }

    if (!caller.isSuperAdmin && role.organizationId !== caller.organizationId) {
      throw AppError.notFound('Role not found');
    }

    await prisma.role.delete({ where: { id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: role.organizationId,
      action: 'ROLE_DELETED',
      entity: 'Role',
      entityId: id,
      details: { name: role.name, code: role.code },
      ipAddress: clientContext?.ipAddress,
      userAgent: clientContext?.userAgent,
    });
  },
};
