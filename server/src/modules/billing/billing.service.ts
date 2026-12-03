import { prisma } from '../../config/database.js';
import { AppError } from '../../common/errors/AppError.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuthenticatedUser } from '../../common/middleware/authenticate.js';
import type {
  InvoiceLineItemInput,
  CreateInvoiceInput,
  GenerateInvoiceFromContractInput,
  VoidInvoiceInput,
  RecordPaymentInput,
  RefundPaymentInput,
  InvoiceQuery,
  PaymentQuery,
} from './billing.schemas.js';

export interface ClientContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

const INVOICE_INCLUDE = {
  customer: { select: { id: true, customerNumber: true, name: true, type: true, email: true, phone: true } },
  contract: { select: { id: true, contractNumber: true, title: true, billingCycle: true } },
  issuedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
  organization: { select: { id: true, name: true, type: true } },
  _count: { select: { items: true, payments: true } },
};

const PAYMENT_INCLUDE = {
  invoice: { select: { id: true, invoiceNumber: true, totalAmountUsd: true, status: true } },
  customer: { select: { id: true, customerNumber: true, name: true } },
  recordedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
  organization: { select: { id: true, name: true, type: true } },
};

function round2(n: number): number {
  return Number(n.toFixed(2));
}

function parseDateValue(input: string): Date {
  return input.length === 10 ? new Date(`${input}T00:00:00.000Z`) : new Date(input);
}

function computeInvoiceTotals(items: InvoiceLineItemInput[], taxRatePercent: number, discountUsd: number) {
  const preparedItems = items.map((item) => {
    const lineTotalUsd = round2(item.quantity * item.unitPriceUsd);
    return {
      description: item.description,
      quantity: item.quantity,
      unit: item.unit,
      unitPriceUsd: item.unitPriceUsd,
      lineTotalUsd,
    };
  });

  const subtotalUsd = round2(preparedItems.reduce((acc, i) => acc + i.lineTotalUsd, 0));
  const clampedDiscount = Math.min(round2(discountUsd), subtotalUsd);
  const taxableBase = Math.max(0, round2(subtotalUsd - clampedDiscount));
  const taxAmountUsd = round2(taxableBase * (taxRatePercent / 100));
  const totalAmountUsd = round2(taxableBase + taxAmountUsd);

  return {
    preparedItems,
    subtotalUsd,
    discountUsd: clampedDiscount,
    taxAmountUsd,
    totalAmountUsd,
  };
}

async function findScopedInvoice(id: string, caller: AuthenticatedUser) {
  const existing = await prisma.invoice.findUnique({ where: { id } });
  if (!existing) throw AppError.notFound('Invoice not found');
  if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
    throw AppError.notFound('Invoice not found');
  }
  return existing;
}

async function findScopedPayment(id: string, caller: AuthenticatedUser) {
  const existing = await prisma.payment.findUnique({ where: { id } });
  if (!existing) throw AppError.notFound('Payment receipt not found');
  if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
    throw AppError.notFound('Payment receipt not found');
  }
  return existing;
}

