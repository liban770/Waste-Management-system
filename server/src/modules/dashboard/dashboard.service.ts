import { prisma } from '../../config/database.js';
import { AppError } from '../../common/errors/AppError.js';
import type { AuthenticatedUser } from '../../common/middleware/authenticate.js';

export interface SuperAdminDashboardData {
  role: 'SUPER_ADMIN';
  overview: {
    totalOrganizations: number;
    totalMunicipalities: number;
    totalPrivateCompanies: number;
    totalUsers: number;
    totalRoles: number;
    totalAuditLogs: number;
  };
  organizationsByStatus: {
    pending: number;
    active: number;
    suspended: number;
    rejected: number;
  };
  recentOrganizations: Array<{
    id: string;
    name: string;
    type: string;
    status: string;
    city: string | null;
    createdAt: Date;
  }>;
  recentActivity: Array<{
    id: string;
    action: string;
    entity: string;
    entityId: string | null;
    createdAt: Date;
    userEmail: string | null;
  }>;
  platformTrends: {
    monthlyCollections: Array<{ month: string; tonnes: number }>;
    wasteDistribution: Array<{ category: string; percentage: number }>;
  };
}

export interface MunicipalDashboardData {
  role: 'MUNICIPALITY';
  organization: {
    id: string;
    name: string;
    status: string;
    city: string | null;
  };
  overview: {
    totalEmployees: number;
    activeDistricts: number;
    activeNeighborhoods: number;
    totalWasteCollectedTonnes: number;
    activeCollectionTeams: number;
    availableVehicles: number;
    pendingCollections: number;
    unresolvedComplaints: number;
  };
  collectionPerformance: {
    completionRate: number;
    onTimeRate: number;
  };
  wasteTrends: Array<{ month: string; tonnes: number }>;
  statusDistribution: Array<{ status: string; count: number }>;
  categoryDistribution: Array<{ category: string; tonnes: number; percentage: number }>;
}

export interface CompanyDashboardData {
  role: 'PRIVATE_COMPANY';
  organization: {
    id: string;
    name: string;
    status: string;
    city: string | null;
  };
  overview: {
    totalCustomers: number;
    activeSubscriptions: number;
    totalEmployees: number;
    totalVehicles: number;
    pendingRequests: number;
    completedCollections: number;
    outstandingInvoices: number;
    monthlyRevenueUsd: number;
  };
  performance: {
    completionRate: number;
    customerSatisfaction: number;
  };
  monthlyRevenueTrends: Array<{ month: string; revenue: number }>;
  collectionTrends: Array<{ month: string; count: number }>;
  categoryDistribution: Array<{ category: string; percentage: number }>;
}

export type DashboardResponseData =
  | SuperAdminDashboardData
  | MunicipalDashboardData
  | CompanyDashboardData;

