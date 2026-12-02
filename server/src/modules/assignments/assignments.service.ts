import { prisma } from '../../config/database.js';
import { AppError } from '../../common/errors/AppError.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuthenticatedUser } from '../../common/middleware/authenticate.js';
import type {
  CreateAssignmentInput,
  UpdateAssignmentInput,
  AssignmentActionNotesInput,
  AssignmentQuery,
} from './assignments.schemas.js';

export interface ClientContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

const ASSIGNMENT_INCLUDE = {
  team: { select: { id: true, teamCode: true, name: true, shiftType: true } },
  driver: {
    select: {
      id: true,
      employeeNumber: true,
      firstName: true,
      lastName: true,
      phone: true,
      employmentStatus: true,
      licenseNumber: true,
    },
  },
  vehicle: {
    select: {
      id: true,
      registrationNumber: true,
      make: true,
      model: true,
      vehicleType: true,
      status: true,
      capacityTonnes: true,
    },
  },
  route: { select: { id: true, code: true, name: true, startLocation: true, endLocation: true } },
  collectionRequest: {
    select: { id: true, requestNumber: true, status: true, locationSummary: true },
  },
  organization: { select: { id: true, name: true, type: true } },
};

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

function timesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return timeToMinutes(startA) < timeToMinutes(endB) && timeToMinutes(startB) < timeToMinutes(endA);
}

function normalizeDateDay(dateInput: string): Date {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) throw AppError.badRequest('Invalid assignment date');
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

async function validateAndCheckConflicts(
  params: {
    organizationId: string;
    assignmentDate: Date;
    startTime: string;
    endTime: string;
    teamId: string | null;
    driverId: string | null;
    vehicleId: string | null;
    routeId: string | null;
    collectionRequestId: string | null;
  },
  excludeId?: string
) {
  // 1. Validate vehicle ownership & availability
  if (params.vehicleId) {
    const vehicle = await prisma.vehicle.findUnique({ where: { id: params.vehicleId } });
    if (!vehicle || vehicle.organizationId !== params.organizationId) {
      throw AppError.notFound('Vehicle not found');
    }
    if (vehicle.status === 'UNDER_MAINTENANCE' || vehicle.status === 'OUT_OF_SERVICE') {
      throw AppError.conflict(
        `Dispatch blocked: Vehicle ${vehicle.registrationNumber} is currently ${vehicle.status}`
      );
    }
  }

  // 2. Validate driver ownership & ACTIVE status
  if (params.driverId) {
    const driver = await prisma.employee.findUnique({ where: { id: params.driverId } });
    if (!driver || driver.organizationId !== params.organizationId) {
      throw AppError.notFound('Driver employee not found');
    }
    if (driver.employmentStatus !== 'ACTIVE') {
      throw AppError.conflict(
        `Dispatch blocked: Employee ${driver.firstName} ${driver.lastName} is ${driver.employmentStatus}`
      );
    }
  }

  // 3. Validate team ownership & active state
  if (params.teamId) {
    const team = await prisma.collectionTeam.findUnique({ where: { id: params.teamId } });
    if (!team || team.organizationId !== params.organizationId) {
      throw AppError.notFound('Collection team not found');
    }
    if (!team.isActive) {
      throw AppError.conflict(`Dispatch blocked: Collection team ${team.name} is inactive`);
    }
  }

  // 4. Validate optional route & collection request ownership
  if (params.routeId) {
    const route = await prisma.collectionRoute.findUnique({ where: { id: params.routeId } });
    if (!route || route.organizationId !== params.organizationId) {
      throw AppError.notFound('Collection route not found');
    }
  }

  if (params.collectionRequestId) {
    const req = await prisma.collectionRequest.findUnique({ where: { id: params.collectionRequestId } });
    if (!req || req.organizationId !== params.organizationId) {
      throw AppError.notFound('Collection request not found');
    }
  }

  // 5. Same-day overlapping time-window double-booking guard
  if (!params.vehicleId && !params.driverId && !params.teamId) return;

  const dayStart = params.assignmentDate;
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

  const sameDayActive = await prisma.operationalAssignment.findMany({
    where: {
      organizationId: params.organizationId,
      assignmentDate: { gte: dayStart, lt: dayEnd },
      status: { in: ['SCHEDULED', 'DISPATCHED', 'IN_PROGRESS'] },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    include: {
      vehicle: { select: { registrationNumber: true } },
      driver: { select: { firstName: true, lastName: true } },
      team: { select: { name: true } },
    },
  });

  for (const other of sameDayActive) {
    if (!timesOverlap(params.startTime, params.endTime, other.startTime, other.endTime)) continue;

    if (params.vehicleId && other.vehicleId === params.vehicleId) {
      throw AppError.conflict(
        `Dispatch conflict: Vehicle ${other.vehicle?.registrationNumber ?? ''} is already assigned to ${other.assignmentCode} (${other.startTime}-${other.endTime})`
      );
    }

    if (params.driverId && other.driverId === params.driverId) {
      throw AppError.conflict(
        `Dispatch conflict: Driver ${other.driver?.firstName ?? ''} ${other.driver?.lastName ?? ''} is already assigned to ${other.assignmentCode} (${other.startTime}-${other.endTime})`
      );
    }

    if (params.teamId && other.teamId === params.teamId) {
      throw AppError.conflict(
        `Dispatch conflict: Team ${other.team?.name ?? ''} is already assigned to ${other.assignmentCode} (${other.startTime}-${other.endTime})`
      );
    }
  }
}

async function findScopedAssignment(id: string, caller: AuthenticatedUser) {
  const existing = await prisma.operationalAssignment.findUnique({ where: { id } });
  if (!existing) throw AppError.notFound('Operational assignment not found');
  if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
    throw AppError.notFound('Operational assignment not found');
  }
  return existing;
}

