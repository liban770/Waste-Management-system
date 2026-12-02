import { prisma } from '../../config/database.js';
import { AppError } from '../../common/errors/AppError.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import { normalizeToKg } from '../waste/waste.service.js';
import type { AuthenticatedUser } from '../../common/middleware/authenticate.js';
import type {
  CreateCollectionInput,
  UpdateCollectionInput,
  ApproveCollectionInput,
  ScheduleCollectionInput,
  AssignCollectionInput,
  StartCollectionInput,
  CompleteCollectionInput,
  CancelCollectionInput,
  FailCollectionInput,
  CollectionQuery,
} from './collections.schemas.js';

export interface ClientContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

const COLLECTION_INCLUDE = {
  customer: {
    select: { id: true, customerNumber: true, name: true, type: true, phone: true },
  },
  customerAddress: {
    select: { id: true, label: true, addressLine1: true },
  },
  serviceArea: {
    select: { id: true, name: true, code: true },
  },
  collectionLocation: {
    select: { id: true, name: true, code: true, address: true },
  },
  wasteCategory: {
    select: { id: true, name: true, code: true, colorHex: true, isHazardous: true, isRecyclable: true },
  },
  wasteType: {
    select: { id: true, name: true, code: true, hazardLevel: true },
  },
  requestedBy: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
  approvedBy: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
  wasteRecord: {
    select: { id: true, recordNumber: true, quantityKg: true, disposalMethod: true },
  },
  organization: {
    select: { id: true, name: true, type: true },
  },
};

function parseDate(value?: string): Date {
  if (!value) return new Date();
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw AppError.badRequest('Invalid date value provided');
  }
  return parsed;
}

async function findScopedRequest(id: string, caller: AuthenticatedUser) {
  const existing = await prisma.collectionRequest.findUnique({ where: { id } });
  if (!existing) throw AppError.notFound('Collection request not found');
  if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
    throw AppError.notFound('Collection request not found');
  }
  return existing;
}

