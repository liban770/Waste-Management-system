import { z } from 'zod';

export const routeStatusEnum = z.enum(['ACTIVE', 'IN_PROGRESS', 'COMPLETED', 'INACTIVE', 'ARCHIVED']);
export const routeRunStatusEnum = z.enum(['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'ABORTED']);

export const routeStopInputSchema = z.object({
  stopOrder: z.number().int().positive().optional(),
  name: z.string().trim().min(2).max(150),
  address: z.string().trim().min(3).max(255),
  collectionLocationId: z.string().uuid().optional().nullable(),
  customerId: z.string().uuid().optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  estimatedArrivalMin: z.number().int().min(0).max(1440).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const updateRouteStopSchema = routeStopInputSchema.partial();

export const createRouteSchema = z.object({
  code: z.string().trim().min(2).max(50).toUpperCase(),
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(1500).optional(),
  startLocation: z.string().trim().min(2).max(255),
  endLocation: z.string().trim().min(2).max(255),
  serviceAreaId: z.string().uuid().optional().nullable(),
  neighborhoodId: z.string().uuid().optional().nullable(),
  assignedTeamName: z.string().trim().max(120).optional().nullable(),
  assignedDriverName: z.string().trim().max(120).optional().nullable(),
  assignedVehiclePlate: z.string().trim().max(50).toUpperCase().optional().nullable(),
  estimatedDistanceKm: z.number().positive().max(5000).optional().nullable(),
  estimatedDurationMin: z.number().int().positive().max(2880).optional().nullable(),
  status: routeStatusEnum.default('ACTIVE'),
  stops: z.array(routeStopInputSchema).optional(),
  organizationId: z.string().uuid().optional(),
});

export const updateRouteSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  description: z.string().trim().max(1500).nullable().optional(),
  startLocation: z.string().trim().min(2).max(255).optional(),
  endLocation: z.string().trim().min(2).max(255).optional(),
  serviceAreaId: z.string().uuid().nullable().optional(),
  neighborhoodId: z.string().uuid().nullable().optional(),
  assignedTeamName: z.string().trim().max(120).nullable().optional(),
  assignedDriverName: z.string().trim().max(120).nullable().optional(),
  assignedVehiclePlate: z.string().trim().max(50).toUpperCase().nullable().optional(),
  estimatedDistanceKm: z.number().positive().max(5000).nullable().optional(),
  estimatedDurationMin: z.number().int().positive().max(2880).nullable().optional(),
  status: routeStatusEnum.optional(),
});

export const routeQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: routeStatusEnum.optional(),
  serviceAreaId: z.string().uuid().optional(),
  organizationId: z.string().uuid().optional(),
});

export const routeStopParamsSchema = z.object({
  id: z.string().uuid(),
  stopId: z.string().uuid(),
});

export const routeRunParamsSchema = z.object({
  id: z.string().uuid(),
  runId: z.string().uuid(),
});

export const createRouteRunSchema = z.object({
  runDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
  status: z.enum(['PLANNED', 'IN_PROGRESS']).default('IN_PROGRESS'),
  teamName: z.string().trim().max(120).optional().nullable(),
  driverName: z.string().trim().max(120).optional().nullable(),
  vehiclePlate: z.string().trim().max(50).toUpperCase().optional().nullable(),
  notes: z.string().trim().max(1000).optional(),
});

export const updateRouteRunSchema = z.object({
  status: routeRunStatusEnum.optional(),
  stopsCompleted: z.number().int().min(0).optional(),
  actualDistanceKm: z.number().min(0).max(5000).nullable().optional(),
  actualDurationMin: z.number().int().min(0).max(2880).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export type CreateRouteInput = z.infer<typeof createRouteSchema>;
export type UpdateRouteInput = z.infer<typeof updateRouteSchema>;
export type RouteQuery = z.infer<typeof routeQuerySchema>;
export type RouteStopInput = z.infer<typeof routeStopInputSchema>;
export type UpdateRouteStopInput = z.infer<typeof updateRouteStopSchema>;
export type CreateRouteRunInput = z.infer<typeof createRouteRunSchema>;
export type UpdateRouteRunInput = z.infer<typeof updateRouteRunSchema>;
