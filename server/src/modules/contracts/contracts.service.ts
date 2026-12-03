import { prisma } from '../../config/database.js';
import { AppError } from '../../common/errors/AppError.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuthenticatedUser } from '../../common/middleware/authenticate.js';
import type {
  BillingCycle,
  CreateServicePlanInput,
  UpdateServicePlanInput,
  ServicePlanQuery,
  CreateContractInput,
  UpdateContractInput,
  ContractActionNoteInput,
  RenewContractInput,
  CancelContractInput,
  ContractQuery,
} from './contracts.schemas.js';

export interface ClientContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

const PLAN_INCLUDE = {
  wasteCategory: { select: { id: true, name: true, code: true, colorHex: true } },
  organization: { select: { id: true, name: true, type: true } },
  _count: { select: { contracts: true } },
};

const CONTRACT_INCLUDE = {
  customer: { select: { id: true, customerNumber: true, name: true, type: true, phone: true, email: true } },
  servicePlan: {
    select: {
      id: true,
      planCode: true,
      name: true,
      billingCycle: true,
      pickupFrequency: true,
      priceUsd: true,
      includedWeightKg: true,
    },
  },
  serviceArea: { select: { id: true, code: true, name: true } },
  organization: { select: { id: true, name: true, type: true } },
  _count: { select: { events: true } },
};

export function calculateMonthlyEquivalent(cyclePriceUsd: number, billingCycle: BillingCycle): number {
  switch (billingCycle) {
    case 'WEEKLY':
      return Number(((cyclePriceUsd * 52) / 12).toFixed(2));
    case 'MONTHLY':
      return Number(cyclePriceUsd.toFixed(2));
    case 'QUARTERLY':
      return Number((cyclePriceUsd / 3).toFixed(2));
    case 'SEMI_ANNUAL':
      return Number((cyclePriceUsd / 6).toFixed(2));
    case 'ANNUAL':
      return Number((cyclePriceUsd / 12).toFixed(2));
    case 'ONE_TIME':
      return 0;
  }
}

function addMonths(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  result.setUTCMonth(result.getUTCMonth() + months);
  return result;
}

function computeNextBillingDate(fromDate: Date, billingCycle: BillingCycle): Date | null {
  switch (billingCycle) {
    case 'WEEKLY': {
      const next = new Date(fromDate.getTime());
      next.setUTCDate(next.getUTCDate() + 7);
      return next;
    }
    case 'MONTHLY':
      return addMonths(fromDate, 1);
    case 'QUARTERLY':
      return addMonths(fromDate, 3);
    case 'SEMI_ANNUAL':
      return addMonths(fromDate, 6);
    case 'ANNUAL':
      return addMonths(fromDate, 12);
    case 'ONE_TIME':
      return null;
  }
}

function parseDateValue(input: string): Date {
  return input.length === 10 ? new Date(`${input}T00:00:00.000Z`) : new Date(input);
}

async function findScopedPlan(id: string, caller: AuthenticatedUser) {
  const existing = await prisma.servicePlan.findUnique({ where: { id } });
  if (!existing) throw AppError.notFound('Service plan not found');
  if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
    throw AppError.notFound('Service plan not found');
  }
  return existing;
}

async function findScopedContract(id: string, caller: AuthenticatedUser) {
  const existing = await prisma.customerContract.findUnique({ where: { id } });
  if (!existing) throw AppError.notFound('Customer contract not found');
  if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
    throw AppError.notFound('Customer contract not found');
  }
  return existing;
}

