import { prisma } from '../../config/database.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuthenticatedUser } from '../../common/middleware/authenticate.js';
import type { ReportFilterQuery, ExportReportQuery } from './reports.schemas.js';

export interface ClientContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

function round2(n: number): number {
  return Number(n.toFixed(2));
}

function parseStartDate(input?: string): Date | undefined {
  if (!input) return undefined;
  return input.length === 10 ? new Date(`${input}T00:00:00.000Z`) : new Date(input);
}

function parseEndDate(input?: string): Date | undefined {
  if (!input) return undefined;
  return input.length === 10 ? new Date(`${input}T23:59:59.999Z`) : new Date(input);
}

function resolveOrgFilter(caller: AuthenticatedUser, organizationId?: string): Record<string, unknown> {
  if (!caller.isSuperAdmin) {
    return { organizationId: caller.organizationId };
  }
  if (organizationId) {
    return { organizationId };
  }
  return {};
}

function buildDateFilter(from?: string, to?: string): Record<string, Date> | undefined {
  const gte = parseStartDate(from);
  const lte = parseEndDate(to);
  if (!gte && !lte) return undefined;
  return {
    ...(gte ? { gte } : {}),
    ...(lte ? { lte } : {}),
  };
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function rowsToCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  // Include UTF-8 BOM for seamless Excel compatibility
  return `\uFEFF${lines.join('\r\n')}`;
}