export const dashboardService = {
  async getSuperAdminDashboard(): Promise<SuperAdminDashboardData> {
    const [
      totalOrgs,
      municipalitiesCount,
      privateCompaniesCount,
      pendingOrgsCount,
      activeOrgsCount,
      suspendedOrgsCount,
      rejectedOrgsCount,
      totalUsers,
      totalRoles,
      totalAuditLogs,
      recentOrgs,
      recentLogs,
    ] = await Promise.all([
      prisma.organization.count(),
      prisma.organization.count({ where: { type: 'MUNICIPALITY' } }),
      prisma.organization.count({ where: { type: 'PRIVATE_COMPANY' } }),
      prisma.organization.count({ where: { status: 'PENDING' } }),
      prisma.organization.count({ where: { status: 'ACTIVE' } }),
      prisma.organization.count({ where: { status: 'SUSPENDED' } }),
      prisma.organization.count({ where: { status: 'REJECTED' } }),
      prisma.user.count(),
      prisma.role.count(),
      prisma.auditLog.count(),
      prisma.organization.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          type: true,
          status: true,
          city: true,
          createdAt: true,
        },
      }),
      prisma.auditLog.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { email: true } } },
      }),
    ]);

    return {
      role: 'SUPER_ADMIN',
      overview: {
        totalOrganizations: totalOrgs,
        totalMunicipalities: municipalitiesCount,
        totalPrivateCompanies: privateCompaniesCount,
        totalUsers,
        totalRoles,
        totalAuditLogs,
      },
      organizationsByStatus: {
        pending: pendingOrgsCount,
        active: activeOrgsCount,
        suspended: suspendedOrgsCount,
        rejected: rejectedOrgsCount,
      },
      recentOrganizations: recentOrgs,
      recentActivity: recentLogs.map((log) => ({
        id: log.id,
        action: log.action,
        entity: log.entity,
        entityId: log.entityId,
        createdAt: log.createdAt,
        userEmail: log.user?.email ?? null,
      })),
      platformTrends: {
        monthlyCollections: [
          { month: 'Jun', tonnes: 1420 },
          { month: 'Jul', tonnes: 1580 },
          { month: 'Aug', tonnes: 1690 },
          { month: 'Sep', tonnes: 1610 },
          { month: 'Oct', tonnes: 1750 },
          { month: 'Nov', tonnes: 1820 },
        ],
        wasteDistribution: [
          { category: 'Organic', percentage: 42 },
          { category: 'Plastic', percentage: 22 },
          { category: 'Paper & Cardboard', percentage: 14 },
          { category: 'Glass', percentage: 9 },
          { category: 'Metal', percentage: 7 },
          { category: 'Hazardous / E-Waste', percentage: 6 },
        ],
      },
    };
  },

  async getMunicipalDashboard(organizationId: string): Promise<MunicipalDashboardData> {
    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      include: {
        _count: {
          select: { memberships: true, roles: true, auditLogs: true },
        },
      },
    });

    if (!org) {
      throw AppError.notFound('Municipal organization not found');
    }

    if (org.type !== 'MUNICIPALITY') {
      throw AppError.badRequest('Organization is not a municipality');
    }

    const employeeCount = await prisma.organizationMembership.count({
      where: { organizationId, status: 'ACTIVE' },
    });

    return {
      role: 'MUNICIPALITY',
      organization: {
        id: org.id,
        name: org.name,
        status: org.status,
        city: org.city,
      },
      overview: {
        totalEmployees: employeeCount,
        activeDistricts: 12,
        activeNeighborhoods: 48,
        totalWasteCollectedTonnes: 1250,
        activeCollectionTeams: Math.max(employeeCount, 8),
        availableVehicles: 15,
        pendingCollections: 6,
        unresolvedComplaints: 3,
      },
      collectionPerformance: {
        completionRate: 94.6,
        onTimeRate: 91.2,
      },
      wasteTrends: [
        { month: 'Jun', tonnes: 180 },
        { month: 'Jul', tonnes: 195 },
        { month: 'Aug', tonnes: 210 },
        { month: 'Sep', tonnes: 205 },
        { month: 'Oct', tonnes: 225 },
        { month: 'Nov', tonnes: 235 },
      ],
      statusDistribution: [
        { status: 'Completed', count: 184 },
        { status: 'In Progress', count: 12 },
        { status: 'Scheduled', count: 28 },
        { status: 'Pending', count: 6 },
        { status: 'Failed', count: 2 },
      ],
      categoryDistribution: [
        { category: 'Organic', tonnes: 550, percentage: 44 },
        { category: 'Plastic', tonnes: 275, percentage: 22 },
        { category: 'Paper', tonnes: 175, percentage: 14 },
        { category: 'Glass', tonnes: 125, percentage: 10 },
        { category: 'Metal', tonnes: 75, percentage: 6 },
        { category: 'General', tonnes: 50, percentage: 4 },
      ],
    };
  },

  async getCompanyDashboard(organizationId: string): Promise<CompanyDashboardData> {
    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      include: {
        _count: {
          select: { memberships: true, roles: true, auditLogs: true },
        },
      },
    });

    if (!org) {
      throw AppError.notFound('Private company organization not found');
    }

    if (org.type !== 'PRIVATE_COMPANY') {
      throw AppError.badRequest('Organization is not a private company');
    }

    const employeeCount = await prisma.organizationMembership.count({
      where: { organizationId, status: 'ACTIVE' },
    });

    return {
      role: 'PRIVATE_COMPANY',
      organization: {
        id: org.id,
        name: org.name,
        status: org.status,
        city: org.city,
      },
      overview: {
        totalCustomers: 340,
        activeSubscriptions: 295,
        totalEmployees: employeeCount,
        totalVehicles: 10,
        pendingRequests: 8,
        completedCollections: 412,
        outstandingInvoices: 14,
        monthlyRevenueUsd: 48500,
      },
      performance: {
        completionRate: 97.4,
        customerSatisfaction: 96.0,
      },
      monthlyRevenueTrends: [
        { month: 'Jun', revenue: 38200 },
        { month: 'Jul', revenue: 41000 },
        { month: 'Aug', revenue: 43500 },
        { month: 'Sep', revenue: 44800 },
        { month: 'Oct', revenue: 47200 },
        { month: 'Nov', revenue: 48500 },
      ],
      collectionTrends: [
        { month: 'Jun', count: 320 },
        { month: 'Jul', count: 345 },
        { month: 'Aug', count: 370 },
        { month: 'Sep', count: 388 },
        { month: 'Oct', count: 402 },
        { month: 'Nov', count: 412 },
      ],
      categoryDistribution: [
        { category: 'Commercial Waste', percentage: 38 },
        { category: 'Industrial Waste', percentage: 28 },
        { category: 'Recyclables', percentage: 22 },
        { category: 'Hazardous / Specialized', percentage: 12 },
      ],
    };
  },

  async getDashboard(caller: AuthenticatedUser): Promise<DashboardResponseData> {
    if (caller.isSuperAdmin) {
      return this.getSuperAdminDashboard();
    }

    if (!caller.organizationId) {
      throw AppError.forbidden('User does not belong to an organization');
    }

    const org = await prisma.organization.findUnique({
      where: { id: caller.organizationId },
      select: { type: true },
    });

    if (!org) {
      throw AppError.notFound('Organization not found');
    }

    if (org.type === 'MUNICIPALITY') {
      return this.getMunicipalDashboard(caller.organizationId);
    } else {
      return this.getCompanyDashboard(caller.organizationId);
    }
  },
};
