import { z } from 'zod';

export const massUnitEnum = z.enum(['KG', 'TONNE']);
export const hazardLevelEnum = z.enum(['NON_HAZARDOUS', 'LOW', 'MODERATE', 'HIGH', 'CRITICAL']);
export const disposalMethodEnum = z.enum([
  'PENDING',
  'LANDFILL',
  'RECYCLING',
  'COMPOSTING',
  'INCINERATION',
  'SPECIAL_TREATMENT',
  'ENERGY_RECOVERY',
]);

// ---------------------------------------------------------------
// Waste Category Schemas
// ---------------------------------------------------------------

export const createWasteCategorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(50).toUpperCase(),
  description: z.string().trim().max(1000).optional(),
  colorHex: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a valid 6-digit hex code')
    .default('#10b981'),
  isHazardous: z.boolean().default(false),
  isRecyclable: z.boolean().default(false),
});

export const updateWasteCategorySchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  colorHex: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a valid 6-digit hex code')
    .optional(),
  isHazardous: z.boolean().optional(),
  isRecyclable: z.boolean().optional(),
});

export const wasteCategoryQuerySchema = z.object({
  search: z.string().trim().optional(),
  isHazardous: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  isRecyclable: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

// ---------------------------------------------------------------
// Waste Type Schemas
// ---------------------------------------------------------------

export const createWasteTypeSchema = z.object({
  categoryId: z.string().uuid('Valid waste category ID is required'),
  name: z.string().trim().min(2).max(150),
  code: z.string().trim().min(2).max(50).toUpperCase(),
  description: z.string().trim().max(1000).optional(),
  hazardLevel: hazardLevelEnum.default('NON_HAZARDOUS'),
  handlingInstructions: z.string().trim().max(2000).optional(),
  defaultUnit: massUnitEnum.default('KG'),
});

export const updateWasteTypeSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  hazardLevel: hazardLevelEnum.optional(),
  handlingInstructions: z.string().trim().max(2000).nullable().optional(),
  defaultUnit: massUnitEnum.optional(),
});

export const wasteTypeQuerySchema = z.object({
  categoryId: z.string().uuid().optional(),
  hazardLevel: hazardLevelEnum.optional(),
  search: z.string().trim().optional(),
});

// ---------------------------------------------------------------
// Waste Record Schemas
// ---------------------------------------------------------------

export const createWasteRecordSchema = z.object({
  recordNumber: z.string().trim().min(2).max(50).toUpperCase().optional(),
  wasteCategoryId: z.string().uuid('Valid waste category ID is required'),
  wasteTypeId: z.string().uuid().optional().nullable(),
  collectionLocationId: z.string().uuid().optional().nullable(),
  serviceAreaId: z.string().uuid().optional().nullable(),
  quantity: z.number().positive('Quantity must be greater than zero').max(1_000_000),
  unit: massUnitEnum.default('KG'),
  collectionDate: z.string().datetime({ message: 'Valid ISO date-time is required' }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  locationName: z.string().trim().max(200).optional(),
  disposalMethod: disposalMethodEnum.default('PENDING'),
  disposalFacility: z.string().trim().max(200).optional(),
  disposedAt: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional().nullable(),
  disposalNotes: z.string().trim().max(1000).optional(),
  notes: z.string().trim().max(1000).optional(),
  organizationId: z.string().uuid().optional(), // Only honored for Super Admin
});

export const updateWasteRecordSchema = z.object({
  wasteCategoryId: z.string().uuid().optional(),
  wasteTypeId: z.string().uuid().nullable().optional(),
  collectionLocationId: z.string().uuid().nullable().optional(),
  serviceAreaId: z.string().uuid().nullable().optional(),
  quantity: z.number().positive('Quantity must be greater than zero').max(1_000_000).optional(),
  unit: massUnitEnum.optional(),
  collectionDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
  locationName: z.string().trim().max(200).nullable().optional(),
  disposalMethod: disposalMethodEnum.optional(),
  disposalFacility: z.string().trim().max(200).nullable().optional(),
  disposedAt: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).nullable().optional(),
  disposalNotes: z.string().trim().max(1000).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const wasteRecordQuerySchema = z.object({
  search: z.string().trim().optional(),
  wasteCategoryId: z.string().uuid().optional(),
  wasteTypeId: z.string().uuid().optional(),
  disposalMethod: disposalMethodEnum.optional(),
  serviceAreaId: z.string().uuid().optional(),
  collectionLocationId: z.string().uuid().optional(),
  organizationId: z.string().uuid().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  page: z.coerce.number().int().positive().default(1).optional(),
  pageSize: z.coerce.number().int().positive().max(100).default(20).optional(),
});

export const wasteReportQuerySchema = z.object({
  organizationId: z.string().uuid().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export type CreateWasteCategoryInput = z.infer<typeof createWasteCategorySchema>;
export type UpdateWasteCategoryInput = z.infer<typeof updateWasteCategorySchema>;
export type WasteCategoryQuery = z.infer<typeof wasteCategoryQuerySchema>;

export type CreateWasteTypeInput = z.infer<typeof createWasteTypeSchema>;
export type UpdateWasteTypeInput = z.infer<typeof updateWasteTypeSchema>;
export type WasteTypeQuery = z.infer<typeof wasteTypeQuerySchema>;

export type CreateWasteRecordInput = z.infer<typeof createWasteRecordSchema>;
export type UpdateWasteRecordInput = z.infer<typeof updateWasteRecordSchema>;
export type WasteRecordQuery = z.infer<typeof wasteRecordQuerySchema>;
export type WasteReportQuery = z.infer<typeof wasteReportQuerySchema>;
