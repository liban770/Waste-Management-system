import { rateLimit } from 'express-rate-limit';
import { env } from '../../config/env.js';
import { ErrorCode } from '../errors/AppError.js';
import type { ErrorBody } from '../utils/apiResponse.js';

function limitedBody(message: string): ErrorBody {
  return { success: false, error: { code: ErrorCode.RATE_LIMITED, message } };
}

/** Global limiter applied to the whole /api surface. */
export const apiRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: limitedBody('Too many requests. Please try again later.'),
});

/**
 * Strict limiter for credential endpoints (login, password reset).
 * Wired into the auth module in Phase 02.
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: limitedBody('Too many authentication attempts. Please try again in 15 minutes.'),
});
