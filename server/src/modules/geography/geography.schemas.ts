import { z } from 'zod';

export const createCitySchema = z.object({
  name: z.string().min(2).max(120),
  code: z.string().min(2).max(50).toUpperCase(),
  state: z.string().max(100).optional(),
  country: z.string().max(100).default('Kenya'),
});

export const createDistrictSchema = z.object({
  cityId: z.string().uuid(),
  name: z.string().min(2).max(120),
  code: z.string().min(2).max(50).toUpperCase(),
});

export const createNeighborhoodSchema = z.object({
  districtId: z.string().uuid(),
  name: z.string().min(2).max(120),
  code: z.string().min(2).max(50).toUpperCase(),
  postalCode: z.string().max(20).optional(),
});

export const serviceAreaStatusEnum = z.enum(['ACTIVE', 'INACTIVE']);

export const createServiceAreaSchema = z.object({
  name: z.string().min(2).max(150),
  code: z.string().min(2).max(50).toUpperCase(),
  neighborhoodId: z.string().uuid().optional(),
  status: serviceAreaStatusEnum.default('ACTIVE'),
});

export const updateServiceAreaSchema = z.object({
  name: z.string().min(2).max(150).optional(),
  neighborhoodId: z.string().uuid().nullable().optional(),
  status: serviceAreaStatusEnum.optional(),
});

export const locationTypeEnum = z.enum([
  'RESIDENTIAL_BIN',
  'COMMERCIAL_BIN',
  'PUBLIC_DUMPSTER',
  'RECYCLING_POINT',
  'TRANSFER_STATION',
]);

export const locationStatusEnum = z.enum(['ACTIVE', 'INACTIVE', 'UNDER_MAINTENANCE']);

export const createLocationSchema = z.object({
  name: z.string().min(2).max(150),
  code: z.string().min(2).max(50).toUpperCase(),
  address: z.string().min(3).max(255),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  serviceAreaId: z.string().uuid(),
  locationType: locationTypeEnum.default('RESIDENTIAL_BIN'),
  status: locationStatusEnum.default('ACTIVE'),
});

export const updateLocationSchema = z.object({
  name: z.string().min(2).max(150).optional(),
  address: z.string().min(3).max(255).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  locationType: locationTypeEnum.optional(),
  status: locationStatusEnum.optional(),
  serviceAreaId: z.string().uuid().optional(),
});

export const serviceAreaQuerySchema = z.object({
  organizationId: z.string().uuid().optional(),
  status: serviceAreaStatusEnum.optional(),
  search: z.string().optional(),
});

export const locationQuerySchema = z.object({
  serviceAreaId: z.string().uuid().optional(),
  organizationId: z.string().uuid().optional(),
  locationType: locationTypeEnum.optional(),
  status: locationStatusEnum.optional(),
  search: z.string().optional(),
});

export type CreateCityInput = z.infer<typeof createCitySchema>;
export type CreateDistrictInput = z.infer<typeof createDistrictSchema>;
export type CreateNeighborhoodInput = z.infer<typeof createNeighborhoodSchema>;
export type CreateServiceAreaInput = z.infer<typeof createServiceAreaSchema>;
export type UpdateServiceAreaInput = z.infer<typeof updateServiceAreaSchema>;
export type CreateLocationInput = z.infer<typeof createLocationSchema>;
export type UpdateLocationInput = z.infer<typeof updateLocationSchema>;
export type ServiceAreaQuery = z.infer<typeof serviceAreaQuerySchema>;
export type LocationQuery = z.infer<typeof locationQuerySchema>;
