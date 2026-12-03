import { apiClient } from './apiClient';

export type InvoiceStatus =
  | 'DRAFT'
  | 'ISSUED'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'OVERDUE'
  | 'VOID'
  | 'CANCELLED';

export type PaymentMethod =
  | 'CASH'
  | 'BANK_TRANSFER'
  | 'MOBILE_MONEY'
  | 'CREDIT_CARD'
  | 'CHEQUE'
  | 'ONLINE_PORTAL';

export type PaymentStatus = 'COMPLETED' | 'PENDING' | 'FAILED' | 'REFUNDED';

export interface InvoiceItem {
  id: string;
  invoiceId: string;
  description: string;
  quantity: number;
  unit: string;
  unitPriceUsd: number;
  lineTotalUsd: number;
  createdAt: string;
}

export interface Payment {
  id: string;
  organizationId: string;
  receiptNumber: string;
  invoiceId: string;
  customerId: string;
  amountUsd: number;
  currency: string;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  referenceNumber?: string | null;
  paidAt: string;
  notes?: string | null;
  invoice?: { id: string; invoiceNumber: string; totalAmountUsd: number; status: InvoiceStatus } | null;
  customer?: { id: string; customerNumber: string; name: string } | null;
  recordedBy?: { id: string; firstName: string; lastName: string; email: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface Invoice {
  id: string;
  organizationId: string;
  invoiceNumber: string;
  customerId: string;
  contractId?: string | null;
  status: InvoiceStatus;
  billingPeriodStart?: string | null;
  billingPeriodEnd?: string | null;
  issueDate: string;
  dueDate: string;
  subtotalUsd: number;
  taxRatePercent: number;
  taxAmountUsd: number;
  discountUsd: number;
  totalAmountUsd: number;
  amountPaidUsd: number;
  balanceDueUsd: number;
  currency: string;
  paidAt?: string | null;
  voidReason?: string | null;
  notes?: string | null;
  customer?: {
    id: string;
    customerNumber: string;
    name: string;
    type: string;
    email?: string | null;
    phone: string;
  } | null;
  contract?: {
    id: string;
    contractNumber: string;
    title: string;
    billingCycle: string;
  } | null;
  issuedBy?: { id: string; firstName: string; lastName: string; email: string } | null;
  items?: InvoiceItem[];
  payments?: Payment[];
  _count?: { items: number; payments: number };
  createdAt: string;
  updatedAt: string;
}

export interface BillingSummary {
  totalInvoices: number;
  draftCount: number;
  issuedCount: number;
  partiallyPaidCount: number;
  paidCount: number;
  overdueCount: number;
  voidCount: number;
  totalBilledUsd: number;
  totalCollectedUsd: number;
  outstandingBalanceUsd: number;
  overdueBalanceUsd: number;
  collectionRatePercent: number;
  paymentCount: number;
  paymentsByMethod: Record<string, number>;
}

export const billingService = {
  async getSummary() {
    return apiClient.get<BillingSummary>('/billing/summary');
  },

  async getInvoices(query?: { search?: string; status?: string; overdueOnly?: string }) {
    return apiClient.get<Invoice[]>('/billing/invoices', {
      query: query as Record<string, string | number>,
    });
  },

  async getInvoice(id: string) {
    const res = await apiClient.get<Invoice>(`/billing/invoices/${id}`);
    return res.data;
  },

  async createInvoice(payload: {
    invoiceNumber?: string;
    customerId: string;
    contractId?: string | null;
    status?: 'DRAFT' | 'ISSUED';
    dueDate: string;
    taxRatePercent?: number;
    discountUsd?: number;
    notes?: string;
    items: Array<{
      description: string;
      quantity: number;
      unit: string;
      unitPriceUsd: number;
    }>;
  }) {
    const res = await apiClient.post<Invoice>('/billing/invoices', payload);
    return res.data;
  },

  async generateFromContract(payload: {
    contractId: string;
    status?: 'DRAFT' | 'ISSUED';
    dueDate?: string;
    taxRatePercent?: number;
    discountUsd?: number;
    notes?: string;
  }) {
    const res = await apiClient.post<Invoice>('/billing/invoices/generate-from-contract', payload);
    return res.data;
  },

  async issueInvoice(id: string) {
    const res = await apiClient.post<Invoice>(`/billing/invoices/${id}/issue`, {});
    return res.data;
  },

  async voidInvoice(id: string, reason: string) {
    const res = await apiClient.post<Invoice>(`/billing/invoices/${id}/void`, { reason });
    return res.data;
  },

  async getPayments(query?: { search?: string; paymentMethod?: string; status?: string }) {
    return apiClient.get<Payment[]>('/billing/payments', {
      query: query as Record<string, string | number>,
    });
  },

  async recordPayment(payload: {
    invoiceId: string;
    amountUsd: number;
    paymentMethod: PaymentMethod;
    referenceNumber?: string;
    notes?: string;
  }) {
    const res = await apiClient.post<Payment>('/billing/payments', payload);
    return res.data;
  },

  async refundPayment(id: string, reason?: string) {
    const res = await apiClient.post<Payment>(`/billing/payments/${id}/refund`, { reason });
    return res.data;
  },
};