export const contractsService = {
  // ---------------------------------------------------------------
  // Service Plans
  // ---------------------------------------------------------------

  async listPlans(query: ServicePlanQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    if (query.isActive !== undefined) where.isActive = query.isActive;
    if (query.targetCustomerType) where.targetCustomerType = query.targetCustomerType;
    if (query.billingCycle) where.billingCycle = query.billingCycle;

    if (query.search) {
      where.OR = [
        { planCode: { contains: query.search, mode: 'insensitive' } },
        { name: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    return prisma.servicePlan.findMany({
      where,
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
      include: PLAN_INCLUDE,
    });
  },

  async createPlan(input: CreateServicePlanInput, caller: AuthenticatedUser, context?: ClientContext) {
    const targetOrgId = caller.isSuperAdmin
      ? input.organizationId ?? caller.organizationId
      : caller.organizationId;

    if (!targetOrgId) {
      throw AppError.badRequest('An organizationId is required to create a service plan');
    }

    const planCode =
      input.planCode ?? `PLAN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const duplicate = await prisma.servicePlan.findUnique({
      where: { organizationId_planCode: { organizationId: targetOrgId, planCode } },
    });
    if (duplicate) {
      throw AppError.conflict(`Service plan code ${planCode} already exists`);
    }

    if (input.wasteCategoryId) {
      const cat = await prisma.wasteCategory.findUnique({ where: { id: input.wasteCategoryId } });
      if (!cat || (!cat.isSystem && cat.organizationId !== targetOrgId)) {
        throw AppError.notFound('Waste category not found');
      }
    }

    const created = await prisma.servicePlan.create({
      data: {
        organizationId: targetOrgId,
        planCode,
        name: input.name,
        description: input.description,
        targetCustomerType: input.targetCustomerType,
        wasteCategoryId: input.wasteCategoryId ?? null,
        pickupFrequency: input.pickupFrequency,
        pickupsPerPeriod: input.pickupsPerPeriod,
        includedWeightKg: input.includedWeightKg ?? null,
        billingCycle: input.billingCycle,
        priceUsd: input.priceUsd,
        overageRatePerKg: input.overageRatePerKg,
        currency: input.currency,
        isActive: input.isActive,
      },
      include: PLAN_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: 'SERVICE_PLAN_CREATED',
      entity: 'ServicePlan',
      entityId: created.id,
      details: { planCode: created.planCode, name: created.name, priceUsd: created.priceUsd },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return created;
  },

  async updatePlan(id: string, input: UpdateServicePlanInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedPlan(id, caller);

    const updated = await prisma.servicePlan.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description,
        targetCustomerType: input.targetCustomerType,
        wasteCategoryId: input.wasteCategoryId,
        pickupFrequency: input.pickupFrequency,
        pickupsPerPeriod: input.pickupsPerPeriod,
        includedWeightKg: input.includedWeightKg,
        billingCycle: input.billingCycle,
        priceUsd: input.priceUsd,
        overageRatePerKg: input.overageRatePerKg,
        isActive: input.isActive,
      },
      include: PLAN_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'SERVICE_PLAN_UPDATED',
      entity: 'ServicePlan',
      entityId: id,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async deletePlan(id: string, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedPlan(id, caller);

    const linkedActiveCount = await prisma.customerContract.count({
      where: {
        servicePlanId: id,
        status: { in: ['ACTIVE', 'PAUSED', 'DRAFT'] },
      },
    });

    if (linkedActiveCount > 0) {
      throw AppError.conflict(
        'Cannot delete a service plan that is linked to active, paused, or draft customer contracts. Deactivate it instead.'
      );
    }

    await prisma.servicePlan.delete({ where: { id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'SERVICE_PLAN_DELETED',
      entity: 'ServicePlan',
      entityId: id,
      details: { planCode: existing.planCode, name: existing.name },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },

  // ---------------------------------------------------------------
  // Customer Contracts & Subscriptions
  // ---------------------------------------------------------------

  async listContracts(query: ContractQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    if (query.status) where.status = query.status;
    if (query.customerId) where.customerId = query.customerId;
    if (query.servicePlanId) where.servicePlanId = query.servicePlanId;
    if (query.billingCycle) where.billingCycle = query.billingCycle;

    if (query.expiringSoon) {
      const now = new Date();
      const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      where.status = 'ACTIVE';
      where.endDate = { gte: now, lte: in30Days };
    }

    if (query.search) {
      where.OR = [
        { contractNumber: { contains: query.search, mode: 'insensitive' } },
        { title: { contains: query.search, mode: 'insensitive' } },
        { customer: { name: { contains: query.search, mode: 'insensitive' } } },
        { customer: { customerNumber: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    return prisma.customerContract.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      include: CONTRACT_INCLUDE,
    });
  },

  async getSummary(caller: AuthenticatedUser, organizationId?: string) {
    const where: Record<string, unknown> = {};
    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (organizationId) {
      where.organizationId = organizationId;
    }

    const [plans, contracts] = await Promise.all([
      prisma.servicePlan.findMany({ where, select: { isActive: true } }),
      prisma.customerContract.findMany({
        where,
        select: { status: true, monthlyEquivalentUsd: true, endDate: true },
      }),
    ]);

    const now = new Date();
    const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    let activeContracts = 0;
    let pausedContracts = 0;
    let draftContracts = 0;
    let expiredContracts = 0;
    let cancelledContracts = 0;
    let expiringWithin30Days = 0;
    let monthlyRecurringRevenueUsd = 0;

    for (const c of contracts) {
      if (c.status === 'ACTIVE') {
        activeContracts += 1;
        monthlyRecurringRevenueUsd += c.monthlyEquivalentUsd;
        if (c.endDate && c.endDate >= now && c.endDate <= in30Days) {
          expiringWithin30Days += 1;
        }
      } else if (c.status === 'PAUSED') {
        pausedContracts += 1;
      } else if (c.status === 'DRAFT') {
        draftContracts += 1;
      } else if (c.status === 'EXPIRED') {
        expiredContracts += 1;
      } else if (c.status === 'CANCELLED' || c.status === 'TERMINATED') {
        cancelledContracts += 1;
      }
    }

    const mrrRounded = Number(monthlyRecurringRevenueUsd.toFixed(2));
    const arrRounded = Number((mrrRounded * 12).toFixed(2));

    return {
      totalPlans: plans.length,
      activePlans: plans.filter((p) => p.isActive).length,
      totalContracts: contracts.length,
      activeContracts,
      pausedContracts,
      draftContracts,
      expiredContracts,
      cancelledContracts,
      expiringWithin30Days,
      monthlyRecurringRevenueUsd: mrrRounded,
      annualizedRunRateUsd: arrRounded,
    };
  },

  async getContractById(id: string, caller: AuthenticatedUser) {
    const item = await prisma.customerContract.findUnique({
      where: { id },
      include: {
        ...CONTRACT_INCLUDE,
        events: {
          orderBy: { createdAt: 'desc' },
          include: {
            actor: { select: { id: true, firstName: true, lastName: true, email: true } },
          },
        },
      },
    });

    if (!item) throw AppError.notFound('Customer contract not found');
    if (!caller.isSuperAdmin && item.organizationId !== caller.organizationId) {
      throw AppError.notFound('Customer contract not found');
    }

    return item;
  },

  async createContract(input: CreateContractInput, caller: AuthenticatedUser, context?: ClientContext) {
    const targetOrgId = caller.isSuperAdmin
      ? input.organizationId ?? caller.organizationId
      : caller.organizationId;

    if (!targetOrgId) {
      throw AppError.badRequest('An organizationId is required to create a contract');
    }

    const customer = await prisma.customer.findUnique({ where: { id: input.customerId } });
    if (!customer || customer.organizationId !== targetOrgId) {
      throw AppError.notFound('Customer not found');
    }

    let plan: {
      id: string;
      billingCycle: BillingCycle;
      pickupFrequency: CreateContractInput['pickupFrequency'];
      priceUsd: number;
      currency: string;
      isActive: boolean;
    } | null = null;

    if (input.servicePlanId) {
      const foundPlan = await prisma.servicePlan.findUnique({ where: { id: input.servicePlanId } });
      if (!foundPlan || foundPlan.organizationId !== targetOrgId) {
        throw AppError.notFound('Service plan not found');
      }
      if (!foundPlan.isActive) {
        throw AppError.conflict('Cannot subscribe a customer to an inactive service plan');
      }
      plan = foundPlan;
    }

    if (input.serviceAreaId) {
      const area = await prisma.serviceArea.findUnique({ where: { id: input.serviceAreaId } });
      if (!area || area.organizationId !== targetOrgId) {
        throw AppError.notFound('Service area not found');
      }
    }

    const billingCycle = input.billingCycle ?? plan?.billingCycle ?? 'MONTHLY';
    const pickupFrequency = input.pickupFrequency ?? plan?.pickupFrequency ?? 'WEEKLY';
    const cyclePriceUsd = input.cyclePriceUsd ?? plan?.priceUsd;

    if (cyclePriceUsd === undefined) {
      throw AppError.badRequest('Either servicePlanId or cyclePriceUsd must be provided');
    }

    const startDate = parseDateValue(input.startDate);
    const endDate = input.endDate ? parseDateValue(input.endDate) : null;
    if (endDate && endDate <= startDate) {
      throw AppError.badRequest('Contract endDate must be after startDate');
    }

    const contractNumber =
      input.contractNumber ?? `CTR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const duplicate = await prisma.customerContract.findUnique({
      where: { organizationId_contractNumber: { organizationId: targetOrgId, contractNumber } },
    });
    if (duplicate) {
      throw AppError.conflict(`Contract number ${contractNumber} already exists`);
    }

    const monthlyEquivalentUsd = calculateMonthlyEquivalent(cyclePriceUsd, billingCycle);
    const nextBillingDate = input.status === 'ACTIVE' ? computeNextBillingDate(startDate, billingCycle) : null;

    const created = await prisma.$transaction(async (tx) => {
      const rec = await tx.customerContract.create({
        data: {
          organizationId: targetOrgId,
          contractNumber,
          customerId: input.customerId,
          servicePlanId: input.servicePlanId ?? null,
          serviceAreaId: input.serviceAreaId ?? null,
          title: input.title,
          status: input.status,
          billingCycle,
          pickupFrequency,
          cyclePriceUsd,
          monthlyEquivalentUsd,
          currency: input.currency ?? plan?.currency ?? 'USD',
          startDate,
          endDate,
          nextBillingDate,
          autoRenew: input.autoRenew,
          slaResponseHours: input.slaResponseHours ?? null,
          termsAndConditions: input.termsAndConditions,
          notes: input.notes,
        },
        include: CONTRACT_INCLUDE,
      });

      await tx.contractEvent.create({
        data: {
          contractId: rec.id,
          eventType: input.status === 'ACTIVE' ? 'ACTIVATED' : 'CREATED',
          actorId: caller.id,
          previousStatus: null,
          newStatus: input.status,
          notes:
            input.status === 'ACTIVE'
              ? `Contract ${contractNumber} created and activated.`
              : `Draft contract ${contractNumber} created.`,
        },
      });

      return rec;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: 'CONTRACT_CREATED',
      entity: 'CustomerContract',
      entityId: created.id,
      details: {
        contractNumber: created.contractNumber,
        customerId: created.customerId,
        cyclePriceUsd: created.cyclePriceUsd,
        status: created.status,
      },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return created;
  },

  async updateContract(id: string, input: UpdateContractInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedContract(id, caller);
    if (existing.status === 'CANCELLED' || existing.status === 'TERMINATED') {
      throw AppError.conflict(`Cannot modify a ${existing.status.toLowerCase()} contract`);
    }

    const nextCycle = input.billingCycle ?? existing.billingCycle;
    const nextPrice = input.cyclePriceUsd ?? existing.cyclePriceUsd;
    const monthlyEquivalentUsd = calculateMonthlyEquivalent(nextPrice, nextCycle);

    const endDate =
      input.endDate === undefined ? existing.endDate : input.endDate ? parseDateValue(input.endDate) : null;
    if (endDate && endDate <= existing.startDate) {
      throw AppError.badRequest('Contract endDate must be after startDate');
    }

    const updated = await prisma.customerContract.update({
      where: { id },
      data: {
        title: input.title,
        servicePlanId: input.servicePlanId,
        serviceAreaId: input.serviceAreaId,
        billingCycle: nextCycle,
        pickupFrequency: input.pickupFrequency,
        cyclePriceUsd: nextPrice,
        monthlyEquivalentUsd,
        endDate,
        autoRenew: input.autoRenew,
        slaResponseHours: input.slaResponseHours,
        termsAndConditions: input.termsAndConditions,
        notes: input.notes,
      },
      include: CONTRACT_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'CONTRACT_UPDATED',
      entity: 'CustomerContract',
      entityId: id,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async activateContract(
    id: string,
    input: ContractActionNoteInput,
    caller: AuthenticatedUser,
    context?: ClientContext
  ) {
    const existing = await findScopedContract(id, caller);
    if (existing.status !== 'DRAFT') {
      throw AppError.conflict(`Only DRAFT contracts can be activated (current status: ${existing.status})`);
    }

    const nextBillingDate = computeNextBillingDate(new Date(), existing.billingCycle);

    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.customerContract.update({
        where: { id },
        data: { status: 'ACTIVE', nextBillingDate },
        include: CONTRACT_INCLUDE,
      });

      await tx.contractEvent.create({
        data: {
          contractId: id,
          eventType: 'ACTIVATED',
          actorId: caller.id,
          previousStatus: existing.status,
          newStatus: 'ACTIVE',
          notes: input.notes || 'Contract activated.',
        },
      });

      return rec;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'CONTRACT_ACTIVATED',
      entity: 'CustomerContract',
      entityId: id,
      details: { contractNumber: existing.contractNumber, notes: input.notes },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async pauseContract(
    id: string,
    input: ContractActionNoteInput,
    caller: AuthenticatedUser,
    context?: ClientContext
  ) {
    const existing = await findScopedContract(id, caller);
    if (existing.status !== 'ACTIVE') {
      throw AppError.conflict(`Only ACTIVE contracts can be paused (current status: ${existing.status})`);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.customerContract.update({
        where: { id },
        data: { status: 'PAUSED', suspendedAt: new Date() },
        include: CONTRACT_INCLUDE,
      });

      await tx.contractEvent.create({
        data: {
          contractId: id,
          eventType: 'PAUSED',
          actorId: caller.id,
          previousStatus: existing.status,
          newStatus: 'PAUSED',
          notes: input.notes || 'Contract subscription paused.',
        },
      });

      return rec;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'CONTRACT_PAUSED',
      entity: 'CustomerContract',
      entityId: id,
      details: { contractNumber: existing.contractNumber, notes: input.notes },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async resumeContract(
    id: string,
    input: ContractActionNoteInput,
    caller: AuthenticatedUser,
    context?: ClientContext
  ) {
    const existing = await findScopedContract(id, caller);
    if (existing.status !== 'PAUSED') {
      throw AppError.conflict(`Only PAUSED contracts can be resumed (current status: ${existing.status})`);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.customerContract.update({
        where: { id },
        data: { status: 'ACTIVE', suspendedAt: null },
        include: CONTRACT_INCLUDE,
      });

      await tx.contractEvent.create({
        data: {
          contractId: id,
          eventType: 'RESUMED',
          actorId: caller.id,
          previousStatus: existing.status,
          newStatus: 'ACTIVE',
          notes: input.notes || 'Contract subscription resumed.',
        },
      });

      return rec;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'CONTRACT_RESUMED',
      entity: 'CustomerContract',
      entityId: id,
      details: { contractNumber: existing.contractNumber, notes: input.notes },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async renewContract(id: string, input: RenewContractInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedContract(id, caller);
    if (existing.status === 'CANCELLED' || existing.status === 'TERMINATED') {
      throw AppError.conflict(`Cannot renew a ${existing.status.toLowerCase()} contract`);
    }

    if (input.servicePlanId) {
      const plan = await prisma.servicePlan.findUnique({ where: { id: input.servicePlanId } });
      if (!plan || plan.organizationId !== existing.organizationId) {
        throw AppError.notFound('Service plan not found');
      }
      if (!plan.isActive) {
        throw AppError.conflict('Cannot renew onto an inactive service plan');
      }
    }

    const now = new Date();
    const baseDate = existing.endDate && existing.endDate > now ? existing.endDate : now;
    const newEndDate = addMonths(baseDate, input.extensionMonths);
    const nextBillingCycle = input.newBillingCycle ?? existing.billingCycle;
    const nextPrice = input.newCyclePriceUsd ?? existing.cyclePriceUsd;
    const monthlyEquivalentUsd = calculateMonthlyEquivalent(nextPrice, nextBillingCycle);
    const nextBillingDate = computeNextBillingDate(now, nextBillingCycle);

    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.customerContract.update({
        where: { id },
        data: {
          status: 'ACTIVE',
          endDate: newEndDate,
          billingCycle: nextBillingCycle,
          cyclePriceUsd: nextPrice,
          monthlyEquivalentUsd,
          nextBillingDate,
          servicePlanId: input.servicePlanId !== undefined ? input.servicePlanId : existing.servicePlanId,
          autoRenew: input.autoRenew ?? existing.autoRenew,
          renewalCount: { increment: 1 },
          suspendedAt: null,
        },
        include: CONTRACT_INCLUDE,
      });

      await tx.contractEvent.create({
        data: {
          contractId: id,
          eventType: 'RENEWED',
          actorId: caller.id,
          previousStatus: existing.status,
          newStatus: 'ACTIVE',
          notes:
            input.notes ||
            `Renewed for ${input.extensionMonths} month(s) through ${newEndDate.toISOString().slice(0, 10)}.`,
        },
      });

      return rec;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'CONTRACT_RENEWED',
      entity: 'CustomerContract',
      entityId: id,
      details: {
        contractNumber: existing.contractNumber,
        extensionMonths: input.extensionMonths,
        newEndDate,
        cyclePriceUsd: nextPrice,
      },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async cancelContract(id: string, input: CancelContractInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedContract(id, caller);
    if (existing.status === 'CANCELLED' || existing.status === 'TERMINATED') {
      throw AppError.conflict(`Contract is already ${existing.status.toLowerCase()}`);
    }

    const nextStatus = input.terminate ? 'TERMINATED' : 'CANCELLED';

    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.customerContract.update({
        where: { id },
        data: {
          status: nextStatus,
          autoRenew: false,
          cancelledAt: new Date(),
          cancellationReason: input.reason,
        },
        include: CONTRACT_INCLUDE,
      });

      await tx.contractEvent.create({
        data: {
          contractId: id,
          eventType: nextStatus,
          actorId: caller.id,
          previousStatus: existing.status,
          newStatus: nextStatus,
          notes: input.reason,
        },
      });

      return rec;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: input.terminate ? 'CONTRACT_TERMINATED' : 'CONTRACT_CANCELLED',
      entity: 'CustomerContract',
      entityId: id,
      details: { contractNumber: existing.contractNumber, reason: input.reason, status: nextStatus },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async deleteContract(id: string, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedContract(id, caller);
    await prisma.customerContract.delete({ where: { id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'CONTRACT_DELETED',
      entity: 'CustomerContract',
      entityId: id,
      details: { contractNumber: existing.contractNumber },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },
};