export const reportsService = {
  // ---------------------------------------------------------------
  // 1. Cross-Module Executive Summary Report
  // ---------------------------------------------------------------

  async getExecutiveReport(query: ReportFilterQuery, caller: AuthenticatedUser) {
    const orgWhere = resolveOrgFilter(caller, query.organizationId);
    const dateRange = buildDateFilter(query.from, query.to);

    const [
      wasteRecords,
      collections,
      routeRuns,
      vehicles,
      maintenance,
      fuel,
      employees,
      teams,
      contracts,
      invoices,
      payments,
      complaints,
    ] = await Promise.all([
      prisma.wasteRecord.findMany({
        where: { ...orgWhere, ...(dateRange ? { collectionDate: dateRange } : {}) },
        include: {
          wasteCategory: { select: { name: true, colorHex: true, isHazardous: true, isRecyclable: true } },
        },
      }),
      prisma.collectionRequest.findMany({
        where: { ...orgWhere, ...(dateRange ? { createdAt: dateRange } : {}) },
        select: { status: true, priority: true, requestType: true, actualQuantityKg: true },
      }),
      prisma.routeRun.findMany({
        where: { ...orgWhere, ...(dateRange ? { runDate: dateRange } : {}) },
        select: { status: true, stopsCompleted: true, totalStops: true, actualDistanceKm: true },
      }),
      prisma.vehicle.findMany({
        where: orgWhere,
        select: { status: true, capacityTonnes: true },
      }),
      prisma.vehicleMaintenanceRecord.findMany({
        where: {
          vehicle: orgWhere,
          ...(dateRange ? { scheduledDate: dateRange } : {}),
        },
        select: { costUsd: true, status: true },
      }),
      prisma.vehicleFuelRecord.findMany({
        where: {
          vehicle: orgWhere,
          ...(dateRange ? { fuelDate: dateRange } : {}),
        },
        select: { liters: true, totalCost: true },
      }),
      prisma.employee.findMany({
        where: orgWhere,
        select: { employmentStatus: true, licenseExpiry: true },
      }),
      prisma.collectionTeam.count({ where: { ...orgWhere, isActive: true } }),
      prisma.customerContract.findMany({
        where: orgWhere,
        select: { status: true, monthlyEquivalentUsd: true },
      }),
      prisma.invoice.findMany({
        where: { ...orgWhere, ...(dateRange ? { issueDate: dateRange } : {}) },
        select: {
          status: true,
          totalAmountUsd: true,
          amountPaidUsd: true,
          balanceDueUsd: true,
          dueDate: true,
        },
      }),
      prisma.payment.findMany({
        where: {
          ...orgWhere,
          status: 'COMPLETED',
          ...(dateRange ? { paidAt: dateRange } : {}),
        },
        select: { amountUsd: true, paymentMethod: true },
      }),
      prisma.complaint.findMany({
        where: { ...orgWhere, ...(dateRange ? { createdAt: dateRange } : {}) },
        select: { status: true, severity: true, isIllegalDumping: true },
      }),
    ]);

    // Waste metrics
    let totalWasteKg = 0;
    let divertedKg = 0;
    let hazardousKg = 0;
    const categoryMap = new Map<string, { name: string; colorHex: string; totalKg: number }>();
    const disposalMap = new Map<string, number>();

    for (const r of wasteRecords) {
      totalWasteKg += r.quantityKg;
      if (['RECYCLING', 'COMPOSTING', 'ENERGY_RECOVERY'].includes(r.disposalMethod)) {
        divertedKg += r.quantityKg;
      }
      if (r.wasteCategory.isHazardous) {
        hazardousKg += r.quantityKg;
      }
      const existingCat = categoryMap.get(r.wasteCategory.name) ?? {
        name: r.wasteCategory.name,
        colorHex: r.wasteCategory.colorHex,
        totalKg: 0,
      };
      existingCat.totalKg = round2(existingCat.totalKg + r.quantityKg);
      categoryMap.set(r.wasteCategory.name, existingCat);

      disposalMap.set(r.disposalMethod, round2((disposalMap.get(r.disposalMethod) ?? 0) + r.quantityKg));
    }

    const diversionRatePercent = totalWasteKg > 0 ? round2((divertedKg / totalWasteKg) * 100) : 0;

    // Collection metrics
    const completedCollections = collections.filter((c) => c.status === 'COMPLETED').length;
    const collectionCompletionRate =
      collections.length > 0 ? round2((completedCollections / collections.length) * 100) : 0;

    // Fleet metrics
    const maintenanceSpendUsd = round2(maintenance.reduce((acc, m) => acc + m.costUsd, 0));
    const fuelLiters = round2(fuel.reduce((acc, f) => acc + f.liters, 0));
    const fuelSpendUsd = round2(fuel.reduce((acc, f) => acc + f.totalCost, 0));
    const availableVehicles = vehicles.filter((v) =>
      ['AVAILABLE', 'ASSIGNED', 'IN_SERVICE'].includes(v.status)
    ).length;

    // Workforce
    const now = new Date();
    const in60Days = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
    const activeEmployees = employees.filter((e) => e.employmentStatus === 'ACTIVE').length;
    const expiringLicenses60d = employees.filter(
      (e) => e.employmentStatus === 'ACTIVE' && e.licenseExpiry && e.licenseExpiry >= now && e.licenseExpiry <= in60Days
    ).length;

    // Contracts & Finance
    const activeContracts = contracts.filter((c) => c.status === 'ACTIVE');
    const mrrUsd = round2(activeContracts.reduce((acc, c) => acc + c.monthlyEquivalentUsd, 0));
    const activeInvoices = invoices.filter((i) => !['DRAFT', 'VOID', 'CANCELLED'].includes(i.status));
    const totalBilledUsd = round2(activeInvoices.reduce((acc, i) => acc + i.totalAmountUsd, 0));
    const totalCollectedUsd = round2(activeInvoices.reduce((acc, i) => acc + i.amountPaidUsd, 0));
    const outstandingBalanceUsd = round2(activeInvoices.reduce((acc, i) => acc + i.balanceDueUsd, 0));
    const overdueBalanceUsd = round2(
      activeInvoices
        .filter((i) => i.balanceDueUsd > 0.005 && (i.status === 'OVERDUE' || i.dueDate < now))
        .reduce((acc, i) => acc + i.balanceDueUsd, 0)
    );
    const revenueCollectionRate = totalBilledUsd > 0 ? round2((totalCollectedUsd / totalBilledUsd) * 100) : 100;

    const paymentsByMethod: Record<string, number> = {};
    for (const p of payments) {
      paymentsByMethod[p.paymentMethod] = round2((paymentsByMethod[p.paymentMethod] ?? 0) + p.amountUsd);
    }

    // Complaints
    const resolvedComplaints = complaints.filter((c) => c.status === 'RESOLVED' || c.status === 'CLOSED').length;
    const illegalDumpingCount = complaints.filter((c) => c.isIllegalDumping).length;
    const complaintResolutionRate =
      complaints.length > 0 ? round2((resolvedComplaints / complaints.length) * 100) : 100;

    return {
      generatedAt: now.toISOString(),
      period: { from: query.from ?? null, to: query.to ?? null },
      waste: {
        recordCount: wasteRecords.length,
        totalKg: round2(totalWasteKg),
        totalTonnes: round2(totalWasteKg / 1000),
        divertedKg: round2(divertedKg),
        hazardousKg: round2(hazardousKg),
        diversionRatePercent,
        byCategory: Array.from(categoryMap.values()).sort((a, b) => b.totalKg - a.totalKg),
        byDisposalMethod: Array.from(disposalMap.entries()).map(([method, totalKg]) => ({
          method,
          totalKg,
        })),
      },
      operations: {
        totalCollections: collections.length,
        completedCollections,
        completionRatePercent: collectionCompletionRate,
        totalRouteRuns: routeRuns.length,
        totalDistanceKm: round2(routeRuns.reduce((acc, r) => acc + (r.actualDistanceKm ?? 0), 0)),
      },
      fleet: {
        totalVehicles: vehicles.length,
        operationalVehicles: availableVehicles,
        maintenanceSpendUsd,
        fuelLiters,
        fuelSpendUsd,
        totalFleetCostUsd: round2(maintenanceSpendUsd + fuelSpendUsd),
      },
      workforce: {
        activeEmployees,
        activeTeams: teams,
        expiringLicenses60d,
      },
      financial: {
        activeContracts: activeContracts.length,
        mrrUsd,
        arrUsd: round2(mrrUsd * 12),
        totalBilledUsd,
        totalCollectedUsd,
        outstandingBalanceUsd,
        overdueBalanceUsd,
        collectionRatePercent: revenueCollectionRate,
        paymentsByMethod,
      },
      complaints: {
        totalComplaints: complaints.length,
        illegalDumpingCount,
        resolvedComplaints,
        resolutionRatePercent: complaintResolutionRate,
      },
    };
  },

  // ---------------------------------------------------------------
  // 2. Detailed Financial & Receivables Aging Report
  // ---------------------------------------------------------------

  async getFinancialReport(query: ReportFilterQuery, caller: AuthenticatedUser) {
    const orgWhere = resolveOrgFilter(caller, query.organizationId);
    const dateRange = buildDateFilter(query.from, query.to);

    const [invoices, payments] = await Promise.all([
      prisma.invoice.findMany({
        where: { ...orgWhere, ...(dateRange ? { issueDate: dateRange } : {}) },
        include: {
          customer: { select: { id: true, customerNumber: true, name: true, type: true } },
        },
        orderBy: { issueDate: 'desc' },
      }),
      prisma.payment.findMany({
        where: {
          ...orgWhere,
          status: 'COMPLETED',
          ...(dateRange ? { paidAt: dateRange } : {}),
        },
        select: { amountUsd: true, paymentMethod: true, paidAt: true },
      }),
    ]);

    const now = Date.now();
    const aging = {
      currentUsd: 0,
      days1To30Usd: 0,
      days31To60Usd: 0,
      days60PlusUsd: 0,
    };

    const customerMap = new Map<
      string,
      { customerId: string; customerNumber: string; name: string; totalBilledUsd: number; totalPaidUsd: number; balanceDueUsd: number }
    >();

    for (const inv of invoices) {
      if (['DRAFT', 'VOID', 'CANCELLED'].includes(inv.status)) continue;

      if (inv.balanceDueUsd > 0.005) {
        const daysPastDue = Math.floor((now - inv.dueDate.getTime()) / (1000 * 60 * 60 * 24));
        if (daysPastDue <= 0) {
          aging.currentUsd = round2(aging.currentUsd + inv.balanceDueUsd);
        } else if (daysPastDue <= 30) {
          aging.days1To30Usd = round2(aging.days1To30Usd + inv.balanceDueUsd);
        } else if (daysPastDue <= 60) {
          aging.days31To60Usd = round2(aging.days31To60Usd + inv.balanceDueUsd);
        } else {
          aging.days60PlusUsd = round2(aging.days60PlusUsd + inv.balanceDueUsd);
        }
      }

      const existing = customerMap.get(inv.customerId) ?? {
        customerId: inv.customerId,
        customerNumber: inv.customer.customerNumber,
        name: inv.customer.name,
        totalBilledUsd: 0,
        totalPaidUsd: 0,
        balanceDueUsd: 0,
      };
      existing.totalBilledUsd = round2(existing.totalBilledUsd + inv.totalAmountUsd);
      existing.totalPaidUsd = round2(existing.totalPaidUsd + inv.amountPaidUsd);
      existing.balanceDueUsd = round2(existing.balanceDueUsd + inv.balanceDueUsd);
      customerMap.set(inv.customerId, existing);
    }

    const paymentsByMethod: Record<string, number> = {};
    for (const p of payments) {
      paymentsByMethod[p.paymentMethod] = round2((paymentsByMethod[p.paymentMethod] ?? 0) + p.amountUsd);
    }

    return {
      aging,
      paymentsByMethod,
      customerBalances: Array.from(customerMap.values()).sort((a, b) => b.balanceDueUsd - a.balanceDueUsd),
      invoiceCount: invoices.length,
    };
  },

  // ---------------------------------------------------------------
  // 3. Detailed Fleet Cost & Utilization Report
  // ---------------------------------------------------------------

  async getFleetReport(query: ReportFilterQuery, caller: AuthenticatedUser) {
    const orgWhere = resolveOrgFilter(caller, query.organizationId);
    const dateRange = buildDateFilter(query.from, query.to);

    const vehicles = await prisma.vehicle.findMany({
      where: orgWhere,
      include: {
        maintenanceRecords: {
          where: dateRange ? { scheduledDate: dateRange } : undefined,
          select: { costUsd: true, status: true },
        },
        fuelRecords: {
          where: dateRange ? { fuelDate: dateRange } : undefined,
          select: { liters: true, totalCost: true },
        },
        _count: { select: { assignments: true } },
      },
      orderBy: { registrationNumber: 'asc' },
    });

    return vehicles.map((v) => {
      const maintenanceCostUsd = round2(v.maintenanceRecords.reduce((acc, m) => acc + m.costUsd, 0));
      const fuelLiters = round2(v.fuelRecords.reduce((acc, f) => acc + f.liters, 0));
      const fuelCostUsd = round2(v.fuelRecords.reduce((acc, f) => acc + f.totalCost, 0));
      return {
        id: v.id,
        registrationNumber: v.registrationNumber,
        vehicleType: v.vehicleType,
        make: v.make,
        model: v.model,
        status: v.status,
        capacityTonnes: v.capacityTonnes,
        odometerKm: v.odometerKm,
        dispatchCount: v._count.assignments,
        maintenanceCount: v.maintenanceRecords.length,
        maintenanceCostUsd,
        fuelLiters,
        fuelCostUsd,
        totalOperatingCostUsd: round2(maintenanceCostUsd + fuelCostUsd),
      };
    });
  },

  // ---------------------------------------------------------------
  // 4. Data Export Engine (CSV / JSON) with Audit Logging
  // ---------------------------------------------------------------

  async exportReport(query: ExportReportQuery, caller: AuthenticatedUser, context?: ClientContext) {
    const orgWhere = resolveOrgFilter(caller, query.organizationId);
    const dateRange = buildDateFilter(query.from, query.to);
    const stamp = new Date().toISOString().slice(0, 10);

    let headers: string[] = [];
    let rows: Array<Array<unknown>> = [];
    let jsonPayload: unknown = [];

    if (query.reportType === 'waste') {
      const records = await prisma.wasteRecord.findMany({
        where: { ...orgWhere, ...(dateRange ? { collectionDate: dateRange } : {}) },
        include: {
          wasteCategory: { select: { name: true, isHazardous: true } },
          wasteType: { select: { name: true } },
          serviceArea: { select: { name: true } },
        },
        orderBy: { collectionDate: 'desc' },
      });
      headers = [
        'Collection Date',
        'Category',
        'Waste Type',
        'Quantity',
        'Unit',
        'Normalized KG',
        'Hazardous',
        'Disposal Method',
        'Disposal Facility',
        'Service Area',
      ];
      rows = records.map((r) => [
        r.collectionDate.toISOString(),
        r.wasteCategory.name,
        r.wasteType?.name ?? '',
        r.quantity,
        r.unit,
        r.quantityKg,
        r.wasteCategory.isHazardous ? 'Yes' : 'No',
        r.disposalMethod,
        r.disposalFacility ?? '',
        r.serviceArea?.name ?? '',
      ]);
      jsonPayload = records;
    } else if (query.reportType === 'collections') {
      const records = await prisma.collectionRequest.findMany({
        where: { ...orgWhere, ...(dateRange ? { createdAt: dateRange } : {}) },
        include: {
          customer: { select: { name: true } },
          wasteCategory: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
      headers = [
        'Request Number',
        'Type',
        'Status',
        'Priority',
        'Customer',
        'Waste Category',
        'Actual KG',
        'Scheduled Date',
        'Completed At',
      ];
      rows = records.map((r) => [
        r.requestNumber,
        r.requestType,
        r.status,
        r.priority,
        r.customer?.name ?? 'Municipal/Public',
        r.wasteCategory?.name ?? '',
        r.actualQuantityKg ?? '',
        r.scheduledDate?.toISOString() ?? '',
        r.completedAt?.toISOString() ?? '',
      ]);
      jsonPayload = records;
    } else if (query.reportType === 'financial') {
      const invoices = await prisma.invoice.findMany({
        where: { ...orgWhere, ...(dateRange ? { issueDate: dateRange } : {}) },
        include: { customer: { select: { customerNumber: true, name: true } } },
        orderBy: { issueDate: 'desc' },
      });
      headers = [
        'Invoice Number',
        'Customer Number',
        'Customer Name',
        'Status',
        'Issue Date',
        'Due Date',
        'Subtotal USD',
        'Tax USD',
        'Discount USD',
        'Total USD',
        'Paid USD',
        'Balance Due USD',
      ];
      rows = invoices.map((i) => [
        i.invoiceNumber,
        i.customer.customerNumber,
        i.customer.name,
        i.status,
        i.issueDate.toISOString().slice(0, 10),
        i.dueDate.toISOString().slice(0, 10),
        i.subtotalUsd,
        i.taxAmountUsd,
        i.discountUsd,
        i.totalAmountUsd,
        i.amountPaidUsd,
        i.balanceDueUsd,
      ]);
      jsonPayload = invoices;
    } else if (query.reportType === 'fleet') {
      const fleet = await this.getFleetReport(query, caller);
      headers = [
        'Registration',
        'Type',
        'Make & Model',
        'Status',
        'Capacity (t)',
        'Odometer (km)',
        'Dispatches',
        'Maintenance USD',
        'Fuel Liters',
        'Fuel USD',
        'Total Cost USD',
      ];
      rows = fleet.map((v) => [
        v.registrationNumber,
        v.vehicleType,
        `${v.make} ${v.model}`,
        v.status,
        v.capacityTonnes,
        v.odometerKm,
        v.dispatchCount,
        v.maintenanceCostUsd,
        v.fuelLiters,
        v.fuelCostUsd,
        v.totalOperatingCostUsd,
      ]);
      jsonPayload = fleet;
    } else if (query.reportType === 'complaints') {
      const items = await prisma.complaint.findMany({
        where: { ...orgWhere, ...(dateRange ? { createdAt: dateRange } : {}) },
        orderBy: { createdAt: 'desc' },
      });
      headers = [
        'Ticket Number',
        'Category',
        'Severity',
        'Status',
        'Illegal Dumping',
        'Title',
        'Reporter',
        'Location',
        'Latitude',
        'Longitude',
        'Created At',
        'Resolved At',
      ];
      rows = items.map((c) => [
        c.ticketNumber,
        c.category,
        c.severity,
        c.status,
        c.isIllegalDumping ? 'Yes' : 'No',
        c.title,
        c.reporterName,
        c.locationAddress,
        c.latitude ?? '',
        c.longitude ?? '',
        c.createdAt.toISOString(),
        c.resolvedAt?.toISOString() ?? '',
      ]);
      jsonPayload = items;
    } else {
      const contracts = await prisma.customerContract.findMany({
        where: orgWhere,
        include: {
          customer: { select: { customerNumber: true, name: true } },
          servicePlan: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
      headers = [
        'Contract Number',
        'Customer Number',
        'Customer Name',
        'Service Plan',
        'Status',
        'Billing Cycle',
        'Cycle Price USD',
        'MRR USD',
        'Start Date',
        'End Date',
        'Auto Renew',
      ];
      rows = contracts.map((c) => [
        c.contractNumber,
        c.customer.customerNumber,
        c.customer.name,
        c.servicePlan?.name ?? 'Custom',
        c.status,
        c.billingCycle,
        c.cyclePriceUsd,
        c.monthlyEquivalentUsd,
        c.startDate.toISOString().slice(0, 10),
        c.endDate ? c.endDate.toISOString().slice(0, 10) : '',
        c.autoRenew ? 'Yes' : 'No',
      ]);
      jsonPayload = contracts;
    }

    await auditLogService.record({
      userId: caller.id,
      organizationId: caller.organizationId,
      action: 'REPORT_EXPORTED',
      entity: 'Report',
      details: {
        reportType: query.reportType,
        format: query.format,
        rowCount: rows.length,
        from: query.from,
        to: query.to,
      },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    if (query.format === 'json') {
      return {
        filename: `ecotrack-${query.reportType}-report-${stamp}.json`,
        contentType: 'application/json; charset=utf-8',
        content: JSON.stringify(
          {
            reportType: query.reportType,
            exportedAt: new Date().toISOString(),
            rowCount: rows.length,
            data: jsonPayload,
          },
          null,
          2
        ),
      };
    }

    return {
      filename: `ecotrack-${query.reportType}-report-${stamp}.csv`,
      contentType: 'text/csv; charset=utf-8',
      content: rowsToCsv(headers, rows),
    };
  },
};
