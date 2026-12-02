import { z } from 'zod';

export const vehicleTypeEnum = z.enum([
  'COMPACTOR_TRUCK',
  'TIPPER_TRUCK',
  'SKIP_LOADER',
  'ROLL_OFF_TRUCK',
  'VACUUM_TANKER',
  'PICKUP_VAN',
  'HAZMAT_TRUCK',
  'ELECTRIC_CART',
]);

export const vehicleStatusEnum = z.enum([
  'AVAILABLE',
  'ASSIGNED',
  'IN_SERVICE',
  'UNDER_MAINTENANCE',
  'OUT_OF_SERVICE',
]);

export const fuelTypeEnum = z.enum(['DIESEL', 'PETROL', 'CNG', 'ELECTRIC', 'HYBRID']);

export const maintenanceTypeEnum = z.enum([
  'PREVENTIVE',
  'CORRECTIVE',
  'INSPECTION',
  'TIRE_SERVICE',
  'HYDRAULIC_REPAIR',
  'EMERGENCY',
]);

export const maintenanceStatusEnum = z.enum(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']);

const isoDateString = z
  .string()
  .datetime()
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/));

export const createVehicleSchema = z.object({
  registrationNumber: z.string().trim().min(2).max(50).toUpperCase(),
  fleetCode: z.string().trim().max(50).toUpperCase().optional(),
  vehicleType: vehicleTypeEnum.default('COMPACTOR_TRUCK'),
  make: z.string().trim().min(1).max(80),
  model: z.string().trim().min(1).max(80),
  year: z.number().int().min(1980).max(2050).optional().nullable(),
  capacityTonnes: z.number().positive('Capacity must be greater than zero').max(200),
  fuelType: fuelTypeEnum.default('DIESEL'),
  odometerKm: z.number().min(0).default(0),
  status: vehicleStatusEnum.default('AVAILABLE'),
  assignedDriverName: z.string().trim().max(120).optional().nullable(),
  assignedTeamName: z.string().trim().max(120).optional().nullable(),
  insuranceExpiry: isoDateString.optional().nullable(),
  inspectionExpiry: isoDateString.optional().nullable(),
  notes: z.string().trim().max(1500).optional(),
  organizationId: z.string().uuid().optional(),
});

export const updateVehicleSchema = z.object({
  fleetCode: z.string().trim().max(50).toUpperCase().nullable().optional(),
  vehicleType: vehicleTypeEnum.optional(),
  make: z.string().trim().min(1).max(80).optional(),
  model: z.string().trim().min(1).max(80).optional(),
  year: z.number().int().min(1980).max(2050).nullable().optional(),
  capacityTonnes: z.number().positive().max(200).optional(),
  fuelType: fuelTypeEnum.optional(),
  odometerKm: z.number().min(0).optional(),
  status: vehicleStatusEnum.optional(),
  assignedDriverName: z.string().trim().max(120).nullable().optional(),
  assignedTeamName: z.string().trim().max(120).nullable().optional(),
  insuranceExpiry: isoDateString.nullable().optional(),
  inspectionExpiry: isoDateString.nullable().optional(),
  notes: z.string().trim().max(1500).nullable().optional(),
});

export const assignDriverSchema = z.object({
  assignedDriverName: z.string().trim().min(2).max(120).nullable(),
  assignedTeamName: z.string().trim().max(120).nullable().optional(),
});

export const vehicleQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: vehicleStatusEnum.optional(),
  vehicleType: vehicleTypeEnum.optional(),
  availableOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  organizationId: z.string().uuid().optional(),
});

export const createMaintenanceSchema = z.object({
  maintenanceType: maintenanceTypeEnum.default('PREVENTIVE'),
  status: maintenanceStatusEnum.default('SCHEDULED'),
  description: z.string().trim().min(3).max(1500),
  serviceProvider: z.string().trim().max(150).optional(),
  costUsd: z.number().min(0).default(0),
  odometerKm: z.number().min(0).optional().nullable(),
  scheduledDate: isoDateString,
  completedDate: isoDateString.optional().nullable(),
  nextServiceDate: isoDateString.optional().nullable(),
  notes: z.string().trim().max(1000).optional(),
});

export const updateMaintenanceSchema = z.object({
  status: maintenanceStatusEnum.optional(),
  description: z.string().trim().min(3).max(1500).optional(),
  serviceProvider: z.string().trim().max(150).nullable().optional(),
  costUsd: z.number().min(0).optional(),
  odometerKm: z.number().min(0).nullable().optional(),
  completedDate: isoDateString.nullable().optional(),
  nextServiceDate: isoDateString.nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const createFuelSchema = z.object({
  fuelDate: isoDateString.optional(),
  liters: z.number().positive('Fuel quantity must be positive').max(5000),
  costPerLiter: z.number().min(0).max(1000),
  odometerKm: z.number().min(0).optional().nullable(),
  fuelStation: z.string().trim().max(150).optional(),
  receiptNumber: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const maintenanceParamsSchema = z.object({
  id: z.string().uuid(),
  maintenanceId: z.string().uuid(),
});

export const fuelParamsSchema = z.object({
  id: z.string().uuid(),
  fuelId: z.string().uuid(),
});

export type CreateVehicleInput = z.infer<typeof createVehicleSchema>;
export type UpdateVehicleInput = z.infer<typeof updateVehicleSchema>;
export type AssignDriverInput = z.infer<typeof assignDriverSchema>;
export type VehicleQuery = z.infer<typeof vehicleQuerySchema>;
export type CreateMaintenanceInput = z.infer<typeof createMaintenanceSchema>;
export type UpdateMaintenanceInput = z.infer<typeof updateMaintenanceSchema>;
export type CreateFuelInput = z.infer<typeof createFuelSchema>;
