import type { Response } from 'express';

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface SuccessBody<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown> & { pagination?: PaginationMeta };
}

export interface ErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}

export function sendSuccess<T>(res: Response, data: T, statusCode = 200, meta?: SuccessBody<T>['meta']) {
  const body: SuccessBody<T> = { success: true, data };
  if (meta) body.meta = meta;
  return res.status(statusCode).json(body);
}

export function sendCreated<T>(res: Response, data: T) {
  return sendSuccess(res, data, 201);
}

export function sendPaginated<T>(res: Response, items: T[], pagination: Omit<PaginationMeta, 'totalPages'>) {
  const totalPages = pagination.pageSize > 0 ? Math.ceil(pagination.totalItems / pagination.pageSize) : 0;
  return sendSuccess(res, items, 200, { pagination: { ...pagination, totalPages } });
}
