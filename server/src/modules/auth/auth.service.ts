import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { AppError } from '../../common/errors/AppError.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import { rolesService } from '../roles/roles.service.js';
import { securityUtils, type AuthTokenPayload } from './auth.utils.js';
import type { LoginInput, RegisterOrganizationInput, ChangePasswordInput, UpdateProfileInput } from './auth.schemas.js';

export interface ClientContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

export const authService = {
  async login(input: LoginInput, context: ClientContext) {
    const user = await prisma.user.findUnique({
      where: { email: input.email.toLowerCase() },
      include: {
        memberships: {
          where: { status: 'ACTIVE' },
          include: { organization: true },
        },
      },
    });

    if (!user) {
      throw AppError.unauthorized('Invalid email or password');
    }

    if (user.status === 'SUSPENDED') {
      throw AppError.forbidden('Your account has been suspended. Please contact platform administration.');
    }

    if (user.status === 'PENDING') {
      throw AppError.forbidden('Your account is pending activation.');
    }

    const isValidPassword = await securityUtils.verifyPassword(input.password, user.passwordHash);
    if (!isValidPassword) {
      throw AppError.unauthorized('Invalid email or password');
    }

    // Determine active organization membership
    const activeMembership = user.memberships[0];

    const tokenPayload: AuthTokenPayload = {
      sub: user.id,
      email: user.email,
      isSuperAdmin: user.isSuperAdmin,
      organizationId: activeMembership?.organizationId,
      roleTitle: activeMembership?.roleTitle,
    };

    const accessToken = securityUtils.generateAccessToken(tokenPayload);
    const refreshTokenString = securityUtils.generateRandomToken();
    const tokenHash = securityUtils.hashToken(refreshTokenString);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + env.REFRESH_TOKEN_EXPIRES_DAYS);

    await prisma.$transaction([
      prisma.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      }),
    ]);

    await auditLogService.record({
      userId: user.id,
      organizationId: activeMembership?.organizationId,
      action: 'AUTH_LOGIN',
      entity: 'User',
      entityId: user.id,
      details: { email: user.email },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    const permissions = await rolesService.resolveUserPermissions(
      user.id,
      activeMembership?.organizationId
    );

    return {
      accessToken,
      refreshToken: refreshTokenString,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        isSuperAdmin: user.isSuperAdmin,
        permissions,
        activeOrganization: activeMembership
          ? {
              id: activeMembership.organization.id,
              name: activeMembership.organization.name,
              type: activeMembership.organization.type,
              status: activeMembership.organization.status,
              roleTitle: activeMembership.roleTitle,
            }
          : null,
      },
    };
  },

  async refresh(refreshTokenString: string, context: ClientContext) {
    if (!refreshTokenString) {
      throw AppError.unauthorized('Refresh token is required');
    }

    const tokenHash = securityUtils.hashToken(refreshTokenString);
    const storedToken = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            memberships: {
              where: { status: 'ACTIVE' },
              include: { organization: true },
            },
          },
        },
      },
    });

    if (!storedToken || storedToken.revokedAt || storedToken.expiresAt < new Date()) {
      throw AppError.unauthorized('Invalid or expired refresh token');
    }

    const user = storedToken.user;
    if (user.status !== 'ACTIVE') {
      throw AppError.forbidden('User account is not active');
    }

    // Token rotation: revoke old token and generate new one
    const newRefreshTokenString = securityUtils.generateRandomToken();
    const newTokenHash = securityUtils.hashToken(newRefreshTokenString);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + env.REFRESH_TOKEN_EXPIRES_DAYS);

    const activeMembership = user.memberships[0];

    await prisma.$transaction([
      prisma.refreshToken.update({
        where: { id: storedToken.id },
        data: { revokedAt: new Date() },
      }),
      prisma.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash: newTokenHash,
          expiresAt,
        },
      }),
    ]);

    const tokenPayload: AuthTokenPayload = {
      sub: user.id,
      email: user.email,
      isSuperAdmin: user.isSuperAdmin,
      organizationId: activeMembership?.organizationId,
      roleTitle: activeMembership?.roleTitle,
    };

    const accessToken = securityUtils.generateAccessToken(tokenPayload);

    await auditLogService.record({
      userId: user.id,
      organizationId: activeMembership?.organizationId,
      action: 'AUTH_REFRESH',
      entity: 'RefreshToken',
      entityId: storedToken.id,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return {
      accessToken,
      refreshToken: newRefreshTokenString,
    };
  },

  async logout(refreshTokenString: string, context: ClientContext) {
    if (!refreshTokenString) return;

    const tokenHash = securityUtils.hashToken(refreshTokenString);
    const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (stored) {
      await prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      });

      await auditLogService.record({
        userId: stored.userId,
        action: 'AUTH_LOGOUT',
        entity: 'RefreshToken',
        entityId: stored.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      });
    }
  },

  async registerOrganizationWithAdmin(input: RegisterOrganizationInput, context: ClientContext) {
    // Check if user email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: input.email.toLowerCase() },
    });
    if (existingUser) {
      throw AppError.conflict('A user with this email address already exists');
    }

    const passwordHash = await securityUtils.hashPassword(input.password);

    // Create organization and initial admin user in a single transaction
    const result = await prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          name: input.organizationName,
          type: input.organizationType,
          status: 'PENDING',
          registrationNumber: input.registrationNumber,
          taxNumber: input.taxNumber,
          email: input.organizationEmail.toLowerCase(),
          phone: input.organizationPhone,
          address: input.address,
          city: input.city,
          country: input.country,
        },
      });

      const user = await tx.user.create({
        data: {
          email: input.email.toLowerCase(),
          passwordHash,
          firstName: input.firstName,
          lastName: input.lastName,
          phoneNumber: input.phoneNumber,
          status: 'ACTIVE',
          isSuperAdmin: false,
        },
      });

      const roleTitle =
        input.organizationType === 'MUNICIPALITY' ? 'Municipal Administrator' : 'Company Administrator';

      const membership = await tx.organizationMembership.create({
        data: {
          userId: user.id,
          organizationId: org.id,
          roleTitle,
          isDefault: true,
          status: 'ACTIVE',
        },
      });

      const roleCode =
        input.organizationType === 'MUNICIPALITY' ? 'MUNICIPAL_ADMIN' : 'COMPANY_ADMIN';

      const defaultRole = await tx.role.findFirst({
        where: { code: roleCode, isSystem: true },
      });

      if (defaultRole) {
        await tx.membershipRole.create({
          data: {
            membershipId: membership.id,
            roleId: defaultRole.id,
          },
        });
      }

      return { org, user, membership };
    });

    await auditLogService.record({
      userId: result.user.id,
      organizationId: result.org.id,
      action: 'ORG_REGISTERED',
      entity: 'Organization',
      entityId: result.org.id,
      details: {
        organizationName: result.org.name,
        type: result.org.type,
        registeredBy: result.user.email,
      },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return {
      organization: {
        id: result.org.id,
        name: result.org.name,
        type: result.org.type,
        status: result.org.status,
      },
      user: {
        id: result.user.id,
        email: result.user.email,
        firstName: result.user.firstName,
        lastName: result.user.lastName,
      },
    };
  },

  async getCurrentUser(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          where: { status: 'ACTIVE' },
          include: { organization: true },
        },
      },
    });

    if (!user) {
      throw AppError.notFound('User not found');
    }

    const activeMembership = user.memberships[0];

    const permissions = await rolesService.resolveUserPermissions(
      user.id,
      activeMembership?.organizationId
    );

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phoneNumber: user.phoneNumber,
      isSuperAdmin: user.isSuperAdmin,
      status: user.status,
      permissions,
      lastLoginAt: user.lastLoginAt,
      memberships: user.memberships.map((m) => ({
        id: m.id,
        roleTitle: m.roleTitle,
        organization: {
          id: m.organization.id,
          name: m.organization.name,
          type: m.organization.type,
          status: m.organization.status,
        },
      })),
      activeOrganization: activeMembership
        ? {
            id: activeMembership.organization.id,
            name: activeMembership.organization.name,
            type: activeMembership.organization.type,
            status: activeMembership.organization.status,
            roleTitle: activeMembership.roleTitle,
          }
        : null,
    };
  },

  async changePassword(userId: string, input: ChangePasswordInput, context: ClientContext) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw AppError.notFound('User not found');

    const isValid = await securityUtils.verifyPassword(input.currentPassword, user.passwordHash);
    if (!isValid) {
      throw AppError.badRequest('Current password does not match');
    }

    const passwordHash = await securityUtils.hashPassword(input.newPassword);
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    await auditLogService.record({
      userId,
      action: 'AUTH_PASSWORD_CHANGE',
      entity: 'User',
      entityId: userId,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });
  },

  async updateProfile(userId: string, input: UpdateProfileInput, context: ClientContext) {
    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        firstName: input.firstName,
        lastName: input.lastName,
        phoneNumber: input.phoneNumber,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phoneNumber: true,
        isSuperAdmin: true,
      },
    });

    await auditLogService.record({
      userId,
      action: 'USER_PROFILE_UPDATE',
      entity: 'User',
      entityId: userId,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return updated;
  },
};