export const billingService = {
  // ---------------------------------------------------------------
  // Summary & KPIs
  // ---------------------------------------------------------------

  async getSummary(caller: AuthenticatedUser, organizationId?: string) {
    const where: Record<string, unknown> = {};
    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (organizationId) {
      where.organizationId = organizationId;
    }

    const [invoices, payments] = await Promise.all([
      prisma.invoice.findMany({
        where,
        select: {
          status: true,
          totalAmountUsd: true,
          amountPaidUsd: true,
          balanceDueUsd: true,
          dueDate: true,
        },
      }),
      prisma.payment.findMany({
        where: { ...where, status: 'COMPLETED' },
        select: { amountUsd: true, paymentMethod: true },
      }),
    ]);

    const now = new Date();
    let draftCount = 0;
    let issuedCount = 0;
    let partiallyPaidCount = 0;
    let paidCount = 0;
    let overdueCount = 0;
    let voidCount = 0;

    let totalBilledUsd = 0;
    let totalCollectedUsd = 0;
    let outstandingBalanceUsd = 0;
    let overdueBalanceUsd = 0;

    for (const inv of invoices) {
      if (inv.status === 'DRAFT') {
        draftCount += 1;
        continue;
      }
      if (inv.status === 'VOID' || inv.status === 'CANCELLED') {
        voidCount += 1;
        continue;
      }

      totalBilledUsd += inv.totalAmountUsd;
      totalCollectedUsd += inv.amountPaidUsd;
      outstandingBalanceUsd += inv.balanceDueUsd;

      const isPastDue = inv.balanceDueUsd > 0.005 && (inv.status === 'OVERDUE' || inv.dueDate < now);
      if (inv.status === 'PAID') {
        paidCount += 1;
      } else if (isPastDue) {
        overdueCount += 1;
        overdueBalanceUsd += inv.balanceDueUsd;
      } else if (inv.status === 'PARTIALLY_PAID') {
        partiallyPaidCount += 1;
      } else if (inv.status === 'ISSUED') {
        issuedCount += 1;
      }
    }

    const paymentsByMethod: Record<string, number> = {};
    for (const p of payments) {
      paymentsByMethod[p.paymentMethod] = round2((paymentsByMethod[p.paymentMethod] ?? 0) + p.amountUsd);
    }

    const billedRounded = round2(totalBilledUsd);
    const collectedRounded = round2(totalCollectedUsd);
    const collectionRatePercent =
      billedRounded > 0 ? Number(((collectedRounded / billedRounded) * 100).toFixed(1)) : 100;

    return {
      totalInvoices: invoices.length,
      draftCount,
      issuedCount,
      partiallyPaidCount,
      paidCount,
      overdueCount,
      voidCount,
      totalBilledUsd: billedRounded,
      totalCollectedUsd: collectedRounded,
      outstandingBalanceUsd: round2(outstandingBalanceUsd),
      overdueBalanceUsd: round2(overdueBalanceUsd),
      collectionRatePercent,
      paymentCount: payments.length,
      paymentsByMethod,
    };
  },

  // ---------------------------------------------------------------
  // Invoices
  // ---------------------------------------------------------------

  async listInvoices(query: InvoiceQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    if (query.status) where.status = query.status;
    if (query.customerId) where.customerId = query.customerId;
    if (query.contractId) where.contractId = query.contractId;

    if (query.overdueOnly) {
      where.balanceDueUsd = { gt: 0 };
      where.status = { in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] };
      where.dueDate = { lt: new Date() };
    }

    if (query.search) {
      where.OR = [
        { invoiceNumber: { contains: query.search, mode: 'insensitive' } },
        { notes: { contains: query.search, mode: 'insensitive' } },
        { customer: { name: { contains: query.search, mode: 'insensitive' } } },
        { customer: { customerNumber: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    return prisma.invoice.findMany({
      where,
      orderBy: [{ issueDate: 'desc' }, { createdAt: 'desc' }],
      include: INVOICE_INCLUDE,
    });
  },

  async getInvoiceById(id: string, caller: AuthenticatedUser) {
    const inv = await prisma.invoice.findUnique({
      where: { id },
      include: {
        ...INVOICE_INCLUDE,
        items: { orderBy: { createdAt: 'asc' } },
        payments: {
          orderBy: { paidAt: 'desc' },
          include: {
            recordedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
          },
        },
      },
    });

    if (!inv) throw AppError.notFound('Invoice not found');
    if (!caller.isSuperAdmin && inv.organizationId !== caller.organizationId) {
      throw AppError.notFound('Invoice not found');
    }

    return inv;
  },

  async createInvoice(input: CreateInvoiceInput, caller: AuthenticatedUser, context?: ClientContext) {
    const targetOrgId = caller.isSuperAdmin
      ? input.organizationId ?? caller.organizationId
      : caller.organizationId;

    if (!targetOrgId) {
      throw AppError.badRequest('An organizationId is required to create an invoice');
    }

    const customer = await prisma.customer.findUnique({ where: { id: input.customerId } });
    if (!customer || customer.organizationId !== targetOrgId) {
      throw AppError.notFound('Customer not found');
    }

    if (input.contractId) {
      const contract = await prisma.customerContract.findUnique({ where: { id: input.contractId } });
      if (!contract || contract.organizationId !== targetOrgId) {
        throw AppError.notFound('Customer contract not found');
      }
      if (contract.customerId !== input.customerId) {
        throw AppError.badRequest('Contract does not belong to the specified customer');
      }
    }

    const invoiceNumber =
      input.invoiceNumber ?? `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const duplicate = await prisma.invoice.findUnique({
      where: { organizationId_invoiceNumber: { organizationId: targetOrgId, invoiceNumber } },
    });
    if (duplicate) {
      throw AppError.conflict(`Invoice number ${invoiceNumber} already exists`);
    }

    const issueDate = input.issueDate ? parseDateValue(input.issueDate) : new Date();
    const dueDate = parseDateValue(input.dueDate);
    if (dueDate < issueDate) {
      throw AppError.badRequest('Invoice dueDate cannot be earlier than issueDate');
    }

    const { preparedItems, subtotalUsd, discountUsd, taxAmountUsd, totalAmountUsd } = computeInvoiceTotals(
      input.items,
      input.taxRatePercent,
      input.discountUsd
    );

    const created = await prisma.invoice.create({
      data: {
        organizationId: targetOrgId,
        invoiceNumber,
        customerId: input.customerId,
        contractId: input.contractId ?? null,
        status: input.status,
        billingPeriodStart: input.billingPeriodStart ? parseDateValue(input.billingPeriodStart) : null,
        billingPeriodEnd: input.billingPeriodEnd ? parseDateValue(input.billingPeriodEnd) : null,
        issueDate,
        dueDate,
        subtotalUsd,
        taxRatePercent: input.taxRatePercent,
        taxAmountUsd,
        discountUsd,
        totalAmountUsd,
        amountPaidUsd: 0,
        balanceDueUsd: totalAmountUsd,
        currency: input.currency,
        notes: input.notes,
        issuedById: caller.id,
        items: {
          create: preparedItems,
        },
      },
      include: {
        ...INVOICE_INCLUDE,
        items: true,
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: 'INVOICE_CREATED',
      entity: 'Invoice',
      entityId: created.id,
      details: {
        invoiceNumber: created.invoiceNumber,
        customerId: created.customerId,
        totalAmountUsd: created.totalAmountUsd,
        status: created.status,
      },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return created;
  },

  async generateFromContract(
    input: GenerateInvoiceFromContractInput,
    caller: AuthenticatedUser,
    context?: ClientContext
  ) {
    const contract = await prisma.customerContract.findUnique({
      where: { id: input.contractId },
      include: { servicePlan: true },
    });

    if (!contract) throw AppError.notFound('Customer contract not found');
    if (!caller.isSuperAdmin && contract.organizationId !== caller.organizationId) {
      throw AppError.notFound('Customer contract not found');
    }
    if (contract.status !== 'ACTIVE') {
      throw AppError.conflict(`Cannot generate an invoice for a ${contract.status} contract`);
    }

    const now = new Date();
    const defaultDue = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const dueDateStr = input.dueDate ?? defaultDue.toISOString();

    const baseItem: InvoiceLineItemInput = {
      description: `${contract.servicePlan?.name ?? contract.title} (${contract.billingCycle} Cycle)`,
      quantity: 1,
      unit: contract.billingCycle,
      unitPriceUsd: contract.cyclePriceUsd,
    };

    return this.createInvoice(
      {
        invoiceNumber: input.invoiceNumber,
        customerId: contract.customerId,
        contractId: contract.id,
        status: input.status,
        billingPeriodStart: input.billingPeriodStart,
        billingPeriodEnd: input.billingPeriodEnd,
        dueDate: dueDateStr,
        taxRatePercent: input.taxRatePercent,
        discountUsd: input.discountUsd,
        currency: contract.currency,
        notes: input.notes ?? `Generated from contract ${contract.contractNumber}`,
        items: [baseItem, ...(input.extraItems ?? [])],
        organizationId: contract.organizationId,
      },
      caller,
      context
    );
  },

  async issueInvoice(id: string, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedInvoice(id, caller);
    if (existing.status !== 'DRAFT') {
      throw AppError.conflict(`Only DRAFT invoices can be issued (current status: ${existing.status})`);
    }

    const nextStatus = existing.dueDate < new Date() ? 'OVERDUE' : 'ISSUED';
    const updated = await prisma.invoice.update({
      where: { id },
      data: {
        status: nextStatus,
        issueDate: new Date(),
        issuedById: caller.id,
      },
      include: INVOICE_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'INVOICE_ISSUED',
      entity: 'Invoice',
      entityId: id,
      details: { invoiceNumber: existing.invoiceNumber, status: nextStatus },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async voidInvoice(id: string, input: VoidInvoiceInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedInvoice(id, caller);
    if (existing.status === 'VOID' || existing.status === 'CANCELLED') {
      throw AppError.conflict(`Invoice is already ${existing.status}`);
    }
    if (existing.amountPaidUsd > 0) {
      throw AppError.conflict(
        'Cannot void an invoice that has recorded payments. Refund all completed payments first.'
      );
    }

    const updated = await prisma.invoice.update({
      where: { id },
      data: {
        status: 'VOID',
        balanceDueUsd: 0,
        voidReason: input.reason,
      },
      include: INVOICE_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'INVOICE_VOIDED',
      entity: 'Invoice',
      entityId: id,
      details: { invoiceNumber: existing.invoiceNumber, reason: input.reason },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async deleteInvoice(id: string, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedInvoice(id, caller);
    if (!['DRAFT', 'VOID', 'CANCELLED'].includes(existing.status)) {
      throw AppError.conflict('Only DRAFT, VOID, or CANCELLED invoices can be deleted');
    }

    const paymentCount = await prisma.payment.count({ where: { invoiceId: id } });
    if (paymentCount > 0) {
      throw AppError.conflict('Cannot delete an invoice that has payment history records');
    }

    await prisma.invoice.delete({ where: { id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'INVOICE_DELETED',
      entity: 'Invoice',
      entityId: id,
      details: { invoiceNumber: existing.invoiceNumber },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },

  // ---------------------------------------------------------------
  // Payments & Receipts
  // ---------------------------------------------------------------

  async listPayments(query: PaymentQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    if (query.invoiceId) where.invoiceId = query.invoiceId;
    if (query.customerId) where.customerId = query.customerId;
    if (query.paymentMethod) where.paymentMethod = query.paymentMethod;
    if (query.status) where.status = query.status;

    if (query.search) {
      where.OR = [
        { receiptNumber: { contains: query.search, mode: 'insensitive' } },
        { referenceNumber: { contains: query.search, mode: 'insensitive' } },
        { customer: { name: { contains: query.search, mode: 'insensitive' } } },
        { invoice: { invoiceNumber: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    return prisma.payment.findMany({
      where,
      orderBy: [{ paidAt: 'desc' }, { createdAt: 'desc' }],
      include: PAYMENT_INCLUDE,
    });
  },

  async recordPayment(input: RecordPaymentInput, caller: AuthenticatedUser, context?: ClientContext) {
    const invoice = await findScopedInvoice(input.invoiceId, caller);

    if (invoice.status === 'DRAFT' || invoice.status === 'VOID' || invoice.status === 'CANCELLED') {
      throw AppError.conflict(`Cannot record payment against a ${invoice.status} invoice`);
    }
    if (invoice.status === 'PAID' || invoice.balanceDueUsd <= 0.005) {
      throw AppError.conflict('Invoice is already fully paid');
    }
    if (input.amountUsd > invoice.balanceDueUsd + 0.005) {
      throw AppError.conflict(
        `Payment amount ($${input.amountUsd.toFixed(2)}) exceeds remaining balance ($${invoice.balanceDueUsd.toFixed(2)})`
      );
    }

    const receiptNumber =
      input.receiptNumber ?? `RCP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const duplicate = await prisma.payment.findUnique({
      where: { organizationId_receiptNumber: { organizationId: invoice.organizationId, receiptNumber } },
    });
    if (duplicate) {
      throw AppError.conflict(`Receipt number ${receiptNumber} already exists`);
    }

    const paidAt = input.paidAt ? parseDateValue(input.paidAt) : new Date();
    const newAmountPaid = round2(invoice.amountPaidUsd + input.amountUsd);
    const newBalanceDue = round2(Math.max(0, invoice.totalAmountUsd - newAmountPaid));
    const isNowPaid = newBalanceDue <= 0.005;
    const nextInvoiceStatus = isNowPaid ? 'PAID' : 'PARTIALLY_PAID';

    const payment = await prisma.$transaction(async (tx) => {
      const createdPayment = await tx.payment.create({
        data: {
          organizationId: invoice.organizationId,
          receiptNumber,
          invoiceId: invoice.id,
          customerId: invoice.customerId,
          amountUsd: round2(input.amountUsd),
          currency: invoice.currency,
          paymentMethod: input.paymentMethod,
          status: 'COMPLETED',
          referenceNumber: input.referenceNumber || null,
          paidAt,
          recordedById: caller.id,
          notes: input.notes,
        },
        include: PAYMENT_INCLUDE,
      });

      await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          amountPaidUsd: newAmountPaid,
          balanceDueUsd: isNowPaid ? 0 : newBalanceDue,
          status: nextInvoiceStatus,
          paidAt: isNowPaid ? paidAt : null,
        },
      });

      return createdPayment;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: invoice.organizationId,
      action: 'PAYMENT_RECORDED',
      entity: 'Payment',
      entityId: payment.id,
      details: {
        receiptNumber: payment.receiptNumber,
        invoiceNumber: invoice.invoiceNumber,
        amountUsd: payment.amountUsd,
        paymentMethod: payment.paymentMethod,
        nextInvoiceStatus,
      },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return payment;
  },

  async refundPayment(id: string, input: RefundPaymentInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedPayment(id, caller);
    if (existing.status === 'REFUNDED') {
      throw AppError.conflict('Payment has already been refunded');
    }

    const invoice = await prisma.invoice.findUnique({ where: { id: existing.invoiceId } });
    if (!invoice) throw AppError.notFound('Linked invoice not found');

    const newAmountPaid = round2(Math.max(0, invoice.amountPaidUsd - existing.amountUsd));
    const newBalanceDue = round2(Math.max(0, invoice.totalAmountUsd - newAmountPaid));
    const isPastDue = invoice.dueDate < new Date();
    const restoredStatus =
      newAmountPaid > 0 ? 'PARTIALLY_PAID' : isPastDue ? 'OVERDUE' : 'ISSUED';

    const updated = await prisma.$transaction(async (tx) => {
      const refunded = await tx.payment.update({
        where: { id },
        data: {
          status: 'REFUNDED',
          notes: input.reason
            ? `${existing.notes ? `${existing.notes} | ` : ''}Refunded: ${input.reason}`
            : existing.notes,
        },
        include: PAYMENT_INCLUDE,
      });

      await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          amountPaidUsd: newAmountPaid,
          balanceDueUsd: newBalanceDue,
          status: restoredStatus,
          paidAt: null,
        },
      });

      return refunded;
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'PAYMENT_REFUNDED',
      entity: 'Payment',
      entityId: id,
      details: {
        receiptNumber: existing.receiptNumber,
        amountUsd: existing.amountUsd,
        restoredInvoiceStatus: restoredStatus,
        reason: input.reason,
      },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  // ---------------------------------------------------------------
  // Customer Financial Statement
  // ---------------------------------------------------------------

  async getCustomerStatement(customerId: string, caller: AuthenticatedUser) {
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      select: {
        id: true,
        organizationId: true,
        customerNumber: true,
        name: true,
        type: true,
        email: true,
        phone: true,
      },
    });

    if (!customer) throw AppError.notFound('Customer not found');
    if (!caller.isSuperAdmin && customer.organizationId !== caller.organizationId) {
      throw AppError.notFound('Customer not found');
    }

    const [invoices, payments] = await Promise.all([
      prisma.invoice.findMany({
        where: { customerId, organizationId: customer.organizationId },
        orderBy: { issueDate: 'desc' },
        include: { items: true },
      }),
      prisma.payment.findMany({
        where: { customerId, organizationId: customer.organizationId },
        orderBy: { paidAt: 'desc' },
        include: { invoice: { select: { invoiceNumber: true } } },
      }),
    ]);

    const now = new Date();
    let totalInvoicedUsd = 0;
    let totalPaidUsd = 0;
    let outstandingBalanceUsd = 0;
    let overdueBalanceUsd = 0;

    for (const inv of invoices) {
      if (inv.status === 'DRAFT' || inv.status === 'VOID' || inv.status === 'CANCELLED') continue;
      totalInvoicedUsd += inv.totalAmountUsd;
      totalPaidUsd += inv.amountPaidUsd;
      outstandingBalanceUsd += inv.balanceDueUsd;
      if (inv.balanceDueUsd > 0.005 && (inv.status === 'OVERDUE' || inv.dueDate < now)) {
        overdueBalanceUsd += inv.balanceDueUsd;
      }
    }

    return {
      customer,
      totals: {
        totalInvoicedUsd: round2(totalInvoicedUsd),
        totalPaidUsd: round2(totalPaidUsd),
        outstandingBalanceUsd: round2(outstandingBalanceUsd),
        overdueBalanceUsd: round2(overdueBalanceUsd),
      },
      invoices,
      payments,
    };
  },
};