export const collectionsService = {
  async listCollections(query: CollectionQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    if (query.status) where.status = query.status;
    if (query.priority) where.priority = query.priority;
    if (query.requestType) where.requestType = query.requestType;
    if (query.customerId) where.customerId = query.customerId;
    if (query.wasteCategoryId) where.wasteCategoryId = query.wasteCategoryId;
    if (query.serviceAreaId) where.serviceAreaId = query.serviceAreaId;

    if (query.search) {
      where.OR = [
        { requestNumber: { contains: query.search, mode: 'insensitive' } },
        { locationSummary: { contains: query.search, mode: 'insensitive' } },
        { assignedTeamName: { contains: query.search, mode: 'insensitive' } },
        { assignedDriverName: { contains: query.search, mode: 'insensitive' } },
        { assignedVehiclePlate: { contains: query.search, mode: 'insensitive' } },
        { notes: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const skip = (page - 1) * pageSize;

    const [items, totalItems] = await Promise.all([
      prisma.collectionRequest.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: COLLECTION_INCLUDE,
      }),
      prisma.collectionRequest.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page,
        pageSize,
        totalItems,
        totalPages: Math.ceil(totalItems / pageSize),
      },
    };
  },

  async getCollectionById(id: string, caller: AuthenticatedUser) {
    const record = await prisma.collectionRequest.findUnique({
      where: { id },
      include: {
        ...COLLECTION_INCLUDE,
        history: {
          orderBy: { createdAt: 'asc' },
          include: {
            changedBy: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
        },
      },
    });

    if (!record) throw AppError.notFound('Collection request not found');
    if (!caller.isSuperAdmin && record.organizationId !== caller.organizationId) {
      throw AppError.notFound('Collection request not found');
    }

    return record;
  },

  async getCollectionSummary(caller: AuthenticatedUser, organizationId?: string) {
    const where: Record<string, unknown> = {};
    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (organizationId) {
      where.organizationId = organizationId;
    }

    const records = await prisma.collectionRequest.findMany({
      where,
      select: {
        status: true,
        actualQuantityKg: true,
      },
    });

    const byStatus = {
      PENDING: 0,
      APPROVED: 0,
      SCHEDULED: 0,
      ASSIGNED: 0,
      IN_PROGRESS: 0,
      COMPLETED: 0,
      CANCELLED: 0,
      FAILED: 0,
    };

    let totalCollectedKg = 0;

    for (const r of records) {
      byStatus[r.status] += 1;
      if (r.status === 'COMPLETED' && r.actualQuantityKg) {
        totalCollectedKg += r.actualQuantityKg;
      }
    }

    const totalRequests = records.length;
    const finalizedCount = byStatus.COMPLETED + byStatus.FAILED;
    const completionRatePercent =
      finalizedCount > 0 ? Number(((byStatus.COMPLETED / finalizedCount) * 100).toFixed(1)) : 100;

    return {
      totalRequests,
      activeRequests:
        byStatus.PENDING + byStatus.APPROVED + byStatus.SCHEDULED + byStatus.ASSIGNED + byStatus.IN_PROGRESS,
      byStatus,
      totalCollectedKg: Number(totalCollectedKg.toFixed(2)),
      totalCollectedTonnes: Number((totalCollectedKg / 1000).toFixed(3)),
      completionRatePercent,
    };
  },

  async createCollection(input: CreateCollectionInput, caller: AuthenticatedUser, context?: ClientContext) {
    const targetOrgId = caller.isSuperAdmin
      ? input.organizationId ?? caller.organizationId
      : caller.organizationId;

    if (!targetOrgId) {
      throw AppError.badRequest('An organizationId is required to create a collection request');
    }

    // Verify category
    const category = await prisma.wasteCategory.findUnique({ where: { id: input.wasteCategoryId } });
    if (!category || (category.organizationId !== null && category.organizationId !== targetOrgId)) {
      throw AppError.notFound('Waste category not found');
    }

    if (input.wasteTypeId) {
      const wt = await prisma.wasteType.findUnique({ where: { id: input.wasteTypeId } });
      if (!wt || (wt.organizationId !== null && wt.organizationId !== targetOrgId)) {
        throw AppError.notFound('Waste type not found');
      }
      if (wt.categoryId !== input.wasteCategoryId) {
        throw AppError.badRequest('Selected waste type does not belong to the chosen waste category');
      }
    }

    if (input.customerId) {
      const customer = await prisma.customer.findUnique({ where: { id: input.customerId } });
      if (!customer || customer.organizationId !== targetOrgId) {
        throw AppError.notFound('Customer not found');
      }
    }

    let resolvedServiceAreaId = input.serviceAreaId ?? null;
    if (input.collectionLocationId) {
      const loc = await prisma.collectionLocation.findUnique({ where: { id: input.collectionLocationId } });
      if (!loc || loc.organizationId !== targetOrgId) {
        throw AppError.notFound('Collection location not found');
      }
      if (!resolvedServiceAreaId) resolvedServiceAreaId = loc.serviceAreaId;
    }

    const requestNumber =
      input.requestNumber ?? `COL-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

    const duplicate = await prisma.collectionRequest.findUnique({
      where: { organizationId_requestNumber: { organizationId: targetOrgId, requestNumber } },
    });
    if (duplicate) {
      throw AppError.conflict(`Collection request number ${requestNumber} already exists`);
    }

    const created = await prisma.$transaction(async (tx) => {
      const reqRecord = await tx.collectionRequest.create({
        data: {
          organizationId: targetOrgId,
          requestNumber,
          requestType: input.requestType,
          status: 'PENDING',
          priority: input.priority,
          customerId: input.customerId ?? null,
          customerAddressId: input.customerAddressId ?? null,
          serviceAreaId: resolvedServiceAreaId,
          collectionLocationId: input.collectionLocationId ?? null,
          wasteCategoryId: input.wasteCategoryId,
          wasteTypeId: input.wasteTypeId ?? null,
          locationSummary: input.locationSummary,
          estimatedQuantity: input.estimatedQuantity ?? null,
          estimatedUnit: input.estimatedUnit,
          requestedDate: parseDate(input.requestedDate),
          notes: input.notes,
          requestedById: caller.id,
        },
        include: COLLECTION_INCLUDE,
      });

      await tx.collectionStatusHistory.create({
        data: {
          collectionRequestId: reqRecord.id,
          fromStatus: null,
          toStatus: 'PENDING',
          changedById: caller.id,
          reason: input.notes || 'Collection request submitted',
        },
      });

      return reqRecord;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: 'COLLECTION_CREATED',
      entity: 'CollectionRequest',
      entityId: created.id,
      details: { requestNumber: created.requestNumber, requestType: created.requestType, priority: created.priority },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return created;
  },

  async updateCollection(id: string, input: UpdateCollectionInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedRequest(id, caller);

    if (existing.status === 'COMPLETED' || existing.status === 'CANCELLED' || existing.status === 'FAILED') {
      throw AppError.conflict(`Cannot edit a collection request with status ${existing.status}`);
    }

    const updated = await prisma.collectionRequest.update({
      where: { id },
      data: {
        priority: input.priority,
        wasteCategoryId: input.wasteCategoryId,
        wasteTypeId: input.wasteTypeId,
        locationSummary: input.locationSummary,
        estimatedQuantity: input.estimatedQuantity,
        estimatedUnit: input.estimatedUnit,
        notes: input.notes,
      },
      include: COLLECTION_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'COLLECTION_UPDATED',
      entity: 'CollectionRequest',
      entityId: id,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async approveCollection(id: string, input: ApproveCollectionInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedRequest(id, caller);
    if (existing.status !== 'PENDING') {
      throw AppError.conflict(`Only PENDING requests can be approved (current status: ${existing.status})`);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.collectionRequest.update({
        where: { id },
        data: {
          status: 'APPROVED',
          approvedById: caller.id,
          approvedAt: new Date(),
        },
        include: COLLECTION_INCLUDE,
      });

      await tx.collectionStatusHistory.create({
        data: {
          collectionRequestId: id,
          fromStatus: existing.status,
          toStatus: 'APPROVED',
          changedById: caller.id,
          reason: input.notes || 'Collection request approved',
        },
      });

      return rec;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'COLLECTION_APPROVED',
      entity: 'CollectionRequest',
      entityId: id,
      details: { requestNumber: existing.requestNumber, notes: input.notes },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async scheduleCollection(id: string, input: ScheduleCollectionInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedRequest(id, caller);
    if (existing.status !== 'APPROVED' && existing.status !== 'SCHEDULED') {
      throw AppError.conflict(
        `Request must be APPROVED or SCHEDULED to set a schedule (current status: ${existing.status})`
      );
    }

    const scheduledDate = parseDate(input.scheduledDate);

    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.collectionRequest.update({
        where: { id },
        data: {
          status: 'SCHEDULED',
          scheduledDate,
          scheduledTimeSlot: input.scheduledTimeSlot ?? existing.scheduledTimeSlot,
        },
        include: COLLECTION_INCLUDE,
      });

      await tx.collectionStatusHistory.create({
        data: {
          collectionRequestId: id,
          fromStatus: existing.status,
          toStatus: 'SCHEDULED',
          changedById: caller.id,
          reason:
            input.notes ||
            `Scheduled for ${scheduledDate.toISOString().slice(0, 10)}${
              input.scheduledTimeSlot ? ` (${input.scheduledTimeSlot})` : ''
            }`,
        },
      });

      return rec;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'COLLECTION_SCHEDULED',
      entity: 'CollectionRequest',
      entityId: id,
      details: { scheduledDate: input.scheduledDate, scheduledTimeSlot: input.scheduledTimeSlot },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async assignCollection(id: string, input: AssignCollectionInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedRequest(id, caller);
    if (existing.status !== 'SCHEDULED' && existing.status !== 'ASSIGNED') {
      throw AppError.conflict(
        `Request must be SCHEDULED or ASSIGNED to assign a team/vehicle (current status: ${existing.status})`
      );
    }

    if (input.assignedVehiclePlate) {
      const fleetVehicle = await prisma.vehicle.findUnique({
        where: {
          organizationId_registrationNumber: {
            organizationId: existing.organizationId,
            registrationNumber: input.assignedVehiclePlate.toUpperCase(),
          },
        },
      });
      if (fleetVehicle && (fleetVehicle.status === 'UNDER_MAINTENANCE' || fleetVehicle.status === 'OUT_OF_SERVICE')) {
        throw AppError.conflict(
          `Vehicle ${fleetVehicle.registrationNumber} is currently ${fleetVehicle.status} and cannot be assigned`
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.collectionRequest.update({
        where: { id },
        data: {
          status: 'ASSIGNED',
          assignedTeamName: input.assignedTeamName,
          assignedDriverName: input.assignedDriverName ?? null,
          assignedVehiclePlate: input.assignedVehiclePlate ?? null,
        },
        include: COLLECTION_INCLUDE,
      });

      await tx.collectionStatusHistory.create({
        data: {
          collectionRequestId: id,
          fromStatus: existing.status,
          toStatus: 'ASSIGNED',
          changedById: caller.id,
          reason:
            input.notes ||
            `Assigned to ${input.assignedTeamName}${
              input.assignedVehiclePlate ? ` (Vehicle ${input.assignedVehiclePlate})` : ''
            }`,
        },
      });

      return rec;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'COLLECTION_ASSIGNED',
      entity: 'CollectionRequest',
      entityId: id,
      details: {
        assignedTeamName: input.assignedTeamName,
        assignedDriverName: input.assignedDriverName,
        assignedVehiclePlate: input.assignedVehiclePlate,
      },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async startCollection(id: string, input: StartCollectionInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedRequest(id, caller);
    if (existing.status !== 'ASSIGNED') {
      throw AppError.conflict(`Only ASSIGNED collections can be started (current status: ${existing.status})`);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.collectionRequest.update({
        where: { id },
        data: {
          status: 'IN_PROGRESS',
          startedAt: new Date(),
        },
        include: COLLECTION_INCLUDE,
      });

      await tx.collectionStatusHistory.create({
        data: {
          collectionRequestId: id,
          fromStatus: existing.status,
          toStatus: 'IN_PROGRESS',
          changedById: caller.id,
          reason: input.notes || 'Collection crew dispatched and on-site',
        },
      });

      return rec;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'COLLECTION_STARTED',
      entity: 'CollectionRequest',
      entityId: id,
      details: { requestNumber: existing.requestNumber },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async completeCollection(id: string, input: CompleteCollectionInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedRequest(id, caller);
    if (existing.status !== 'IN_PROGRESS' && existing.status !== 'ASSIGNED') {
      throw AppError.conflict(
        `Only IN_PROGRESS or ASSIGNED collections can be completed (current status: ${existing.status})`
      );
    }

    const actualQuantityKg = normalizeToKg(input.actualQuantity, input.actualUnit);
    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      let createdWasteRecordId: string | null = existing.wasteRecordId;

      if (input.recordWaste && !createdWasteRecordId) {
        const wasteRecordNumber = `WR-${existing.requestNumber}`;
        const wasteRec = await tx.wasteRecord.create({
          data: {
            organizationId: existing.organizationId,
            wasteCategoryId: existing.wasteCategoryId,
            wasteTypeId: existing.wasteTypeId,
            collectionLocationId: existing.collectionLocationId,
            serviceAreaId: existing.serviceAreaId,
            recordedById: caller.id,
            recordNumber: wasteRecordNumber,
            quantity: input.actualQuantity,
            unit: input.actualUnit,
            quantityKg: actualQuantityKg,
            collectionDate: now,
            locationName: existing.locationSummary,
            disposalMethod: input.disposalMethod,
            disposalFacility: input.disposalFacility,
            disposedAt: input.disposalMethod !== 'PENDING' ? now : null,
            notes: input.completionNotes ?? `Auto-recorded from collection ${existing.requestNumber}`,
          },
        });
        createdWasteRecordId = wasteRec.id;
      }

      const rec = await tx.collectionRequest.update({
        where: { id },
        data: {
          status: 'COMPLETED',
          actualQuantity: input.actualQuantity,
          actualUnit: input.actualUnit,
          actualQuantityKg,
          completedAt: now,
          startedAt: existing.startedAt ?? now,
          completionNotes: input.completionNotes,
          wasteRecordId: createdWasteRecordId,
        },
        include: COLLECTION_INCLUDE,
      });

      await tx.collectionStatusHistory.create({
        data: {
          collectionRequestId: id,
          fromStatus: existing.status,
          toStatus: 'COMPLETED',
          changedById: caller.id,
          reason:
            input.completionNotes ||
            `Completed collection: ${input.actualQuantity} ${input.actualUnit} (${actualQuantityKg} kg)`,
        },
      });

      return rec;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'COLLECTION_COMPLETED',
      entity: 'CollectionRequest',
      entityId: id,
      details: {
        requestNumber: existing.requestNumber,
        actualQuantity: input.actualQuantity,
        actualUnit: input.actualUnit,
        actualQuantityKg,
        wasteRecordId: updated.wasteRecordId,
      },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async cancelCollection(id: string, input: CancelCollectionInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedRequest(id, caller);
    const cancellable = ['PENDING', 'APPROVED', 'SCHEDULED', 'ASSIGNED'];
    if (!cancellable.includes(existing.status)) {
      throw AppError.conflict(`Cannot cancel a collection with status ${existing.status}`);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.collectionRequest.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          cancellationReason: input.reason,
        },
        include: COLLECTION_INCLUDE,
      });

      await tx.collectionStatusHistory.create({
        data: {
          collectionRequestId: id,
          fromStatus: existing.status,
          toStatus: 'CANCELLED',
          changedById: caller.id,
          reason: input.reason,
        },
      });

      return rec;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'COLLECTION_CANCELLED',
      entity: 'CollectionRequest',
      entityId: id,
      details: { requestNumber: existing.requestNumber, reason: input.reason },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async failCollection(id: string, input: FailCollectionInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedRequest(id, caller);
    if (existing.status !== 'ASSIGNED' && existing.status !== 'IN_PROGRESS') {
      throw AppError.conflict(
        `Only ASSIGNED or IN_PROGRESS collections can be marked as FAILED (current status: ${existing.status})`
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.collectionRequest.update({
        where: { id },
        data: {
          status: 'FAILED',
          failedAt: new Date(),
          failureReason: input.reason,
        },
        include: COLLECTION_INCLUDE,
      });

      await tx.collectionStatusHistory.create({
        data: {
          collectionRequestId: id,
          fromStatus: existing.status,
          toStatus: 'FAILED',
          changedById: caller.id,
          reason: input.reason,
        },
      });

      return rec;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'COLLECTION_FAILED',
      entity: 'CollectionRequest',
      entityId: id,
      details: { requestNumber: existing.requestNumber, reason: input.reason },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async deleteCollection(id: string, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedRequest(id, caller);
    await prisma.collectionRequest.delete({ where: { id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'COLLECTION_DELETED',
      entity: 'CollectionRequest',
      entityId: id,
      details: { requestNumber: existing.requestNumber },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },
};
