import { prisma } from '../../config/database.js';
import { AppError } from '../../common/errors/AppError.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuthenticatedUser } from '../../common/middleware/authenticate.js';
import type {
  CreateScheduleInput,
  UpdateScheduleInput,
  ScheduleQuery,
  CalendarQuery,
} from './schedules.schemas.js';

export interface ClientContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

const SCHEDULE_INCLUDE = {
  route: { select: { id: true, code: true, name: true } },
  customer: { select: { id: true, customerNumber: true, name: true } },
  neighborhood: { select: { id: true, name: true, code: true } },
  serviceArea: { select: { id: true, name: true, code: true } },
  wasteCategory: { select: { id: true, name: true, code: true, colorHex: true } },
  organization: { select: { id: true, name: true, type: true } },
};

function timeToMinutes(hhmm: string): number {
  const parts = hhmm.split(':');
  const h = Number(parts[0] ?? 0);
  const m = Number(parts[1] ?? 0);
  return h * 60 + m;
}

function timesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  const a0 = timeToMinutes(startA);
  const a1 = timeToMinutes(endA);
  const b0 = timeToMinutes(startB);
  const b1 = timeToMinutes(endB);
  return a0 < b1 && b0 < a1;
}

function effectiveDays(frequency: string, daysOfWeek: number[]): number[] {
  if (daysOfWeek.length > 0) return daysOfWeek;
  if (frequency === 'DAILY') return [0, 1, 2, 3, 4, 5, 6];
  return [];
}

function scheduleDaysOverlap(
  a: { frequency: string; daysOfWeek: number[]; dayOfMonth: number | null },
  b: { frequency: string; daysOfWeek: number[]; dayOfMonth: number | null }
): boolean {
  if (a.frequency === 'MONTHLY' && b.frequency === 'MONTHLY') {
    return a.dayOfMonth !== null && b.dayOfMonth !== null && a.dayOfMonth === b.dayOfMonth;
  }
  const daysA = effectiveDays(a.frequency, a.daysOfWeek);
  const daysB = effectiveDays(b.frequency, b.daysOfWeek);
  if (daysA.length > 0 && daysB.length > 0) {
    return daysA.some((d) => daysB.includes(d));
  }
  // If one is MONTHLY/ONE_TIME and the other is DAILY, they can collide
  return a.frequency === 'DAILY' || b.frequency === 'DAILY';
}

interface ConflictCandidate {
  organizationId: string;
  frequency: string;
  daysOfWeek: number[];
  dayOfMonth: number | null;
  startTime: string;
  endTime: string;
  routeId: string | null;
  assignedVehiclePlate: string | null;
  assignedDriverName: string | null;
}

async function assertNoScheduleConflict(candidate: ConflictCandidate, excludeId?: string) {
  if (!candidate.routeId && !candidate.assignedVehiclePlate && !candidate.assignedDriverName) {
    return;
  }

  const activeSchedules = await prisma.collectionSchedule.findMany({
    where: {
      organizationId: candidate.organizationId,
      status: 'ACTIVE',
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
  });

  for (const existing of activeSchedules) {
    if (!timesOverlap(candidate.startTime, candidate.endTime, existing.startTime, existing.endTime)) {
      continue;
    }

    if (!scheduleDaysOverlap(candidate, existing)) {
      continue;
    }

    if (
      candidate.assignedVehiclePlate &&
      existing.assignedVehiclePlate &&
      candidate.assignedVehiclePlate.toUpperCase() === existing.assignedVehiclePlate.toUpperCase()
    ) {
      throw AppError.conflict(
        `Scheduling conflict: Vehicle ${candidate.assignedVehiclePlate} is already assigned to schedule ${existing.scheduleCode} (${existing.startTime}-${existing.endTime})`
      );
    }

    if (
      candidate.assignedDriverName &&
      existing.assignedDriverName &&
      candidate.assignedDriverName.trim().toLowerCase() === existing.assignedDriverName.trim().toLowerCase()
    ) {
      throw AppError.conflict(
        `Scheduling conflict: Driver ${candidate.assignedDriverName} is already assigned to schedule ${existing.scheduleCode} (${existing.startTime}-${existing.endTime})`
      );
    }

    if (candidate.routeId && existing.routeId && candidate.routeId === existing.routeId) {
      throw AppError.conflict(
        `Scheduling conflict: This route is already scheduled in ${existing.scheduleCode} during ${existing.startTime}-${existing.endTime}`
      );
    }
  }
}

async function findScopedSchedule(id: string, caller: AuthenticatedUser) {
  const existing = await prisma.collectionSchedule.findUnique({ where: { id } });
  if (!existing) throw AppError.notFound('Collection schedule not found');
  if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
    throw AppError.notFound('Collection schedule not found');
  }
  return existing;
}

