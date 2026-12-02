import { Router } from 'express';
import { validate } from '../../common/middleware/validate.js';
import { authenticate } from '../../common/middleware/authenticate.js';
import { authRateLimiter } from '../../common/middleware/rateLimiter.js';
import { authController } from './auth.controller.js';
import {
  loginSchema,
  registerOrganizationSchema,
  changePasswordSchema,
  updateProfileSchema,
} from './auth.schemas.js';

export const authRouter = Router();

authRouter.post('/login', authRateLimiter, validate({ body: loginSchema }), authController.login);
authRouter.post('/register', validate({ body: registerOrganizationSchema }), authController.registerOrganization);
authRouter.post('/refresh', authController.refresh);
authRouter.post('/logout', authController.logout);

authRouter.get('/me', authenticate, authController.me);
authRouter.patch('/change-password', authenticate, validate({ body: changePasswordSchema }), authController.changePassword);
authRouter.patch('/profile', authenticate, validate({ body: updateProfileSchema }), authController.updateProfile);
