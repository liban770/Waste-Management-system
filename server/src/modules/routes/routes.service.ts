import { prisma } from '../../config/database.js';
import { AppError } from '../../common/errors/AppError.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuthenticatedUser } from '../../common/middleware/authenticate.js';
import type {
  CreateRouteInput,
  UpdateRouteInput,
  RouteQuery,
  RouteStopInput,
  UpdateRouteStopInput,
  CreateRouteRunInput,
  UpdateRouteRunInput,
} from './routes.schemas.js';

export interface ClientContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

const ROUTE_INCLUDE = {
  serviceArea: { select: { id: true, name: true, code: true } },
  neighborhood: { select: { id: true, name: true, code: true } },
  organization: { select: { id: true, name: true, type: true } },
  stops: {
    orderBy: { stopOrder: 'asc' as const },
    include: {
      collectionLocation: { select: { id: true, name: true, code: true } },
      customer: { select: { id: true, name: true, customerNumber: true } },
    },
  },
  runs: {
    orderBy: { runDate: 'desc' as const },
    take: 10,
  },
  _count: {
    select: { stops: true, runs: true, schedules: true },
  },
};

async function findScopedRoute(id: string, caller: AuthenticatedUser) {
  const existing = await prisma.collectionRoute.findUnique({
    where: { id },
    include: { _count: { select: { stops: true } } },
  });
  if (!existing) throw AppError.notFound('Collection route not found');
  if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
    throw AppError.notFound('Collection route not found');
  }
  return existing;
}

