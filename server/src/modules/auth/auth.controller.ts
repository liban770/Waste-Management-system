import type { Request, Response } from 'express';
import { sendCreated, sendSuccess } from '../../common/utils/apiResponse.js';
import { authService } from './auth.service.js';
import type { LoginInput, RegisterOrganizationInput, ChangePasswordInput, UpdateProfileInput } from './auth.schemas.js';

const REFRESH_COOKIE_NAME = 'ecotrack_refresh_token';

function setRefreshCookie(res: Response, token: string) {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearRefreshCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
  });
}

export const authController = {
  async login(req: Request, res: Response) {
    const input = req.body as LoginInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };

    const result = await authService.login(input, context);
    setRefreshCookie(res, result.refreshToken);

    return sendSuccess(res, {
      accessToken: result.accessToken,
      user: result.user,
    });
  },

  async registerOrganization(req: Request, res: Response) {
    const input = req.body as RegisterOrganizationInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };

    const result = await authService.registerOrganizationWithAdmin(input, context);
    return sendCreated(res, result);
  },

  async refresh(req: Request, res: Response) {
    const refreshToken = (req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined) ?? (req.body?.refreshToken as string | undefined);
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };

    const result = await authService.refresh(refreshToken ?? '', context);
    setRefreshCookie(res, result.refreshToken);

    return sendSuccess(res, { accessToken: result.accessToken });
  },

  async logout(req: Request, res: Response) {
    const refreshToken = (req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined) ?? (req.body?.refreshToken as string | undefined);
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };

    await authService.logout(refreshToken ?? '', context);
    clearRefreshCookie(res);

    return sendSuccess(res, { message: 'Logged out successfully' });
  },

  async me(req: Request, res: Response) {
    const user = await authService.getCurrentUser(req.user!.id);
    return sendSuccess(res, user);
  },

  async changePassword(req: Request, res: Response) {
    const input = req.body as ChangePasswordInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };

    await authService.changePassword(req.user!.id, input, context);
    return sendSuccess(res, { message: 'Password changed successfully' });
  },

  async updateProfile(req: Request, res: Response) {
    const input = req.body as UpdateProfileInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };

    const user = await authService.updateProfile(req.user!.id, input, context);
    return sendSuccess(res, user);
  },
};
