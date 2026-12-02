/**
 * Machine-readable error codes returned in `error.code`.
 * Clients should branch on these codes, never on human-readable messages.
 */
export const ErrorCode = {
  BAD_REQUEST: 'BAD_REQUEST',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  RATE_LIMITED: 'RATE_LIMITED',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details?: unknown;
  /** Operational errors are expected (bad input, not found). Others are bugs. */
  public readonly isOperational: boolean;

  constructor(statusCode: number, code: ErrorCode, message: string, details?: unknown, isOperational = true) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = isOperational;
    Error.captureStackTrace?.(this, this.constructor);
  }

  static badRequest(message = 'Bad request', details?: unknown) {
    return new AppError(400, ErrorCode.BAD_REQUEST, message, details);
  }

  static validation(details: unknown, message = 'Request validation failed') {
    return new AppError(422, ErrorCode.VALIDATION_ERROR, message, details);
  }

  static unauthorized(message = 'Authentication required') {
    return new AppError(401, ErrorCode.UNAUTHORIZED, message);
  }

  static forbidden(message = 'You do not have permission to perform this action') {
    return new AppError(403, ErrorCode.FORBIDDEN, message);
  }

  static notFound(message = 'Resource not found') {
    return new AppError(404, ErrorCode.NOT_FOUND, message);
  }

  static conflict(message = 'Resource conflict', details?: unknown) {
    return new AppError(409, ErrorCode.CONFLICT, message, details);
  }

  static serviceUnavailable(message = 'Service temporarily unavailable', details?: unknown) {
    return new AppError(503, ErrorCode.SERVICE_UNAVAILABLE, message, details);
  }
}