export const routesService = {
  async listRoutes(query: RouteQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    if (query.status) where.status = query.status;
    if (query.serviceAreaId) where.serviceAreaId = query.serviceAreaId;

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { code: { contains: query.search, mode: 'insensitive' } },
        { startLocation: { contains: query.search, mode: 'insensitive' } },
        { endLocation: { contains: query.search, mode: 'insensitive' } },
        { assignedTeamName: { contains: query.search, mode: 'insensitive' } },
        { assignedDriverName: { contains: query.search, mode: 'insensitive' } },
        { assignedVehiclePlate: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    return prisma.collectionRoute.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: ROUTE_INCLUDE,
    });
  },

  async getRouteById(id: string, caller: AuthenticatedUser) {
    const route = await prisma.collectionRoute.findUnique({
      where: { id },
      include: {
        ...ROUTE_INCLUDE,
        schedules: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            scheduleCode: true,
            title: true,
            frequency: true,
            daysOfWeek: true,
            startTime: true,
            endTime: true,
            status: true,
          },
        },
      },
    });

    if (!route) throw AppError.notFound('Collection route not found');
    if (!caller.isSuperAdmin && route.organizationId !== caller.organizationId) {
      throw AppError.notFound('Collection route not found');
    }

    return route;
  },

  async createRoute(input: CreateRouteInput, caller: AuthenticatedUser, context?: ClientContext) {
    const targetOrgId = caller.isSuperAdmin
      ? input.organizationId ?? caller.organizationId
      : caller.organizationId;

    if (!targetOrgId) {
      throw AppError.badRequest('An organizationId is required to create a collection route');
    }

    const existing = await prisma.collectionRoute.findUnique({
      where: { organizationId_code: { organizationId: targetOrgId, code: input.code } },
    });
    if (existing) {
      throw AppError.conflict(`Route code ${input.code} already exists in this organization`);
    }

    const created = await prisma.$transaction(async (tx) => {
      const route = await tx.collectionRoute.create({
        data: {
          organizationId: targetOrgId,
          code: input.code,
          name: input.name,
          description: input.description,
          startLocation: input.startLocation,
          endLocation: input.endLocation,
          serviceAreaId: input.serviceAreaId ?? null,
          neighborhoodId: input.neighborhoodId ?? null,
          assignedTeamName: input.assignedTeamName ?? null,
          assignedDriverName: input.assignedDriverName ?? null,
          assignedVehiclePlate: input.assignedVehiclePlate ?? null,
          estimatedDistanceKm: input.estimatedDistanceKm ?? null,
          estimatedDurationMin: input.estimatedDurationMin ?? null,
          status: input.status,
        },
      });

      if (input.stops && input.stops.length > 0) {
        await tx.routeStop.createMany({
          data: input.stops.map((stop, idx) => ({
            routeId: route.id,
            stopOrder: stop.stopOrder ?? idx + 1,
            name: stop.name,
            address: stop.address,
            collectionLocationId: stop.collectionLocationId ?? null,
            customerId: stop.customerId ?? null,
            latitude: stop.latitude ?? null,
            longitude: stop.longitude ?? null,
            estimatedArrivalMin: stop.estimatedArrivalMin ?? null,
            notes: stop.notes ?? null,
          })),
        });
      }

      return tx.collectionRoute.findUniqueOrThrow({
        where: { id: route.id },
        include: ROUTE_INCLUDE,
      });
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: 'ROUTE_CREATED',
      entity: 'CollectionRoute',
      entityId: created.id,
      details: { code: created.code, name: created.name, stopCount: created.stops.length },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return created;
  },

  async updateRoute(id: string, input: UpdateRouteInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedRoute(id, caller);

    const updated = await prisma.collectionRoute.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description,
        startLocation: input.startLocation,
        endLocation: input.endLocation,
        serviceAreaId: input.serviceAreaId,
        neighborhoodId: input.neighborhoodId,
        assignedTeamName: input.assignedTeamName,
        assignedDriverName: input.assignedDriverName,
        assignedVehiclePlate: input.assignedVehiclePlate,
        estimatedDistanceKm: input.estimatedDistanceKm,
        estimatedDurationMin: input.estimatedDurationMin,
        status: input.status,
      },
      include: ROUTE_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'ROUTE_UPDATED',
      entity: 'CollectionRoute',
      entityId: id,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async deleteRoute(id: string, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedRoute(id, caller);
    await prisma.collectionRoute.delete({ where: { id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'ROUTE_DELETED',
      entity: 'CollectionRoute',
      entityId: id,
      details: { code: existing.code, name: existing.name },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },

  // ---------------------------------------------------------------
  // Route Stops
  // ---------------------------------------------------------------
  async addStop(routeId: string, input: RouteStopInput, caller: AuthenticatedUser, context?: ClientContext) {
    const route = await findScopedRoute(routeId, caller);

    let nextOrder = input.stopOrder;
    if (!nextOrder) {
      const maxStop = await prisma.routeStop.findFirst({
        where: { routeId },
        orderBy: { stopOrder: 'desc' },
        select: { stopOrder: true },
      });
      nextOrder = (maxStop?.stopOrder ?? 0) + 1;
    } else {
      const clash = await prisma.routeStop.findUnique({
        where: { routeId_stopOrder: { routeId, stopOrder: nextOrder } },
      });
      if (clash) {
        throw AppError.conflict(`Stop order #${nextOrder} is already occupied on this route`);
      }
    }

    const stop = await prisma.routeStop.create({
      data: {
        routeId,
        stopOrder: nextOrder,
        name: input.name,
        address: input.address,
        collectionLocationId: input.collectionLocationId ?? null,
        customerId: input.customerId ?? null,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        estimatedArrivalMin: input.estimatedArrivalMin ?? null,
        notes: input.notes ?? null,
      },
      include: {
        collectionLocation: { select: { id: true, name: true, code: true } },
        customer: { select: { id: true, name: true, customerNumber: true } },
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: route.organizationId,
      action: 'ROUTE_STOP_ADDED',
      entity: 'RouteStop',
      entityId: stop.id,
      details: { routeId, stopOrder: stop.stopOrder, name: stop.name },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return stop;
  },

  async updateStop(
    routeId: string,
    stopId: string,
    input: UpdateRouteStopInput,
    caller: AuthenticatedUser,
    context?: ClientContext
  ) {
    const route = await findScopedRoute(routeId, caller);
    const stop = await prisma.routeStop.findFirst({ where: { id: stopId, routeId } });
    if (!stop) throw AppError.notFound('Route stop not found');

    const updated = await prisma.routeStop.update({
      where: { id: stopId },
      data: {
        stopOrder: input.stopOrder,
        name: input.name,
        address: input.address,
        collectionLocationId: input.collectionLocationId,
        customerId: input.customerId,
        latitude: input.latitude,
        longitude: input.longitude,
        estimatedArrivalMin: input.estimatedArrivalMin,
        notes: input.notes,
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: route.organizationId,
      action: 'ROUTE_STOP_UPDATED',
      entity: 'RouteStop',
      entityId: stopId,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async deleteStop(routeId: string, stopId: string, caller: AuthenticatedUser, context?: ClientContext) {
    const route = await findScopedRoute(routeId, caller);
    const stop = await prisma.routeStop.findFirst({ where: { id: stopId, routeId } });
    if (!stop) throw AppError.notFound('Route stop not found');

    await prisma.routeStop.delete({ where: { id: stopId } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: route.organizationId,
      action: 'ROUTE_STOP_DELETED',
      entity: 'RouteStop',
      entityId: stopId,
      details: { routeId, name: stop.name },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },

  // ---------------------------------------------------------------
  // Route Runs (Completion Tracking & History)
  // ---------------------------------------------------------------
  async startRouteRun(routeId: string, input: CreateRouteRunInput, caller: AuthenticatedUser, context?: ClientContext) {
    const route = await findScopedRoute(routeId, caller);
    const now = new Date();
    const runDate = input.runDate ? new Date(input.runDate) : now;

    const run = await prisma.$transaction(async (tx) => {
      const createdRun = await tx.routeRun.create({
        data: {
          organizationId: route.organizationId,
          routeId,
          runDate,
          status: input.status,
          teamName: input.teamName ?? route.assignedTeamName,
          driverName: input.driverName ?? route.assignedDriverName,
          vehiclePlate: input.vehiclePlate ?? route.assignedVehiclePlate,
          totalStops: route._count.stops,
          stopsCompleted: 0,
          startedAt: input.status === 'IN_PROGRESS' ? now : null,
          notes: input.notes,
        },
      });

      if (input.status === 'IN_PROGRESS') {
        await tx.collectionRoute.update({
          where: { id: routeId },
          data: { status: 'IN_PROGRESS' },
        });
      }

      return createdRun;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: route.organizationId,
      action: 'ROUTE_RUN_STARTED',
      entity: 'RouteRun',
      entityId: run.id,
      details: { routeId, status: run.status, vehiclePlate: run.vehiclePlate },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return run;
  },

  async updateRouteRun(
    routeId: string,
    runId: string,
    input: UpdateRouteRunInput,
    caller: AuthenticatedUser,
    context?: ClientContext
  ) {
    const route = await findScopedRoute(routeId, caller);
    const run = await prisma.routeRun.findFirst({ where: { id: runId, routeId } });
    if (!run) throw AppError.notFound('Route run not found');

    const now = new Date();
    const nextStatus = input.status ?? run.status;

    const updated = await prisma.$transaction(async (tx) => {
      const updatedRun = await tx.routeRun.update({
        where: { id: runId },
        data: {
          status: nextStatus,
          stopsCompleted:
            input.stopsCompleted !== undefined
              ? input.stopsCompleted
              : nextStatus === 'COMPLETED'
                ? run.totalStops
                : run.stopsCompleted,
          actualDistanceKm: input.actualDistanceKm,
          actualDurationMin: input.actualDurationMin,
          startedAt: nextStatus === 'IN_PROGRESS' && !run.startedAt ? now : run.startedAt,
          completedAt: nextStatus === 'COMPLETED' || nextStatus === 'ABORTED' ? now : run.completedAt,
          notes: input.notes,
        },
      });

      if (nextStatus === 'COMPLETED' || nextStatus === 'ABORTED') {
        await tx.collectionRoute.update({
          where: { id: routeId },
          data: { status: 'ACTIVE' },
        });
      }

      return updatedRun;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: route.organizationId,
      action: 'ROUTE_RUN_UPDATED',
      entity: 'RouteRun',
      entityId: runId,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },
};
