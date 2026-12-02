import { z } from 'zod';

export const dashboardQuerySchema = z.object({
  period: z.enum(['7d', '30d', '90d', '1y']).default('30d').optional(),
});

export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;