export const assignmentsService = {
  async listAssignments(query: AssignmentQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    if (query.status) where.status = query.status;
    if (query.shiftType) where.shiftType = query.shiftType;
    if (query.vehicleId) where.vehicleId = query.vehicleId;
    if (query.driverId) where.driverId = query.driverId;
    if (query.teamId) where.teamId = query.teamId;

    if (query.date) {
      const start = normalizeDateDay(query.date);
      const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
      where.assignmentDate = { gte: start, lt: end };
    }

    if (query.search) {
      where.OR = [
        { assignmentCode: { contains: query.search, mode: 'insensitive' } },
        { title: { contains: query.search, mode: 'insensitive' } },
        { notes: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    return prisma.operationalAssignment.findMany({
      where,
      orderBy: [{ assignmentDate: 'desc' }, { startTime: 'asc' }],
      include: ASSIGNMENT_INCLUDE,
    });
  },

  async getSummary(caller: AuthenticatedUser, organizationId?: string) {
    const where: Record<string, unknown> = {};
    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (organizationId) {
      where.organizationId = organizationId;
    }

    const items = await prisma.operationalAssignment.findMany({
      where,
      select: { status: true },
    });

    const byStatus = {
      SCHEDULED: 0,
      DISPATCHED: 0,
      IN_PROGRESS: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };
    for (const item of items) {
      byStatus[item.status] += 1;
    }

    return {
      totalAssignments: items.length,
      activeCount: byStatus.SCHEDULED + byStatus.DISPATCHED + byStatus.IN_PROGRESS,
      byStatus,
    };
  },

  async getAssignmentById(id: string, caller: AuthenticatedUser) {
    const item = await prisma.operationalAssignment.findUnique({
      where: { id },
      include: ASSIGNMENT_INCLUDE,
    });
    if (!item) throw AppError.notFound('Operational assignment not found');
    if (!caller.isSuperAdmin && item.organizationId !== caller.organizationId) {
      throw AppError.notFound('Operational assignment not found');
    }
    return item;
  },

  async createAssignment(input: CreateAssignmentInput, caller: AuthenticatedUser, context?: ClientContext) {
    const targetOrgId = caller.isSuperAdmin
      ? input.organizationId ?? caller.organizationId
      : caller.organizationId;

    if (!targetOrgId) {
      throw AppError.badRequest('An organizationId is required to create an assignment');
    }

    const assignmentDate = normalizeDateDay(input.assignmentDate);

    await validateAndCheckConflicts({
      organizationId: targetOrgId,
      assignmentDate,
      startTime: input.startTime,
      endTime: input.endTime,
      teamId: input.teamId ?? null,
      driverId: input.driverId ?? null,
      vehicleId: input.vehicleId ?? null,
      routeId: input.routeId ?? null,
      collectionRequestId: input.collectionRequestId ?? null,
    });

    const assignmentCode =
      input.assignmentCode ?? `ASN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const duplicate = await prisma.operationalAssignment.findUnique({
      where: { organizationId_assignmentCode: { organizationId: targetOrgId, assignmentCode } },
    });
    if (duplicate) {
      throw AppError.conflict(`Assignment code ${assignmentCode} already exists`);
    }

    const created = await prisma.operationalAssignment.create({
      data: {
        organizationId: targetOrgId,
        assignmentCode,
        title: input.title,
        assignmentDate,
        shiftType: input.shiftType,
        startTime: input.startTime,
        endTime: input.endTime,
        status: 'SCHEDULED',
        teamId: input.teamId ?? null,
        driverId: input.driverId ?? null,
        vehicleId: input.vehicleId ?? null,
        routeId: input.routeId ?? null,
        collectionRequestId: input.collectionRequestId ?? null,
        notes: input.notes,
      },
      include: ASSIGNMENT_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: 'ASSIGNMENT_CREATED',
      entity: 'OperationalAssignment',
      entityId: created.id,
      details: { assignmentCode: created.assignmentCode, title: created.title },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return created;
  },

  async updateAssignment(id: string, input: UpdateAssignmentInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedAssignment(id, caller);
    if (existing.status === 'COMPLETED' || existing.status === 'CANCELLED') {
      throw AppError.conflict(`Cannot modify an assignment with status ${existing.status}`);
    }

    const nextDate = input.assignmentDate ? normalizeDateDay(input.assignmentDate) : existing.assignmentDate;
    const nextStart = input.startTime ?? existing.startTime;
    const nextEnd = input.endTime ?? existing.endTime;
    if (nextStart >= nextEnd) throw AppError.badRequest('End time must be later than start time');

    await validateAndCheckConflicts(
      {
        organizationId: existing.organizationId,
        assignmentDate: nextDate,
        startTime: nextStart,
        endTime: nextEnd,
        teamId: input.teamId !== undefined ? input.teamId : existing.teamId,
        driverId: input.driverId !== undefined ? input.driverId : existing.driverId,
        vehicleId: input.vehicleId !== undefined ? input.vehicleId : existing.vehicleId,
        routeId: input.routeId !== undefined ? input.routeId : existing.routeId,
        collectionRequestId:
          input.collectionRequestId !== undefined ? input.collectionRequestId : existing.collectionRequestId,
      },
      id
    );

    const updated = await prisma.operationalAssignment.update({
      where: { id },
      data: {
        title: input.title,
        assignmentDate: nextDate,
        shiftType: input.shiftType,
        startTime: input.startTime,
        endTime: input.endTime,
        teamId: input.teamId,
        driverId: input.driverId,
        vehicleId: input.vehicleId,
        routeId: input.routeId,
        collectionRequestId: input.collectionRequestId,
        notes: input.notes,
      },
      include: ASSIGNMENT_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'ASSIGNMENT_UPDATED',
      entity: 'OperationalAssignment',
      entityId: id,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async dispatchAssignment(
    id: string,
    input: AssignmentActionNotesInput,
    caller: AuthenticatedUser,
    context?: ClientContext
  ) {
    const existing = await findScopedAssignment(id, caller);
    if (existing.status !== 'SCHEDULED') {
      throw AppError.conflict(`Only SCHEDULED assignments can be dispatched (current: ${existing.status})`);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.operationalAssignment.update({
        where: { id },
        data: {
          status: 'DISPATCHED',
          dispatchedAt: new Date(),
          notes: input.notes ?? existing.notes,
        },
        include: ASSIGNMENT_INCLUDE,
      });

      if (existing.vehicleId) {
        await tx.vehicle.updateMany({
          where: { id: existing.vehicleId, status: 'AVAILABLE' },
          data: { status: 'ASSIGNED' },
        });
      }

      return rec;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'ASSIGNMENT_DISPATCHED',
      entity: 'OperationalAssignment',
      entityId: id,
      details: { assignmentCode: existing.assignmentCode },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async startAssignment(
    id: string,
    input: AssignmentActionNotesInput,
    caller: AuthenticatedUser,
    context?: ClientContext
  ) {
    const existing = await findScopedAssignment(id, caller);
    if (existing.status !== 'DISPATCHED' && existing.status !== 'SCHEDULED') {
      throw AppError.conflict(`Cannot start assignment in status ${existing.status}`);
    }

    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.operationalAssignment.update({
        where: { id },
        data: {
          status: 'IN_PROGRESS',
          dispatchedAt: existing.dispatchedAt ?? now,
          startedAt: now,
          notes: input.notes ?? existing.notes,
        },
        include: ASSIGNMENT_INCLUDE,
      });

      if (existing.vehicleId) {
        await tx.vehicle.updateMany({
          where: { id: existing.vehicleId, status: { in: ['AVAILABLE', 'ASSIGNED'] } },
          data: { status: 'IN_SERVICE' },
        });
      }

      return rec;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'ASSIGNMENT_STARTED',
      entity: 'OperationalAssignment',
      entityId: id,
      details: { assignmentCode: existing.assignmentCode },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async completeAssignment(
    id: string,
    input: AssignmentActionNotesInput,
    caller: AuthenticatedUser,
    context?: ClientContext
  ) {
    const existing = await findScopedAssignment(id, caller);
    if (existing.status !== 'IN_PROGRESS' && existing.status !== 'DISPATCHED') {
      throw AppError.conflict(`Only DISPATCHED or IN_PROGRESS assignments can be completed (current: ${existing.status})`);
    }

    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.operationalAssignment.update({
        where: { id },
        data: {
          status: 'COMPLETED',
          completedAt: now,
          completionNotes: input.notes,
        },
        include: ASSIGNMENT_INCLUDE,
      });

      if (existing.vehicleId) {
        await tx.vehicle.updateMany({
          where: { id: existing.vehicleId, status: { in: ['IN_SERVICE', 'ASSIGNED'] } },
          data: { status: 'AVAILABLE' },
        });
      }

      return rec;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'ASSIGNMENT_COMPLETED',
      entity: 'OperationalAssignment',
      entityId: id,
      details: { assignmentCode: existing.assignmentCode, completionNotes: input.notes },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async cancelAssignment(
    id: string,
    input: AssignmentActionNotesInput,
    caller: AuthenticatedUser,
    context?: ClientContext
  ) {
    const existing = await findScopedAssignment(id, caller);
    if (existing.status === 'COMPLETED' || existing.status === 'CANCELLED') {
      throw AppError.conflict(`Cannot cancel an assignment with status ${existing.status}`);
    }

    const updated = await prisma.operationalAssignment.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        completionNotes: input.notes ?? 'Cancelled by dispatch',
      },
      include: ASSIGNMENT_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'ASSIGNMENT_CANCELLED',
      entity: 'OperationalAssignment',
      entityId: id,
      details: { assignmentCode: existing.assignmentCode, notes: input.notes },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async deleteAssignment(id: string, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedAssignment(id, caller);
    await prisma.operationalAssignment.delete({ where: { id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'ASSIGNMENT_DELETED',
      entity: 'OperationalAssignment',
      entityId: id,
      details: { assignmentCode: existing.assignmentCode },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },
};
