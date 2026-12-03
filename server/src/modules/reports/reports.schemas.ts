import { z } from 'zod';

const dateStringSchema = z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/));

export const reportFilterQuerySchema = z.object({
  from: dateStringSchema.optional(),
  to: dateStringSchema.optional(),
  organizationId: z.string().uuid().optional(),
});

export const exportReportQuerySchema = z.object({
  reportType: z.enum(['waste', 'collections', 'financial', 'fleet', 'complaints', 'contracts']),
  format: z.enum(['csv', 'json']).default('csv'),
  from: dateStringSchema.optional(),
  to: dateStringSchema.optional(),
  organizationId: z.string().uuid().optional(),
});

export type ReportFilterQuery = z.infer<typeof reportFilterQuerySchema>;
export type ExportReportQuery = z.infer<typeof exportReportQuerySchema>;
