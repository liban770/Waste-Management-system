import { prisma } from '../../config/database.js';
import { AppError } from '../../common/errors/AppError.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuthenticatedUser } from '../../common/middleware/authenticate.js';
import type {
  CreateCityInput,
  CreateDistrictInput,
  CreateNeighborhoodInput,
  CreateServiceAreaInput,
  UpdateServiceAreaInput,
  CreateLocationInput,
  UpdateLocationInput,
  ServiceAreaQuery,
  LocationQuery,
} from './geography.schemas.js';

export interface ClientContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

export const geographyService = {
  // -------------------------------------------------------------
  // Hierarchy: Cities, Districts, Neighborhoods
  // -------------------------------------------------------------
  async listCities() {
    return prisma.city.findMany({
      orderBy: { name: 'asc' },
      include: {
        districts: {
          orderBy: { name: 'asc' },
          include: {
            neighborhoods: {
              orderBy: { name: 'asc' },
            },
          },
        },
      },
    });
  },

  async createCity(input: CreateCityInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await prisma.city.findUnique({ where: { code: input.code } });
    if (existing) throw AppError.conflict(`City with code ${input.code} already exists`);

    const city = await prisma.city.create({ data: input });

    await auditLogService.record({
      userId: caller.id,
      organizationId: caller.organizationId,
      action: 'CITY_CREATED',
      entity: 'City',
      entityId: city.id,
      details: { name: city.name, code: city.code },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return city;
  },

  async createDistrict(input: CreateDistrictInput, caller: AuthenticatedUser, context?: ClientContext) {
    const city = await prisma.city.findUnique({ where: { id: input.cityId } });
    if (!city) throw AppError.notFound('City not found');

    const existing = await prisma.district.findUnique({
      where: { cityId_code: { cityId: input.cityId, code: input.code } },
    });
    if (existing) throw AppError.conflict(`District with code ${input.code} already exists in this city`);

    const district = await prisma.district.create({ data: input });

    await auditLogService.record({
      userId: caller.id,
      organizationId: caller.organizationId,
      action: 'DISTRICT_CREATED',
      entity: 'District',
      entityId: district.id,
      details: { name: district.name, code: district.code, cityId: input.cityId },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return district;
  },

  async createNeighborhood(input: CreateNeighborhoodInput, caller: AuthenticatedUser, context?: ClientContext) {
    const district = await prisma.district.findUnique({ where: { id: input.districtId } });
    if (!district) throw AppError.notFound('District not found');

    const existing = await prisma.neighborhood.findUnique({
      where: { districtId_code: { districtId: input.districtId, code: input.code } },
    });
    if (existing) throw AppError.conflict(`Neighborhood with code ${input.code} already exists in this district`);

    const neighborhood = await prisma.neighborhood.create({ data: input });

    await auditLogService.record({
      userId: caller.id,
      organizationId: caller.organizationId,
      action: 'NEIGHBORHOOD_CREATED',
      entity: 'Neighborhood',
      entityId: neighborhood.id,
      details: { name: neighborhood.name, code: neighborhood.code, districtId: input.districtId },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return neighborhood;
  },

  // -------------------------------------------------------------
  // Service Areas (Tenant Isolated)
  // -------------------------------------------------------------
  async listServiceAreas(query: ServiceAreaQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { code: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    return prisma.serviceArea.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        neighborhood: {
          include: {
            district: {
              include: { city: true },
            },
          },
        },
        organization: {
          select: { id: true, name: true, type: true },
        },
        _count: {
          select: { collectionLocations: true },
        },
      },
    });
  },

  async getServiceAreaById(id: string, caller: AuthenticatedUser) {
    const serviceArea = await prisma.serviceArea.findUnique({
      where: { id },
      include: {
        neighborhood: {
          include: {
            district: {
              include: { city: true },
            },
          },
        },
        organization: {
          select: { id: true, name: true, type: true },
        },
        collectionLocations: {
          orderBy: { name: 'asc' },
        },
      },
    });

    if (!serviceArea) {
      throw AppError.notFound('Service area not found');
    }

    if (!caller.isSuperAdmin && serviceArea.organizationId !== caller.organizationId) {
      throw AppError.notFound('Service area not found');
    }

    return serviceArea;
  },

  async createServiceArea(input: CreateServiceAreaInput, caller: AuthenticatedUser, context?: ClientContext) {
    if (!caller.isSuperAdmin && !caller.organizationId) {
      throw AppError.forbidden('Must belong to an organization to create service areas');
    }

    const targetOrgId = caller.organizationId!;

    const existing = await prisma.serviceArea.findUnique({
      where: {
        organizationId_code: {
          organizationId: targetOrgId,
          code: input.code,
        },
      },
    });

    if (existing) {
      throw AppError.conflict(`Service area with code ${input.code} already exists in your organization`);
    }

    if (input.neighborhoodId) {
      const nh = await prisma.neighborhood.findUnique({ where: { id: input.neighborhoodId } });
      if (!nh) throw AppError.notFound('Neighborhood not found');
    }

    const serviceArea = await prisma.serviceArea.create({
      data: {
        name: input.name,
        code: input.code,
        neighborhoodId: input.neighborhoodId,
        organizationId: targetOrgId,
        status: input.status,
      },
      include: {
        neighborhood: true,
        organization: { select: { id: true, name: true, type: true } },
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: 'SERVICE_AREA_CREATED',
      entity: 'ServiceArea',
      entityId: serviceArea.id,
      details: { name: serviceArea.name, code: serviceArea.code },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return serviceArea;
  },

  async updateServiceArea(id: string, input: UpdateServiceAreaInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await prisma.serviceArea.findUnique({ where: { id } });
    if (!existing) throw AppError.notFound('Service area not found');

    if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
      throw AppError.notFound('Service area not found');
    }

    if (input.neighborhoodId) {
      const nh = await prisma.neighborhood.findUnique({ where: { id: input.neighborhoodId } });
      if (!nh) throw AppError.notFound('Neighborhood not found');
    }

    const updated = await prisma.serviceArea.update({
      where: { id },
      data: input,
      include: {
        neighborhood: true,
        organization: { select: { id: true, name: true, type: true } },
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'SERVICE_AREA_UPDATED',
      entity: 'ServiceArea',
      entityId: id,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async deleteServiceArea(id: string, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await prisma.serviceArea.findUnique({ where: { id } });
    if (!existing) throw AppError.notFound('Service area not found');

    if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
      throw AppError.notFound('Service area not found');
    }

    await prisma.serviceArea.delete({ where: { id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'SERVICE_AREA_DELETED',
      entity: 'ServiceArea',
      entityId: id,
      details: { name: existing.name, code: existing.code },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },

  // -------------------------------------------------------------
  // Collection Locations (Tenant Isolated with GPS)
  // -------------------------------------------------------------
  async listLocations(query: LocationQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    if (query.serviceAreaId) {
      where.serviceAreaId = query.serviceAreaId;
    }

    if (query.locationType) {
      where.locationType = query.locationType;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { code: { contains: query.search, mode: 'insensitive' } },
        { address: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    return prisma.collectionLocation.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        serviceArea: {
          select: { id: true, name: true, code: true },
        },
      },
    });
  },

  async getLocationById(id: string, caller: AuthenticatedUser) {
    const location = await prisma.collectionLocation.findUnique({
      where: { id },
      include: {
        serviceArea: true,
        organization: { select: { id: true, name: true } },
      },
    });

    if (!location) {
      throw AppError.notFound('Collection location not found');
    }

    if (!caller.isSuperAdmin && location.organizationId !== caller.organizationId) {
      throw AppError.notFound('Collection location not found');
    }

    return location;
  },

  async createLocation(input: CreateLocationInput, caller: AuthenticatedUser, context?: ClientContext) {
    if (!caller.isSuperAdmin && !caller.organizationId) {
      throw AppError.forbidden('Must belong to an organization to create collection locations');
    }

    const targetOrgId = caller.organizationId!;

    // Verify service area belongs to this organization
    const serviceArea = await prisma.serviceArea.findUnique({
      where: { id: input.serviceAreaId },
    });

    if (!serviceArea) {
      throw AppError.notFound('Service area not found');
    }

    if (!caller.isSuperAdmin && serviceArea.organizationId !== targetOrgId) {
      throw AppError.notFound('Service area not found');
    }

    const existing = await prisma.collectionLocation.findUnique({
      where: {
        organizationId_code: {
          organizationId: targetOrgId,
          code: input.code,
        },
      },
    });

    if (existing) {
      throw AppError.conflict(`Location with code ${input.code} already exists in your organization`);
    }

    const location = await prisma.collectionLocation.create({
      data: {
        name: input.name,
        code: input.code,
        address: input.address,
        latitude: input.latitude,
        longitude: input.longitude,
        locationType: input.locationType,
        status: input.status,
        serviceAreaId: input.serviceAreaId,
        organizationId: targetOrgId,
      },
      include: {
        serviceArea: true,
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: 'LOCATION_CREATED',
      entity: 'CollectionLocation',
      entityId: location.id,
      details: { name: location.name, code: location.code, lat: location.latitude, lng: location.longitude },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return location;
  },

  async updateLocation(id: string, input: UpdateLocationInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await prisma.collectionLocation.findUnique({ where: { id } });
    if (!existing) throw AppError.notFound('Collection location not found');

    if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
      throw AppError.notFound('Collection location not found');
    }

    if (input.serviceAreaId) {
      const sa = await prisma.serviceArea.findUnique({ where: { id: input.serviceAreaId } });
      if (!sa || (!caller.isSuperAdmin && sa.organizationId !== caller.organizationId)) {
        throw AppError.notFound('Service area not found');
      }
    }

    const updated = await prisma.collectionLocation.update({
      where: { id },
      data: input,
      include: { serviceArea: true },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'LOCATION_UPDATED',
      entity: 'CollectionLocation',
      entityId: id,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async deleteLocation(id: string, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await prisma.collectionLocation.findUnique({ where: { id } });
    if (!existing) throw AppError.notFound('Collection location not found');

    if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
      throw AppError.notFound('Collection location not found');
    }

    await prisma.collectionLocation.delete({ where: { id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'LOCATION_DELETED',
      entity: 'CollectionLocation',
      entityId: id,
      details: { name: existing.name, code: existing.code },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },
};
