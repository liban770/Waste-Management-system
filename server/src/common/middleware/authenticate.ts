import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError.js';
import { securityUtils, type AuthTokenPayload } from '../../modules/auth/auth.utils.js';
import { rolesService } from '../../modules/roles/roles.service.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  isSuperAdmin: boolean;
  organizationId?: string;
  roleTitle?: string;
  permissions?: string[];
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthenticatedUser;
  }
}

/**
 * Validates JWT access token from the Authorization header or cookie.
 * Attaches authenticated user payload to `req.user`.
 */
export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(AppError.unauthorized('Authentication token is required'));
  }

  const token = authHeader.slice(7).trim();
  try {
    const payload: AuthTokenPayload = securityUtils.verifyAccessToken(token);
    req.user = {
      id: payload.sub,
      email: payload.email,
      isSuperAdmin: payload.isSuperAdmin,
      organizationId: payload.organizationId,
      roleTitle: payload.roleTitle,
    };
    return next();
  } catch {
    return next(AppError.unauthorized('Invalid or expired authentication token'));
  }
}

/**
 * Restricts route access to Platform Super Administrators only.
 */
export function requireSuperAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) {
    return next(AppError.unauthorized());
  }

  if (!req.user.isSuperAdmin) {
    return next(AppError.forbidden('Super Administrator privilege required'));
  }

  return next();
}

/**
 * Ensures user has all specified permissions.
 * Super Administrators bypass permission checks.
 */
export function requirePermission(permissionOrPermissions: string | string[]) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(AppError.unauthorized());
    }

    if (req.user.isSuperAdmin) {
      return next();
    }

    if (!req.user.permissions) {
      req.user.permissions = await rolesService.resolveUserPermissions(
        req.user.id,
        req.user.organizationId
      );
    }

    const required = Array.isArray(permissionOrPermissions)
      ? permissionOrPermissions
      : [permissionOrPermissions];

    const hasAll = required.every((code) => req.user!.permissions!.includes(code));
    if (!hasAll) {
      return next(AppError.forbidden(`Required permission: ${required.join(', ')}`));
    }

    return next();
  };
}

/**
 * Ensures user has at least one of the specified permissions.
 * Super Administrators bypass permission checks.
 */
export function requireAnyPermission(permissions: string[]) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(AppError.unauthorized());
    }

    if (req.user.isSuperAdmin) {
      return next();
    }

    if (!req.user.permissions) {
      req.user.permissions = await rolesService.resolveUserPermissions(
        req.user.id,
        req.user.organizationId
      );
    }

    const hasAny = permissions.some((code) => req.user!.permissions!.includes(code));
    if (!hasAny) {
      return next(AppError.forbidden(`Requires at least one of: ${permissions.join(', ')}`));
    }

    return next();
  };
}
