import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { AppError, ErrorCode } from '../errors/AppError.js';
import type { ErrorBody } from '../utils/apiResponse.js';
import { isProduction } from '../../config/env.js';
import { logger } from '../../config/logger.js';

function fromPrismaError(error: Prisma.PrismaClientKnownRequestError): AppError {
  switch (error.code) {
    case 'P2002':
      return AppError.conflict('A record with the same unique value already exists', {
        fields: error.meta?.target,
      });
    case 'P2025':
      return AppError.notFound('The requested record was not found');
    case 'P2003':
      return AppError.badRequest('A related record does not exist');
    default:
      return new AppError(500, ErrorCode.INTERNAL_ERROR, 'Database operation failed', undefined, false);
  }
}

function normalizeError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof Prisma.PrismaClientKnownRequestError) return fromPrismaError(error);
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return AppError.serviceUnavailable('Database is unavailable');
  }

  // Errors raised by body-parser (malformed JSON, payload too large).
  if (typeof error === 'object' && error !== null && 'type' in error) {
    const type = (error as { type?: string }).type;
    if (type === 'entity.parse.failed') return AppError.badRequest('Malformed JSON request body');
    if (type === 'entity.too.large') {
      return new AppError(413, ErrorCode.PAYLOAD_TOO_LARGE, 'Request body is too large');
    }
  }

  return new AppError(500, ErrorCode.INTERNAL_ERROR, 'An unexpected error occurred', undefined, false);
}

// Express identifies error handlers by their 4-argument signature.
export function errorHandler(error: unknown, req: Request, res: Response, _next: NextFunction) {
  const appError = normalizeError(error);

  if (!appError.isOperational || appError.statusCode >= 500) {
    logger.error({ err: error, requestId: req.id, path: req.originalUrl }, 'Unhandled request error');
  }

  const body: ErrorBody = {
    success: false,
    error: {
      code: appError.code,
      message: appError.message,
      requestId: typeof req.id === 'string' ? req.id : undefined,
    },
  };

  // Never leak internal details for unexpected failures in production.
  if (appError.details !== undefined && (appError.isOperational || !isProduction)) {
    body.error.details = appError.details;
  }

  res.status(appError.statusCode).json(body);
}
