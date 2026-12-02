import { z } from 'zod';

/**
 * Shared list-query schema used by every collection endpoint
 * (e.g. GET /api/v1/customers?page=2&pageSize=25&sortBy=createdAt&sortOrder=desc&search=acme).
 */
export const MAX_PAGE_SIZE = 100;

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(20),
  sortBy: z.string().trim().max(64).optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  search: z.string().trim().max(200).optional(),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

/** Converts page/pageSize into Prisma `skip` / `take`. */
export function toPrismaPagination({ page, pageSize }: Pick<PaginationQuery, 'page' | 'pageSize'>) {
  return { skip: (page - 1) * pageSize, take: pageSize };
}

/** Restricts sortBy to an explicit allow-list so clients cannot sort on arbitrary columns. */
export function resolveSort<T extends string>(
  query: Pick<PaginationQuery, 'sortBy' | 'sortOrder'>,
  allowed: readonly T[],
  fallback: T,
): Record<T, 'asc' | 'desc'> {
  const field = (allowed as readonly string[]).includes(query.sortBy ?? '') ? (query.sortBy as T) : fallback;
  return { [field]: query.sortOrder } as Record<T, 'asc' | 'desc'>;
}

export const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid identifier'),
});
