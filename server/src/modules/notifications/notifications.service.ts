import { prisma } from '../../config/database.js';
import { AppError } from '../../common/errors/AppError.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuthenticatedUser } from '../../common/middleware/authenticate.js';
import type {
  NotificationQuery,
  CreateAnnouncementInput,
  UpdatePreferencesInput,
} from './notifications.schemas.js';

export interface ClientContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

const NOTIFICATION_INCLUDE = {
  sender: { select: { id: true, firstName: true, lastName: true, email: true } },
  organization: { select: { id: true, name: true, type: true } },
};

const ANNOUNCEMENT_INCLUDE = {
  author: { select: { id: true, firstName: true, lastName: true, email: true } },
  organization: { select: { id: true, name: true, type: true } },
};

function parseDateValue(input: string): Date {
  return input.length === 10 ? new Date(`${input}T23:59:59.000Z`) : new Date(input);
}

export const notificationsService = {
  // ---------------------------------------------------------------
  // Personal Notification Inbox
  // ---------------------------------------------------------------

  async listNotifications(query: NotificationQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {
      recipientId: caller.id,
    };

    if (query.isRead !== undefined) where.isRead = query.isRead;
    if (query.type) where.type = query.type;
    if (query.priority) where.priority = query.priority;
    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { message: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    return prisma.notification.findMany({
      where,
      orderBy: [{ isRead: 'asc' }, { createdAt: 'desc' }],
      take: query.limit ?? 100,
      include: NOTIFICATION_INCLUDE,
    });
  },

  async getSummary(caller: AuthenticatedUser) {
    const [notifications, announcementCount] = await Promise.all([
      prisma.notification.findMany({
        where: { recipientId: caller.id },
        select: { isRead: true, priority: true, type: true },
      }),
      prisma.announcement.count({
        where: caller.isSuperAdmin
          ? {}
          : {
              OR: [{ organizationId: caller.organizationId }, { organizationId: null }],
            },
      }),
    ]);

    let unreadCount = 0;
    let urgentUnreadCount = 0;
    const byType: Record<string, number> = {};

    for (const n of notifications) {
      if (!n.isRead) {
        unreadCount += 1;
        if (n.priority === 'URGENT' || n.priority === 'HIGH') {
          urgentUnreadCount += 1;
        }
      }
      byType[n.type] = (byType[n.type] ?? 0) + 1;
    }

    return {
      total: notifications.length,
      unreadCount,
      urgentUnreadCount,
      announcementCount,
      byType,
    };
  },

  async markAsRead(id: string, caller: AuthenticatedUser) {
    const existing = await prisma.notification.findUnique({ where: { id } });
    if (!existing || existing.recipientId !== caller.id) {
      throw AppError.notFound('Notification not found');
    }

    if (existing.isRead) return existing;

    return prisma.notification.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
      include: NOTIFICATION_INCLUDE,
    });
  },

  async markAllAsRead(caller: AuthenticatedUser) {
    const result = await prisma.notification.updateMany({
      where: { recipientId: caller.id, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });

    return { updatedCount: result.count };
  },

  async deleteNotification(id: string, caller: AuthenticatedUser) {
    const existing = await prisma.notification.findUnique({ where: { id } });
    if (!existing || existing.recipientId !== caller.id) {
      throw AppError.notFound('Notification not found');
    }

    await prisma.notification.delete({ where: { id } });
  },

  // ---------------------------------------------------------------
  // Notification Preferences
  // ---------------------------------------------------------------

  async getPreferences(caller: AuthenticatedUser) {
    return prisma.notificationPreference.upsert({
      where: { userId: caller.id },
      update: {},
      create: {
        userId: caller.id,
        inAppEnabled: true,
        emailEnabled: true,
        smsEnabled: false,
        billingAlerts: true,
        collectionAlerts: true,
        complaintAlerts: true,
        contractAlerts: true,
        fleetAlerts: true,
        announcementsEnabled: true,
      },
    });
  },

  async updatePreferences(
    input: UpdatePreferencesInput,
    caller: AuthenticatedUser,
    context?: ClientContext
  ) {
    const updated = await prisma.notificationPreference.upsert({
      where: { userId: caller.id },
      update: input,
      create: {
        userId: caller.id,
        ...input,
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: caller.organizationId,
      action: 'NOTIFICATION_PREFERENCES_UPDATED',
      entity: 'NotificationPreference',
      entityId: updated.id,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  // ---------------------------------------------------------------
  // Announcements & Broadcasts
  // ---------------------------------------------------------------

  async listAnnouncements(caller: AuthenticatedUser) {
    const where = caller.isSuperAdmin
      ? {}
      : {
          OR: [{ organizationId: caller.organizationId }, { organizationId: null }],
        };

    return prisma.announcement.findMany({
      where,
      orderBy: [{ publishedAt: 'desc' }],
      take: 50,
      include: ANNOUNCEMENT_INCLUDE,
    });
  },

  async createAnnouncement(
    input: CreateAnnouncementInput,
    caller: AuthenticatedUser,
    context?: ClientContext
  ) {
    const isPlatformWide = caller.isSuperAdmin && input.platformWide;
    const targetOrgId = isPlatformWide
      ? null
      : caller.isSuperAdmin
        ? input.organizationId ?? caller.organizationId
        : caller.organizationId;

    if (!isPlatformWide && !targetOrgId) {
      throw AppError.badRequest('An organizationId is required for organization announcements');
    }

    // Resolve recipient user IDs
    let recipientIds: string[] = [];
    if (isPlatformWide) {
      const users = await prisma.user.findMany({
        where: { status: 'ACTIVE' },
        select: { id: true, notificationPreference: { select: { announcementsEnabled: true } } },
      });
      recipientIds = users
        .filter((u) => u.notificationPreference?.announcementsEnabled !== false)
        .map((u) => u.id);
    } else {
      const memberships = await prisma.organizationMembership.findMany({
        where: {
          organizationId: targetOrgId!,
          status: 'ACTIVE',
          ...(input.targetRoleCode
            ? {
                membershipRoles: {
                  some: { role: { code: input.targetRoleCode } },
                },
              }
            : {}),
        },
        select: {
          userId: true,
          user: {
            select: {
              status: true,
              notificationPreference: { select: { announcementsEnabled: true } },
            },
          },
        },
      });

      const idSet = new Set<string>();
      for (const m of memberships) {
        if (m.user.status === 'ACTIVE' && m.user.notificationPreference?.announcementsEnabled !== false) {
          idSet.add(m.userId);
        }
      }
      recipientIds = Array.from(idSet);
    }

    const announcement = await prisma.$transaction(async (tx) => {
      const created = await tx.announcement.create({
        data: {
          organizationId: targetOrgId,
          authorId: caller.id,
          title: input.title,
          body: input.body,
          priority: input.priority,
          targetRoleCode: input.targetRoleCode ?? null,
          recipientCount: recipientIds.length,
          expiresAt: input.expiresAt ? parseDateValue(input.expiresAt) : null,
        },
        include: ANNOUNCEMENT_INCLUDE,
      });

      if (recipientIds.length > 0) {
        await tx.notification.createMany({
          data: recipientIds.map((recipientId) => ({
            organizationId: targetOrgId,
            recipientId,
            senderId: caller.id,
            type: 'ANNOUNCEMENT',
            priority: input.priority,
            channel: 'IN_APP',
            title: input.title,
            message: input.body,
            entityType: 'Announcement',
            entityId: created.id,
            actionUrl: '/notifications',
            isRead: false,
          })),
        });
      }

      return created;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: 'ANNOUNCEMENT_BROADCASTED',
      entity: 'Announcement',
      entityId: announcement.id,
      details: {
        title: announcement.title,
        priority: announcement.priority,
        recipientCount: announcement.recipientCount,
        targetRoleCode: announcement.targetRoleCode,
      },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return announcement;
  },

  async deleteAnnouncement(id: string, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await prisma.announcement.findUnique({ where: { id } });
    if (!existing) throw AppError.notFound('Announcement not found');
    if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
      throw AppError.notFound('Announcement not found');
    }

    await prisma.announcement.delete({ where: { id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'ANNOUNCEMENT_DELETED',
      entity: 'Announcement',
      entityId: id,
      details: { title: existing.title },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },

  // ---------------------------------------------------------------
  // Operational Alert Sweep Engine (Cross-Module Automated Alerts)
  // ---------------------------------------------------------------

  async dispatchOperationalAlerts(caller: AuthenticatedUser, context?: ClientContext) {
    const orgId = caller.organizationId;
    const now = new Date();
    const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const in60Days = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);

    const orgScope = caller.isSuperAdmin && !orgId ? {} : { organizationId: orgId! };

    const [overdueInvoices, expiringContracts, criticalDumping, expiringLicenses, existingUnread] =
      await Promise.all([
        prisma.invoice.findMany({
          where: {
            ...orgScope,
            balanceDueUsd: { gt: 0 },
            status: { in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] },
            dueDate: { lt: now },
          },
          select: { id: true, organizationId: true, invoiceNumber: true, balanceDueUsd: true },
        }),
        prisma.customerContract.findMany({
          where: {
            ...orgScope,
            status: 'ACTIVE',
            endDate: { gte: now, lte: in30Days },
          },
          select: { id: true, organizationId: true, contractNumber: true, title: true, endDate: true },
        }),
        prisma.complaint.findMany({
          where: {
            ...orgScope,
            isIllegalDumping: true,
            severity: { in: ['HIGH', 'CRITICAL'] },
            status: { in: ['OPEN', 'UNDER_INVESTIGATION', 'ASSIGNED', 'IN_PROGRESS'] },
          },
          select: { id: true, organizationId: true, ticketNumber: true, title: true, severity: true },
        }),
        prisma.employee.findMany({
          where: {
            ...orgScope,
            employmentStatus: 'ACTIVE',
            licenseExpiry: { gte: now, lte: in60Days },
          },
          select: {
            id: true,
            organizationId: true,
            employeeNumber: true,
            firstName: true,
            lastName: true,
            licenseExpiry: true,
          },
        }),
        prisma.notification.findMany({
          where: { recipientId: caller.id, isRead: false },
          select: { entityType: true, entityId: true },
        }),
      ]);

    const existingKeys = new Set(existingUnread.map((n) => `${n.entityType ?? ''}:${n.entityId ?? ''}`));

    const toCreate: Array<{
      organizationId: string | null;
      recipientId: string;
      type: 'INVOICE_ISSUED' | 'CONTRACT_RENEWAL' | 'COMPLAINT_ALERT' | 'LICENSE_EXPIRY';
      priority: 'HIGH' | 'URGENT';
      channel: 'IN_APP';
      title: string;
      message: string;
      entityType: string;
      entityId: string;
      actionUrl: string;
    }> = [];

    for (const inv of overdueInvoices) {
      const key = `Invoice:${inv.id}`;
      if (!existingKeys.has(key)) {
        toCreate.push({
          organizationId: inv.organizationId,
          recipientId: caller.id,
          type: 'INVOICE_ISSUED',
          priority: 'HIGH',
          channel: 'IN_APP',
          title: `Overdue Invoice Alert: ${inv.invoiceNumber}`,
          message: `Invoice ${inv.invoiceNumber} has an overdue balance of $${inv.balanceDueUsd.toFixed(2)}.`,
          entityType: 'Invoice',
          entityId: inv.id,
          actionUrl: '/billing',
        });
      }
    }

    for (const ctr of expiringContracts) {
      const key = `CustomerContract:${ctr.id}`;
      if (!existingKeys.has(key)) {
        toCreate.push({
          organizationId: ctr.organizationId,
          recipientId: caller.id,
          type: 'CONTRACT_RENEWAL',
          priority: 'HIGH',
          channel: 'IN_APP',
          title: `Contract Expiring Soon: ${ctr.contractNumber}`,
          message: `${ctr.title} expires on ${ctr.endDate?.toISOString().slice(0, 10)}. Initiate renewal.`,
          entityType: 'CustomerContract',
          entityId: ctr.id,
          actionUrl: '/contracts',
        });
      }
    }

    for (const cmp of criticalDumping) {
      const key = `Complaint:${cmp.id}`;
      if (!existingKeys.has(key)) {
        toCreate.push({
          organizationId: cmp.organizationId,
          recipientId: caller.id,
          type: 'COMPLAINT_ALERT',
          priority: cmp.severity === 'CRITICAL' ? 'URGENT' : 'HIGH',
          channel: 'IN_APP',
          title: `Illegal Dumping Alert: ${cmp.ticketNumber}`,
          message: `${cmp.title} (${cmp.severity}) requires cleanup crew follow-up.`,
          entityType: 'Complaint',
          entityId: cmp.id,
          actionUrl: '/complaints',
        });
      }
    }

    for (const emp of expiringLicenses) {
      const key = `Employee:${emp.id}`;
      if (!existingKeys.has(key)) {
        toCreate.push({
          organizationId: emp.organizationId,
          recipientId: caller.id,
          type: 'LICENSE_EXPIRY',
          priority: 'HIGH',
          channel: 'IN_APP',
          title: `Driver License Expiring: ${emp.firstName} ${emp.lastName}`,
          message: `Commercial license for ${emp.employeeNumber} expires on ${emp.licenseExpiry?.toISOString().slice(0, 10)}.`,
          entityType: 'Employee',
          entityId: emp.id,
          actionUrl: '/employees',
        });
      }
    }

    if (toCreate.length > 0) {
      await prisma.notification.createMany({ data: toCreate });
    }

    await auditLogService.record({
      userId: caller.id,
      organizationId: orgId,
      action: 'OPERATIONAL_ALERTS_DISPATCHED',
      entity: 'Notification',
      details: {
        generatedCount: toCreate.length,
        scannedOverdueInvoices: overdueInvoices.length,
        scannedExpiringContracts: expiringContracts.length,
        scannedDumpingHotspots: criticalDumping.length,
        scannedExpiringLicenses: expiringLicenses.length,
      },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return {
      generatedCount: toCreate.length,
      scanned: {
        overdueInvoices: overdueInvoices.length,
        expiringContracts: expiringContracts.length,
        criticalDumping: criticalDumping.length,
        expiringLicenses: expiringLicenses.length,
      },
    };
  },
};
