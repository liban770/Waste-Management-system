import { prisma } from '../../config/database.js';
import { AppError } from '../../common/errors/AppError.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuthenticatedUser } from '../../common/middleware/authenticate.js';
import type {
  CreateComplaintInput,
  UpdateComplaintInput,
  AssignComplaintInput,
  TransitionComplaintStatusInput,
  AddComplaintCommentInput,
  ComplaintQuery,
} from './complaints.schemas.js';

export interface ClientContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

const COMPLAINT_INCLUDE = {
  customer: { select: { id: true, customerNumber: true, name: true, phone: true } },
  serviceArea: { select: { id: true, name: true, code: true } },
  assignedEmployee: {
    select: { id: true, employeeNumber: true, firstName: true, lastName: true, position: true },
  },
  assignedTeam: { select: { id: true, teamCode: true, name: true } },
  organization: { select: { id: true, name: true, type: true } },
  _count: { select: { comments: true } },
};

async function findScopedComplaint(id: string, caller: AuthenticatedUser) {
  const existing = await prisma.complaint.findUnique({ where: { id } });
  if (!existing) throw AppError.notFound('Complaint ticket not found');
  if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
    throw AppError.notFound('Complaint ticket not found');
  }
  return existing;
}

export const complaintsService = {
  async listComplaints(query: ComplaintQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    if (query.status) where.status = query.status;
    if (query.category) where.category = query.category;
    if (query.severity) where.severity = query.severity;
    if (query.isIllegalDumping !== undefined) where.isIllegalDumping = query.isIllegalDumping;

    if (query.search) {
      where.OR = [
        { ticketNumber: { contains: query.search, mode: 'insensitive' } },
        { title: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
        { locationAddress: { contains: query.search, mode: 'insensitive' } },
        { reporterName: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    return prisma.complaint.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      include: COMPLAINT_INCLUDE,
    });
  },

  async getSummary(caller: AuthenticatedUser, organizationId?: string) {
    const where: Record<string, unknown> = {};
    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (organizationId) {
      where.organizationId = organizationId;
    }

    const items = await prisma.complaint.findMany({
      where,
      select: { status: true, severity: true, isIllegalDumping: true },
    });

    let openCount = 0;
    let inProgressCount = 0;
    let resolvedCount = 0;
    let illegalDumpingCount = 0;
    let criticalOpenCount = 0;

    for (const c of items) {
      const isResolved = c.status === 'RESOLVED' || c.status === 'CLOSED';
      if (c.status === 'OPEN') openCount += 1;
      if (c.status === 'UNDER_INVESTIGATION' || c.status === 'ASSIGNED' || c.status === 'IN_PROGRESS') {
        inProgressCount += 1;
      }
      if (isResolved) resolvedCount += 1;
      if (c.isIllegalDumping) illegalDumpingCount += 1;
      if (!isResolved && c.status !== 'REJECTED' && (c.severity === 'CRITICAL' || c.severity === 'HIGH')) {
        criticalOpenCount += 1;
      }
    }

    const total = items.length;
    const resolutionRatePercent = total > 0 ? Number(((resolvedCount / total) * 100).toFixed(1)) : 100;

    return {
      total,
      openCount,
      inProgressCount,
      resolvedCount,
      illegalDumpingCount,
      criticalOpenCount,
      resolutionRatePercent,
    };
  },

  async getComplaintById(id: string, caller: AuthenticatedUser) {
    const item = await prisma.complaint.findUnique({
      where: { id },
      include: {
        ...COMPLAINT_INCLUDE,
        comments: {
          orderBy: { createdAt: 'asc' },
          include: {
            author: { select: { id: true, firstName: true, lastName: true, email: true } },
          },
        },
      },
    });

    if (!item) throw AppError.notFound('Complaint ticket not found');
    if (!caller.isSuperAdmin && item.organizationId !== caller.organizationId) {
      throw AppError.notFound('Complaint ticket not found');
    }

    return item;
  },

  async createComplaint(input: CreateComplaintInput, caller: AuthenticatedUser, context?: ClientContext) {
    const targetOrgId = caller.isSuperAdmin
      ? input.organizationId ?? caller.organizationId
      : caller.organizationId;

    if (!targetOrgId) {
      throw AppError.badRequest('An organizationId is required to log a complaint');
    }

    const isIllegalDumping = input.isIllegalDumping ?? input.category === 'ILLEGAL_DUMPING';
    const prefix = isIllegalDumping ? 'DMP' : 'CMP';
    const ticketNumber =
      input.ticketNumber ?? `${prefix}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const duplicate = await prisma.complaint.findUnique({
      where: { organizationId_ticketNumber: { organizationId: targetOrgId, ticketNumber } },
    });
    if (duplicate) {
      throw AppError.conflict(`Ticket number ${ticketNumber} already exists`);
    }

    const created = await prisma.complaint.create({
      data: {
        organizationId: targetOrgId,
        ticketNumber,
        category: input.category,
        severity: input.severity,
        status: 'OPEN',
        isIllegalDumping,
        title: input.title,
        description: input.description,
        reporterName: input.reporterName,
        reporterPhone: input.reporterPhone,
        reporterEmail: input.reporterEmail ? input.reporterEmail.toLowerCase() : null,
        locationAddress: input.locationAddress,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        evidencePhotoUrl: input.evidencePhotoUrl || null,
        customerId: input.customerId ?? null,
        serviceAreaId: input.serviceAreaId ?? null,
      },
      include: COMPLAINT_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: isIllegalDumping ? 'ILLEGAL_DUMPING_REPORTED' : 'COMPLAINT_CREATED',
      entity: 'Complaint',
      entityId: created.id,
      details: { ticketNumber: created.ticketNumber, category: created.category, severity: created.severity },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return created;
  },

  async updateComplaint(id: string, input: UpdateComplaintInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedComplaint(id, caller);

    const updated = await prisma.complaint.update({
      where: { id },
      data: {
        category: input.category,
        severity: input.severity,
        title: input.title,
        description: input.description,
        locationAddress: input.locationAddress,
        latitude: input.latitude,
        longitude: input.longitude,
      },
      include: COMPLAINT_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'COMPLAINT_UPDATED',
      entity: 'Complaint',
      entityId: id,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async assignComplaint(id: string, input: AssignComplaintInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedComplaint(id, caller);

    if (input.assignedEmployeeId) {
      const emp = await prisma.employee.findUnique({ where: { id: input.assignedEmployeeId } });
      if (!emp || emp.organizationId !== existing.organizationId) {
        throw AppError.notFound('Assigned employee not found');
      }
    }

    if (input.assignedTeamId) {
      const team = await prisma.collectionTeam.findUnique({ where: { id: input.assignedTeamId } });
      if (!team || team.organizationId !== existing.organizationId) {
        throw AppError.notFound('Assigned collection team not found');
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.complaint.update({
        where: { id },
        data: {
          assignedEmployeeId: input.assignedEmployeeId ?? existing.assignedEmployeeId,
          assignedTeamId: input.assignedTeamId ?? existing.assignedTeamId,
          status:
            existing.status === 'OPEN' || existing.status === 'UNDER_INVESTIGATION'
              ? 'ASSIGNED'
              : existing.status,
        },
        include: COMPLAINT_INCLUDE,
      });

      await tx.complaintComment.create({
        data: {
          complaintId: id,
          authorId: caller.id,
          comment: input.notes || 'Assigned to field inspector / cleanup crew.',
          isInternal: true,
        },
      });

      return rec;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'COMPLAINT_ASSIGNED',
      entity: 'Complaint',
      entityId: id,
      details: {
        assignedEmployeeId: input.assignedEmployeeId,
        assignedTeamId: input.assignedTeamId,
      },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async transitionStatus(
    id: string,
    input: TransitionComplaintStatusInput,
    caller: AuthenticatedUser,
    context?: ClientContext
  ) {
    const existing = await findScopedComplaint(id, caller);
    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.complaint.update({
        where: { id },
        data: {
          status: input.status,
          resolutionNotes: input.resolutionNotes ?? existing.resolutionNotes,
          resolvedAt: input.status === 'RESOLVED' ? now : existing.resolvedAt,
          closedAt: input.status === 'CLOSED' ? now : existing.closedAt,
        },
        include: COMPLAINT_INCLUDE,
      });

      await tx.complaintComment.create({
        data: {
          complaintId: id,
          authorId: caller.id,
          comment: `Status updated from ${existing.status} to ${input.status}${
            input.resolutionNotes ? `: ${input.resolutionNotes}` : ''
          }`,
          isInternal: false,
        },
      });

      return rec;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'COMPLAINT_STATUS_CHANGED',
      entity: 'Complaint',
      entityId: id,
      details: { fromStatus: existing.status, toStatus: input.status, resolutionNotes: input.resolutionNotes },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async addComment(id: string, input: AddComplaintCommentInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedComplaint(id, caller);

    const comment = await prisma.complaintComment.create({
      data: {
        complaintId: id,
        authorId: caller.id,
        comment: input.comment,
        isInternal: input.isInternal,
      },
      include: {
        author: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'COMPLAINT_COMMENT_ADDED',
      entity: 'ComplaintComment',
      entityId: comment.id,
      details: { complaintId: id, isInternal: input.isInternal },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return comment;
  },

  async deleteComplaint(id: string, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedComplaint(id, caller);
    await prisma.complaint.delete({ where: { id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'COMPLAINT_DELETED',
      entity: 'Complaint',
      entityId: id,
      details: { ticketNumber: existing.ticketNumber },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },
};
