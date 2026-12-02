import { prisma } from '../../config/database.js';
import { AppError } from '../../common/errors/AppError.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuthenticatedUser } from '../../common/middleware/authenticate.js';
import type {
  CreateVehicleInput,
  UpdateVehicleInput,
  AssignDriverInput,
  VehicleQuery,
  CreateMaintenanceInput,
  UpdateMaintenanceInput,
  CreateFuelInput,
} from './vehicles.schemas.js';

export interface ClientContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

const UNAVAILABLE_STATUSES = new Set(['UNDER_MAINTENANCE', 'OUT_OF_SERVICE']);

const VEHICLE_INCLUDE = {
  organization: { select: { id: true, name: true, type: true } },
  maintenanceRecords: {
    orderBy: { scheduledDate: 'desc' as const },
    take: 10,
  },
  fuelRecords: {
    orderBy: { fuelDate: 'desc' as const },
    take: 10,
  },
  _count: {
    select: { maintenanceRecords: true, fuelRecords: true },
  },
};

async function findScopedVehicle(id: string, caller: AuthenticatedUser) {
  const vehicle = await prisma.vehicle.findUnique({ where: { id } });
  if (!vehicle) throw AppError.notFound('Vehicle not found');
  if (!caller.isSuperAdmin && vehicle.organizationId !== caller.organizationId) {
    throw AppError.notFound('Vehicle not found');
  }
  return vehicle;
}