export const schedulesService = {
  async listSchedules(query: ScheduleQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    if (query.status) where.status = query.status;
    if (query.frequency) where.frequency = query.frequency;
    if (query.targetType) where.targetType = query.targetType;
    if (query.routeId) where.routeId = query.routeId;
    if (query.customerId) where.customerId = query.customerId;

    if (query.search) {
      where.OR = [
        { scheduleCode: { contains: query.search, mode: 'insensitive' } },
        { title: { contains: query.search, mode: 'insensitive' } },
        { assignedTeamName: { contains: query.search, mode: 'insensitive' } },
        { assignedDriverName: { contains: query.search, mode: 'insensitive' } },
        { assignedVehiclePlate: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    return prisma.collectionSchedule.findMany({
      where,
      orderBy: [{ status: 'asc' }, { startTime: 'asc' }],
      include: SCHEDULE_INCLUDE,
    });
  },

  async getScheduleById(id: string, caller: AuthenticatedUser) {
    const schedule = await prisma.collectionSchedule.findUnique({
      where: { id },
      include: SCHEDULE_INCLUDE,
    });
    if (!schedule) throw AppError.notFound('Collection schedule not found');
    if (!caller.isSuperAdmin && schedule.organizationId !== caller.organizationId) {
      throw AppError.notFound('Collection schedule not found');
    }
    return schedule;
  },

  async createSchedule(input: CreateScheduleInput, caller: AuthenticatedUser, context?: ClientContext) {
    const targetOrgId = caller.isSuperAdmin
      ? input.organizationId ?? caller.organizationId
      : caller.organizationId;

    if (!targetOrgId) {
      throw AppError.badRequest('An organizationId is required to create a schedule');
    }

    // Verify optional route belongs to organization
    let resolvedTeam = input.assignedTeamName ?? null;
    let resolvedDriver = input.assignedDriverName ?? null;
    let resolvedVehicle = input.assignedVehiclePlate ?? null;

    if (input.routeId) {
      const route = await prisma.collectionRoute.findUnique({ where: { id: input.routeId } });
      if (!route || route.organizationId !== targetOrgId) {
        throw AppError.notFound('Collection route not found');
      }
      if (!resolvedTeam) resolvedTeam = route.assignedTeamName;
      if (!resolvedDriver) resolvedDriver = route.assignedDriverName;
      if (!resolvedVehicle) resolvedVehicle = route.assignedVehiclePlate;
    }

    const scheduleCode =
      input.scheduleCode ?? `SCH-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const duplicate = await prisma.collectionSchedule.findUnique({
      where: { organizationId_scheduleCode: { organizationId: targetOrgId, scheduleCode } },
    });
    if (duplicate) {
      throw AppError.conflict(`Schedule code ${scheduleCode} already exists`);
    }

    const normalizedDays =
      input.frequency === 'DAILY' && input.daysOfWeek.length === 0
        ? [0, 1, 2, 3, 4, 5, 6]
        : Array.from(new Set(input.daysOfWeek)).sort((a, b) => a - b);

    if (input.status === 'ACTIVE') {
      await assertNoScheduleConflict({
        organizationId: targetOrgId,
        frequency: input.frequency,
        daysOfWeek: normalizedDays,
        dayOfMonth: input.dayOfMonth ?? null,
        startTime: input.startTime,
        endTime: input.endTime,
        routeId: input.routeId ?? null,
        assignedVehiclePlate: resolvedVehicle,
        assignedDriverName: resolvedDriver,
      });
    }

    const created = await prisma.collectionSchedule.create({
      data: {
        organizationId: targetOrgId,
        scheduleCode,
        title: input.title,
        description: input.description,
        frequency: input.frequency,
        targetType: input.targetType,
        status: input.status,
        daysOfWeek: normalizedDays,
        dayOfMonth: input.dayOfMonth ?? null,
        startTime: input.startTime,
        endTime: input.endTime,
        effectiveFrom: input.effectiveFrom ? new Date(input.effectiveFrom) : new Date(),
        effectiveTo: input.effectiveTo ? new Date(input.effectiveTo) : null,
        routeId: input.routeId ?? null,
        customerId: input.customerId ?? null,
        neighborhoodId: input.neighborhoodId ?? null,
        serviceAreaId: input.serviceAreaId ?? null,
        wasteCategoryId: input.wasteCategoryId ?? null,
        assignedTeamName: resolvedTeam,
        assignedDriverName: resolvedDriver,
        assignedVehiclePlate: resolvedVehicle,
        notes: input.notes,
      },
      include: SCHEDULE_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: 'SCHEDULE_CREATED',
      entity: 'CollectionSchedule',
      entityId: created.id,
      details: {
        scheduleCode: created.scheduleCode,
        frequency: created.frequency,
        startTime: created.startTime,
        endTime: created.endTime,
      },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return created;
  },

  async updateSchedule(id: string, input: UpdateScheduleInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedSchedule(id, caller);

    const nextStatus = input.status ?? existing.status;
    const nextFrequency = input.frequency ?? existing.frequency;
    const nextDays = input.daysOfWeek ?? existing.daysOfWeek;
    const nextDayOfMonth = input.dayOfMonth !== undefined ? input.dayOfMonth : existing.dayOfMonth;
    const nextStart = input.startTime ?? existing.startTime;
    const nextEnd = input.endTime ?? existing.endTime;
    const nextRouteId = input.routeId !== undefined ? input.routeId : existing.routeId;
    const nextVehicle =
      input.assignedVehiclePlate !== undefined ? input.assignedVehiclePlate : existing.assignedVehiclePlate;
    const nextDriver =
      input.assignedDriverName !== undefined ? input.assignedDriverName : existing.assignedDriverName;

    if (nextStart >= nextEnd) {
      throw AppError.badRequest('End time must be later than start time');
    }

    if (nextStatus === 'ACTIVE') {
      await assertNoScheduleConflict(
        {
          organizationId: existing.organizationId,
          frequency: nextFrequency,
          daysOfWeek: nextDays,
          dayOfMonth: nextDayOfMonth,
          startTime: nextStart,
          endTime: nextEnd,
          routeId: nextRouteId,
          assignedVehiclePlate: nextVehicle,
          assignedDriverName: nextDriver,
        },
        id
      );
    }

    const updated = await prisma.collectionSchedule.update({
      where: { id },
      data: {
        title: input.title,
        description: input.description,
        frequency: input.frequency,
        targetType: input.targetType,
        status: input.status,
        daysOfWeek: input.daysOfWeek,
        dayOfMonth: input.dayOfMonth,
        startTime: input.startTime,
        endTime: input.endTime,
        effectiveFrom: input.effectiveFrom ? new Date(input.effectiveFrom) : undefined,
        effectiveTo:
          input.effectiveTo !== undefined ? (input.effectiveTo ? new Date(input.effectiveTo) : null) : undefined,
        routeId: input.routeId,
        customerId: input.customerId,
        neighborhoodId: input.neighborhoodId,
        serviceAreaId: input.serviceAreaId,
        wasteCategoryId: input.wasteCategoryId,
        assignedTeamName: input.assignedTeamName,
        assignedDriverName: input.assignedDriverName,
        assignedVehiclePlate: input.assignedVehiclePlate,
        notes: input.notes,
      },
      include: SCHEDULE_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'SCHEDULE_UPDATED',
      entity: 'CollectionSchedule',
      entityId: id,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async deleteSchedule(id: string, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedSchedule(id, caller);
    await prisma.collectionSchedule.delete({ where: { id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'SCHEDULE_DELETED',
      entity: 'CollectionSchedule',
      entityId: id,
      details: { scheduleCode: existing.scheduleCode, title: existing.title },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },

  async getScheduleCalendar(query: CalendarQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = { status: 'ACTIVE' };
    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    const schedules = await prisma.collectionSchedule.findMany({
      where,
      orderBy: { startTime: 'asc' },
      include: SCHEDULE_INCLUDE,
    });

    const startDate = query.startDate ? new Date(query.startDate) : new Date();
    startDate.setUTCHours(0, 0, 0, 0);
    const numDays = query.days ?? 7;

    const calendar: Array<{
      date: string;
      dayOfWeek: number;
      events: Array<{
        scheduleId: string;
        scheduleCode: string;
        title: string;
        frequency: string;
        startTime: string;
        endTime: string;
        routeName: string | null;
        assignedTeamName: string | null;
        assignedVehiclePlate: string | null;
        wasteCategoryName: string | null;
        wasteCategoryColor: string | null;
      }>;
    }> = [];

    for (let i = 0; i < numDays; i++) {
      const current = new Date(startDate);
      current.setUTCDate(startDate.getUTCDate() + i);
      const dayOfWeek = current.getUTCDay();
      const dayOfMonth = current.getUTCDate();
      const dateStr = current.toISOString().slice(0, 10);

      const events = schedules
        .filter((sch) => {
          if (current < new Date(sch.effectiveFrom.toISOString().slice(0, 10))) return false;
          if (sch.effectiveTo && current > sch.effectiveTo) return false;

          if (sch.frequency === 'DAILY') {
            return sch.daysOfWeek.length === 0 || sch.daysOfWeek.includes(dayOfWeek);
          }
          if (sch.frequency === 'WEEKLY' || sch.frequency === 'BIWEEKLY') {
            return sch.daysOfWeek.includes(dayOfWeek);
          }
          if (sch.frequency === 'MONTHLY') {
            return sch.dayOfMonth === dayOfMonth;
          }
          if (sch.frequency === 'ONE_TIME') {
            return sch.effectiveFrom.toISOString().slice(0, 10) === dateStr;
          }
          return false;
        })
        .map((sch) => ({
          scheduleId: sch.id,
          scheduleCode: sch.scheduleCode,
          title: sch.title,
          frequency: sch.frequency,
          startTime: sch.startTime,
          endTime: sch.endTime,
          routeName: sch.route?.name ?? null,
          assignedTeamName: sch.assignedTeamName,
          assignedVehiclePlate: sch.assignedVehiclePlate,
          wasteCategoryName: sch.wasteCategory?.name ?? null,
          wasteCategoryColor: sch.wasteCategory?.colorHex ?? null,
        }));

      calendar.push({ date: dateStr, dayOfWeek, events });
    }

    return calendar;
  },
};