export const vehiclesService = {
  async listVehicles(query: VehicleQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    if (query.availableOnly) {
      where.status = 'AVAILABLE';
    } else if (query.status) {
      where.status = query.status;
    }

    if (query.vehicleType) where.vehicleType = query.vehicleType;

    if (query.search) {
      where.OR = [
        { registrationNumber: { contains: query.search, mode: 'insensitive' } },
        { fleetCode: { contains: query.search, mode: 'insensitive' } },
        { make: { contains: query.search, mode: 'insensitive' } },
        { model: { contains: query.search, mode: 'insensitive' } },
        { assignedDriverName: { contains: query.search, mode: 'insensitive' } },
        { assignedTeamName: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    return prisma.vehicle.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: VEHICLE_INCLUDE,
    });
  },

  async getFleetSummary(caller: AuthenticatedUser, organizationId?: string) {
    const where: Record<string, unknown> = {};
    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (organizationId) {
      where.organizationId = organizationId;
    }

    const vehicles = await prisma.vehicle.findMany({
      where,
      include: {
        maintenanceRecords: { select: { costUsd: true, status: true } },
        fuelRecords: { select: { liters: true, totalCost: true } },
      },
    });

    const byStatus = {
      AVAILABLE: 0,
      ASSIGNED: 0,
      IN_SERVICE: 0,
      UNDER_MAINTENANCE: 0,
      OUT_OF_SERVICE: 0,
    };

    let totalCapacityTonnes = 0;
    let totalMaintenanceCostUsd = 0;
    let totalFuelLiters = 0;
    let totalFuelCostUsd = 0;

    for (const v of vehicles) {
      byStatus[v.status] += 1;
      totalCapacityTonnes += v.capacityTonnes;
      for (const m of v.maintenanceRecords) {
        totalMaintenanceCostUsd += m.costUsd;
      }
      for (const f of v.fuelRecords) {
        totalFuelLiters += f.liters;
        totalFuelCostUsd += f.totalCost;
      }
    }

    const totalVehicles = vehicles.length;
    const operationalCount = byStatus.AVAILABLE + byStatus.ASSIGNED + byStatus.IN_SERVICE;
    const availabilityRatePercent =
      totalVehicles > 0 ? Number(((operationalCount / totalVehicles) * 100).toFixed(1)) : 100;

    return {
      totalVehicles,
      operationalCount,
      availabilityRatePercent,
      totalCapacityTonnes: Number(totalCapacityTonnes.toFixed(2)),
      byStatus,
      totalMaintenanceCostUsd: Number(totalMaintenanceCostUsd.toFixed(2)),
      totalFuelLiters: Number(totalFuelLiters.toFixed(2)),
      totalFuelCostUsd: Number(totalFuelCostUsd.toFixed(2)),
    };
  },

  async getVehicleById(id: string, caller: AuthenticatedUser) {
    const vehicle = await prisma.vehicle.findUnique({
      where: { id },
      include: {
        organization: { select: { id: true, name: true, type: true } },
        maintenanceRecords: { orderBy: { scheduledDate: 'desc' } },
        fuelRecords: { orderBy: { fuelDate: 'desc' } },
      },
    });
    if (!vehicle) throw AppError.notFound('Vehicle not found');
    if (!caller.isSuperAdmin && vehicle.organizationId !== caller.organizationId) {
      throw AppError.notFound('Vehicle not found');
    }
    return vehicle;
  },

  async createVehicle(input: CreateVehicleInput, caller: AuthenticatedUser, context?: ClientContext) {
    const targetOrgId = caller.isSuperAdmin
      ? input.organizationId ?? caller.organizationId
      : caller.organizationId;

    if (!targetOrgId) {
      throw AppError.badRequest('An organizationId is required to register a vehicle');
    }

    const duplicate = await prisma.vehicle.findUnique({
      where: {
        organizationId_registrationNumber: {
          organizationId: targetOrgId,
          registrationNumber: input.registrationNumber,
        },
      },
    });
    if (duplicate) {
      throw AppError.conflict(`Vehicle with registration ${input.registrationNumber} already exists`);
    }

    if (input.assignedDriverName && UNAVAILABLE_STATUSES.has(input.status)) {
      throw AppError.conflict(`Cannot assign a driver while vehicle status is ${input.status}`);
    }

    const created = await prisma.vehicle.create({
      data: {
        organizationId: targetOrgId,
        registrationNumber: input.registrationNumber,
        fleetCode: input.fleetCode,
        vehicleType: input.vehicleType,
        make: input.make,
        model: input.model,
        year: input.year ?? null,
        capacityTonnes: input.capacityTonnes,
        fuelType: input.fuelType,
        odometerKm: input.odometerKm,
        status: input.status,
        assignedDriverName: input.assignedDriverName ?? null,
        assignedTeamName: input.assignedTeamName ?? null,
        insuranceExpiry: input.insuranceExpiry ? new Date(input.insuranceExpiry) : null,
        inspectionExpiry: input.inspectionExpiry ? new Date(input.inspectionExpiry) : null,
        notes: input.notes,
      },
      include: VEHICLE_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: 'VEHICLE_CREATED',
      entity: 'Vehicle',
      entityId: created.id,
      details: { registrationNumber: created.registrationNumber, vehicleType: created.vehicleType },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return created;
  },

  async updateVehicle(id: string, input: UpdateVehicleInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedVehicle(id, caller);
    const nextStatus = input.status ?? existing.status;

    if (input.assignedDriverName && UNAVAILABLE_STATUSES.has(nextStatus)) {
      throw AppError.conflict(`Cannot assign a driver while vehicle status is ${nextStatus}`);
    }

    const updated = await prisma.vehicle.update({
      where: { id },
      data: {
        fleetCode: input.fleetCode,
        vehicleType: input.vehicleType,
        make: input.make,
        model: input.model,
        year: input.year,
        capacityTonnes: input.capacityTonnes,
        fuelType: input.fuelType,
        odometerKm: input.odometerKm,
        status: input.status,
        assignedDriverName: UNAVAILABLE_STATUSES.has(nextStatus) ? null : input.assignedDriverName,
        assignedTeamName: UNAVAILABLE_STATUSES.has(nextStatus) ? null : input.assignedTeamName,
        insuranceExpiry:
          input.insuranceExpiry !== undefined
            ? input.insuranceExpiry
              ? new Date(input.insuranceExpiry)
              : null
            : undefined,
        inspectionExpiry:
          input.inspectionExpiry !== undefined
            ? input.inspectionExpiry
              ? new Date(input.inspectionExpiry)
              : null
            : undefined,
        notes: input.notes,
      },
      include: VEHICLE_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'VEHICLE_UPDATED',
      entity: 'Vehicle',
      entityId: id,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async assignDriver(id: string, input: AssignDriverInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedVehicle(id, caller);

    // Strictly prevent unavailable vehicles from receiving new assignments
    if (input.assignedDriverName && UNAVAILABLE_STATUSES.has(existing.status)) {
      throw AppError.conflict(
        `Vehicle ${existing.registrationNumber} is currently ${existing.status} and cannot receive new assignments`
      );
    }

    const updated = await prisma.vehicle.update({
      where: { id },
      data: {
        assignedDriverName: input.assignedDriverName,
        assignedTeamName: input.assignedDriverName ? (input.assignedTeamName ?? existing.assignedTeamName) : null,
        status: input.assignedDriverName
          ? existing.status === 'IN_SERVICE'
            ? 'IN_SERVICE'
            : 'ASSIGNED'
          : UNAVAILABLE_STATUSES.has(existing.status)
            ? existing.status
            : 'AVAILABLE',
      },
      include: VEHICLE_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: input.assignedDriverName ? 'VEHICLE_DRIVER_ASSIGNED' : 'VEHICLE_DRIVER_UNASSIGNED',
      entity: 'Vehicle',
      entityId: id,
      details: {
        registrationNumber: existing.registrationNumber,
        assignedDriverName: input.assignedDriverName,
        assignedTeamName: input.assignedTeamName,
      },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async deleteVehicle(id: string, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedVehicle(id, caller);
    await prisma.vehicle.delete({ where: { id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'VEHICLE_DELETED',
      entity: 'Vehicle',
      entityId: id,
      details: { registrationNumber: existing.registrationNumber },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },

  // ---------------------------------------------------------------
  // Maintenance Records
  // ---------------------------------------------------------------
  async addMaintenanceRecord(
    vehicleId: string,
    input: CreateMaintenanceInput,
    caller: AuthenticatedUser,
    context?: ClientContext
  ) {
    const vehicle = await findScopedVehicle(vehicleId, caller);

    const record = await prisma.$transaction(async (tx) => {
      const created = await tx.vehicleMaintenanceRecord.create({
        data: {
          vehicleId,
          maintenanceType: input.maintenanceType,
          status: input.status,
          description: input.description,
          serviceProvider: input.serviceProvider,
          costUsd: input.costUsd,
          odometerKm: input.odometerKm ?? vehicle.odometerKm,
          scheduledDate: new Date(input.scheduledDate),
          completedDate: input.completedDate
            ? new Date(input.completedDate)
            : input.status === 'COMPLETED'
              ? new Date()
              : null,
          nextServiceDate: input.nextServiceDate ? new Date(input.nextServiceDate) : null,
          notes: input.notes,
        },
      });

      const vehicleUpdates: Record<string, unknown> = {};
      if (input.status === 'IN_PROGRESS') {
        vehicleUpdates.status = 'UNDER_MAINTENANCE';
        vehicleUpdates.assignedDriverName = null;
        vehicleUpdates.assignedTeamName = null;
      }
      if (input.odometerKm && input.odometerKm > vehicle.odometerKm) {
        vehicleUpdates.odometerKm = input.odometerKm;
      }

      if (Object.keys(vehicleUpdates).length > 0) {
        await tx.vehicle.update({ where: { id: vehicleId }, data: vehicleUpdates });
      }

      return created;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: vehicle.organizationId,
      action: 'VEHICLE_MAINTENANCE_LOGGED',
      entity: 'VehicleMaintenanceRecord',
      entityId: record.id,
      details: { vehicleId, maintenanceType: record.maintenanceType, status: record.status, costUsd: record.costUsd },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return record;
  },

  async updateMaintenanceRecord(
    vehicleId: string,
    maintenanceId: string,
    input: UpdateMaintenanceInput,
    caller: AuthenticatedUser,
    context?: ClientContext
  ) {
    const vehicle = await findScopedVehicle(vehicleId, caller);
    const existing = await prisma.vehicleMaintenanceRecord.findFirst({
      where: { id: maintenanceId, vehicleId },
    });
    if (!existing) throw AppError.notFound('Maintenance record not found');

    const nextStatus = input.status ?? existing.status;

    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.vehicleMaintenanceRecord.update({
        where: { id: maintenanceId },
        data: {
          status: nextStatus,
          description: input.description,
          serviceProvider: input.serviceProvider,
          costUsd: input.costUsd,
          odometerKm: input.odometerKm,
          completedDate:
            input.completedDate !== undefined
              ? input.completedDate
                ? new Date(input.completedDate)
                : null
              : nextStatus === 'COMPLETED' && !existing.completedDate
                ? new Date()
                : existing.completedDate,
          nextServiceDate:
            input.nextServiceDate !== undefined
              ? input.nextServiceDate
                ? new Date(input.nextServiceDate)
                : null
              : undefined,
          notes: input.notes,
        },
      });

      if (nextStatus === 'IN_PROGRESS') {
        await tx.vehicle.update({
          where: { id: vehicleId },
          data: { status: 'UNDER_MAINTENANCE', assignedDriverName: null, assignedTeamName: null },
        });
      } else if (nextStatus === 'COMPLETED' && vehicle.status === 'UNDER_MAINTENANCE') {
        // Release vehicle back to AVAILABLE if no other IN_PROGRESS maintenance remains
        const remainingInProgress = await tx.vehicleMaintenanceRecord.count({
          where: { vehicleId, status: 'IN_PROGRESS', id: { not: maintenanceId } },
        });
        if (remainingInProgress === 0) {
          await tx.vehicle.update({ where: { id: vehicleId }, data: { status: 'AVAILABLE' } });
        }
      }

      return rec;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: vehicle.organizationId,
      action: 'VEHICLE_MAINTENANCE_UPDATED',
      entity: 'VehicleMaintenanceRecord',
      entityId: maintenanceId,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  // ---------------------------------------------------------------
  // Fuel Records
  // ---------------------------------------------------------------
  async addFuelRecord(
    vehicleId: string,
    input: CreateFuelInput,
    caller: AuthenticatedUser,
    context?: ClientContext
  ) {
    const vehicle = await findScopedVehicle(vehicleId, caller);
    const totalCost = Number((input.liters * input.costPerLiter).toFixed(2));

    const record = await prisma.$transaction(async (tx) => {
      const created = await tx.vehicleFuelRecord.create({
        data: {
          vehicleId,
          fuelDate: input.fuelDate ? new Date(input.fuelDate) : new Date(),
          liters: input.liters,
          costPerLiter: input.costPerLiter,
          totalCost,
          odometerKm: input.odometerKm ?? vehicle.odometerKm,
          fuelStation: input.fuelStation,
          receiptNumber: input.receiptNumber,
          notes: input.notes,
        },
      });

      if (input.odometerKm && input.odometerKm > vehicle.odometerKm) {
        await tx.vehicle.update({
          where: { id: vehicleId },
          data: { odometerKm: input.odometerKm },
        });
      }

      return created;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: vehicle.organizationId,
      action: 'VEHICLE_FUEL_LOGGED',
      entity: 'VehicleFuelRecord',
      entityId: record.id,
      details: { vehicleId, liters: record.liters, totalCost: record.totalCost },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return record;
  },

  async deleteFuelRecord(vehicleId: string, fuelId: string, caller: AuthenticatedUser, context?: ClientContext) {
    const vehicle = await findScopedVehicle(vehicleId, caller);
    const existing = await prisma.vehicleFuelRecord.findFirst({ where: { id: fuelId, vehicleId } });
    if (!existing) throw AppError.notFound('Fuel record not found');

    await prisma.vehicleFuelRecord.delete({ where: { id: fuelId } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: vehicle.organizationId,
      action: 'VEHICLE_FUEL_DELETED',
      entity: 'VehicleFuelRecord',
      entityId: fuelId,
      details: { vehicleId, liters: existing.liters },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },
};
