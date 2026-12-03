import { useState, useEffect, useMemo, useCallback, type FormEvent } from 'react';
import {
  Receipt,
  Plus,
  Search,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  FileText,
  Send,
  Ban,
  RotateCcw,
  Eye,
  X,
  AlertCircle,
  Calendar,
  Sparkles,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  billingService,
  type Invoice,
  type Payment,
  type BillingSummary,
  type InvoiceStatus,
  type PaymentMethod,
  type PaymentStatus,
} from '@/services/billing.service';
import { customerService, type Customer } from '@/services/customer.service';
import { contractService, type CustomerContract } from '@/services/contract.service';

const INVOICE_STATUS_STYLES: Record<InvoiceStatus, string> = {
  DRAFT: 'bg-slate-700/40 text-slate-300 border-slate-600',
  ISSUED: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  PARTIALLY_PAID: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  PAID: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  OVERDUE: 'bg-rose-500/20 text-rose-400 border-rose-500/40',
  VOID: 'bg-slate-800 text-slate-500 border-slate-700',
  CANCELLED: 'bg-slate-800 text-slate-500 border-slate-700',
};

const PAYMENT_STATUS_STYLES: Record<PaymentStatus, string> = {
  COMPLETED: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  PENDING: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  FAILED: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  REFUNDED: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
};

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank Transfer',
  MOBILE_MONEY: 'Mobile Money',
  CREDIT_CARD: 'Credit Card',
  CHEQUE: 'Cheque',
  ONLINE_PORTAL: 'Online Portal',
};

function formatMoney(amount: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function BillingPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('billing:manage');

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [activeContracts, setActiveContracts] = useState<CustomerContract[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Navigation & Filters
  const [activeTab, setActiveTab] = useState<'invoices' | 'payments'>('invoices');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Modals
  const [isCreateInvoiceOpen, setIsCreateInvoiceOpen] = useState(false);
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState<Invoice | null>(null);
  const [voidTarget, setVoidTarget] = useState<Invoice | null>(null);
  const [detailInvoice, setDetailInvoice] = useState<Invoice | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Create Custom Invoice Form State
  const [invCustomerId, setInvCustomerId] = useState('');
  const [invStatus, setInvStatus] = useState<'ISSUED' | 'DRAFT'>('ISSUED');
  const [invDueDate, setInvDueDate] = useState(() => {
    const d = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [invTaxRate, setInvTaxRate] = useState('16');
  const [invDiscount, setInvDiscount] = useState('0');
  const [invItemDesc, setInvItemDesc] = useState('');
  const [invItemQty, setInvItemQty] = useState('1');
  const [invItemUnit, setInvItemUnit] = useState('SERVICE');
  const [invItemPrice, setInvItemPrice] = useState('');
  const [invNotes, setInvNotes] = useState('');

  // Generate From Contract Form State
  const [genContractId, setGenContractId] = useState('');
  const [genTaxRate, setGenTaxRate] = useState('16');
  const [genDueDate, setGenDueDate] = useState(() => {
    const d = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [genNotes, setGenNotes] = useState('');

  // Record Payment Form State
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');

  // Void Invoice Form State
  const [voidReason, setVoidReason] = useState('');

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [invRes, payRes, sumRes] = await Promise.all([
        billingService.getInvoices(),
        billingService.getPayments(),
        billingService.getSummary(),
      ]);
      setInvoices(invRes.data ?? []);
      setPayments(payRes.data ?? []);
      setSummary(sumRes.data ?? null);

      try {
        const custRes = await customerService.getCustomers({ pageSize: 100 });
        setCustomers(custRes.data?.items ?? []);
      } catch {
        setCustomers([]);
      }

      try {
        const ctrRes = await contractService.getContracts({ status: 'ACTIVE' });
        setActiveContracts(ctrRes.data ?? []);
      } catch {
        setActiveContracts([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load billing & payment records');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        (inv.customer?.name.toLowerCase().includes(q) ?? false) ||
        (inv.contract?.contractNumber.toLowerCase().includes(q) ?? false) ||
        (inv.notes?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [invoices, search, statusFilter]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return payments;
    return payments.filter(
      (p) =>
        p.receiptNumber.toLowerCase().includes(q) ||
        (p.referenceNumber?.toLowerCase().includes(q) ?? false) ||
        (p.customer?.name.toLowerCase().includes(q) ?? false) ||
        (p.invoice?.invoiceNumber.toLowerCase().includes(q) ?? false)
    );
  }, [payments, search]);

  const previewCustomTotal = useMemo(() => {
    const sub = (Number(invItemQty) || 0) * (Number(invItemPrice) || 0);
    const disc = Math.min(Number(invDiscount) || 0, sub);
    const taxable = Math.max(0, sub - disc);
    const tax = taxable * ((Number(invTaxRate) || 0) / 100);
    return Number((taxable + tax).toFixed(2));
  }, [invItemQty, invItemPrice, invDiscount, invTaxRate]);

  const handleCreateInvoice = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!invCustomerId) {
      setFormError('Please select a customer');
      return;
    }
    setIsSubmitting(true);
    try {
      await billingService.createInvoice({
        customerId: invCustomerId,
        status: invStatus,
        dueDate: invDueDate,
        taxRatePercent: Number(invTaxRate) || 0,
        discountUsd: Number(invDiscount) || 0,
        notes: invNotes.trim() || undefined,
        items: [
          {
            description: invItemDesc.trim(),
            quantity: Number(invItemQty) || 1,
            unit: invItemUnit.trim() || 'SERVICE',
            unitPriceUsd: Number(invItemPrice) || 0,
          },
        ],
      });
      setIsCreateInvoiceOpen(false);
      setInvItemDesc('');
      setInvItemPrice('');
      setInvNotes('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create invoice');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGenerateFromContract = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!genContractId) {
      setFormError('Please select an active contract');
      return;
    }
    setIsSubmitting(true);
    try {
      await billingService.generateFromContract({
        contractId: genContractId,
        status: 'ISSUED',
        dueDate: genDueDate,
        taxRatePercent: Number(genTaxRate) || 0,
        notes: genNotes.trim() || undefined,
      });
      setIsGenerateOpen(false);
      setGenContractId('');
      setGenNotes('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to generate invoice from contract');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleIssueInvoice = async (invoice: Invoice) => {
    setActionError(null);
    try {
      await billingService.issueInvoice(invoice.id);
      await loadData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to issue invoice');
    }
  };

  const handleRecordPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!paymentTarget) return;
    setFormError(null);
    setIsSubmitting(true);
    try {
      await billingService.recordPayment({
        invoiceId: paymentTarget.id,
        amountUsd: Number(payAmount),
        paymentMethod: payMethod,
        referenceNumber: payRef.trim() || undefined,
        notes: payNotes.trim() || undefined,
      });
      setPaymentTarget(null);
      setPayRef('');
      setPayNotes('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to record payment');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVoidInvoice = async (e: FormEvent) => {
    e.preventDefault();
    if (!voidTarget) return;
    setFormError(null);
    setIsSubmitting(true);
    try {
      await billingService.voidInvoice(voidTarget.id, voidReason.trim());
      setVoidTarget(null);
      setVoidReason('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to void invoice');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRefundPayment = async (payment: Payment) => {
    setActionError(null);
    try {
      await billingService.refundPayment(payment.id, 'Refund processed by finance officer');
      await loadData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to refund payment');
    }
  };

  const handleOpenDetail = async (invoice: Invoice) => {
    try {
      const detailed = await billingService.getInvoice(invoice.id);
      setDetailInvoice(detailed);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to load invoice details');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50 flex items-center gap-2">
            <Receipt className="h-6 w-6 text-emerald-400" />
            Billing & Payments
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Issue invoices, generate recurring contract bills, record payment receipts, and monitor outstanding receivables.
          </p>
        </div>

        {canManage && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setFormError(null);
                setIsGenerateOpen(true);
              }}
              className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
            >
              <Sparkles className="h-4 w-4 mr-2 text-sky-400" />
              Bill from Contract
            </Button>
            <Button
              onClick={() => {
                setFormError(null);
                setIsCreateInvoiceOpen(true);
              }}
              className="bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              <Plus className="h-4 w-4 mr-2" />
              Create Invoice
            </Button>
          </div>
        )}
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error loading billing data</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {actionError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Action blocked</AlertTitle>
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-slate-900/70 border-slate-800">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-slate-400">Total Collected</CardTitle>
            <DollarSign className="h-4 w-4 text-emerald-400" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-28" />
            ) : (
              <>
                <div className="text-2xl font-bold text-emerald-400">
                  {formatMoney(summary?.totalCollectedUsd ?? 0)}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {summary?.collectionRatePercent ?? 0}% collection rate ({summary?.paymentCount ?? 0} receipts)
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="bg-slate-900/70 border-slate-800">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-slate-400">Outstanding Balance</CardTitle>
            <FileText className="h-4 w-4 text-sky-400" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-28" />
            ) : (
              <>
                <div className="text-2xl font-bold text-slate-50">
                  {formatMoney(summary?.outstandingBalanceUsd ?? 0)}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Total billed: {formatMoney(summary?.totalBilledUsd ?? 0)}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="bg-slate-900/70 border-slate-800">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-slate-400">Overdue Receivables</CardTitle>
            <AlertTriangle
              className={`h-4 w-4 ${(summary?.overdueBalanceUsd ?? 0) > 0 ? 'text-rose-400' : 'text-slate-500'}`}
            />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-28" />
            ) : (
              <>
                <div
                  className={`text-2xl font-bold ${
                    (summary?.overdueBalanceUsd ?? 0) > 0 ? 'text-rose-400' : 'text-slate-50'
                  }`}
                >
                  {formatMoney(summary?.overdueBalanceUsd ?? 0)}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {summary?.overdueCount ?? 0} overdue invoice(s)
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="bg-slate-900/70 border-slate-800">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-slate-400">Paid Invoices</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <>
                <div className="text-2xl font-bold text-slate-50">
                  {summary?.paidCount ?? 0} / {summary?.totalInvoices ?? 0}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {summary?.partiallyPaidCount ?? 0} partial · {summary?.draftCount ?? 0} draft
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="inline-flex rounded-lg border border-slate-800 bg-slate-900/80 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('invoices')}
            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
              activeTab === 'invoices'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Invoices ({invoices.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('payments')}
            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
              activeTab === 'payments'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Payment Receipts ({payments.length})
          </button>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              activeTab === 'invoices' ? 'Search invoice # or customer...' : 'Search receipt # or reference...'
            }
            className="pl-9 bg-slate-900 border-slate-800 text-slate-100"
          />
        </div>
      </div>

      {/* Invoices Tab */}
      {activeTab === 'invoices' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(['ALL', 'ISSUED', 'PARTIALLY_PAID', 'OVERDUE', 'PAID', 'DRAFT', 'VOID'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                    statusFilter === st
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {st === 'ALL' ? 'All Invoices' : st.replace('_', ' ')}
                </button>
              )
            )}
          </div>

          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
          ) : filteredInvoices.length === 0 ? (
            <Card className="bg-slate-900/50 border-slate-800">
              <CardContent className="py-12 text-center text-slate-400">
                No invoices match your current filters.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {filteredInvoices.map((inv) => {
                const canAcceptPayment =
                  canManage &&
                  inv.balanceDueUsd > 0.005 &&
                  !['DRAFT', 'VOID', 'CANCELLED', 'PAID'].includes(inv.status);

                return (
                  <Card key={inv.id} className="bg-slate-900/70 border-slate-800">
                    <CardContent className="p-5">
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="space-y-2 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                              {inv.invoiceNumber}
                            </span>
                            <Badge variant="outline" className={INVOICE_STATUS_STYLES[inv.status]}>
                              {inv.status.replace('_', ' ')}
                            </Badge>
                            {inv.contract && (
                              <span className="font-mono text-xs text-sky-400">
                                {inv.contract.contractNumber}
                              </span>
                            )}
                          </div>

                          <div className="text-base font-semibold text-slate-100">
                            {inv.customer?.name ?? 'Unknown Customer'}{' '}
                            <span className="text-xs font-normal text-slate-400">
                              ({inv.customer?.customerNumber})
                            </span>
                          </div>

                          {inv.notes && <p className="text-xs text-slate-400">{inv.notes}</p>}

                          <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-400">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5 text-slate-500" />
                              Issued: {inv.issueDate.slice(0, 10)} · Due: {inv.dueDate.slice(0, 10)}
                            </span>
                            <span>
                              Items: <strong className="text-slate-200">{inv._count?.items ?? 0}</strong>
                            </span>
                            <span>
                              Payments: <strong className="text-slate-200">{inv._count?.payments ?? 0}</strong>
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3">
                          <div className="text-left lg:text-right">
                            <div className="text-lg font-bold text-slate-50">
                              {formatMoney(inv.totalAmountUsd, inv.currency)}
                            </div>
                            <div className="text-xs text-slate-400">
                              Paid: <span className="text-emerald-400">{formatMoney(inv.amountPaidUsd, inv.currency)}</span> ·
                              Balance:{' '}
                              <span className={inv.balanceDueUsd > 0 ? 'text-amber-400 font-semibold' : 'text-slate-400'}>
                                {formatMoney(inv.balanceDueUsd, inv.currency)}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void handleOpenDetail(inv)}
                              className="border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-800"
                            >
                              <Eye className="h-3.5 w-3.5 mr-1" />
                              Details
                            </Button>

                            {canManage && inv.status === 'DRAFT' && (
                              <Button
                                size="sm"
                                onClick={() => void handleIssueInvoice(inv)}
                                className="bg-sky-600 hover:bg-sky-500 text-white"
                              >
                                <Send className="h-3.5 w-3.5 mr-1" />
                                Issue
                              </Button>
                            )}

                            {canAcceptPayment && (
                              <Button
                                size="sm"
                                onClick={() => {
                                  setFormError(null);
                                  setPayAmount(String(inv.balanceDueUsd));
                                  setPayMethod('BANK_TRANSFER');
                                  setPayRef('');
                                  setPayNotes('');
                                  setPaymentTarget(inv);
                                }}
                                className="bg-emerald-600 hover:bg-emerald-500 text-white"
                              >
                                <CreditCard className="h-3.5 w-3.5 mr-1" />
                                Record Payment
                              </Button>
                            )}

                            {canManage &&
                              inv.amountPaidUsd === 0 &&
                              !['VOID', 'CANCELLED', 'PAID'].includes(inv.status) && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setFormError(null);
                                    setVoidReason('');
                                    setVoidTarget(inv);
                                  }}
                                  className="border-rose-500/40 text-rose-300 hover:bg-rose-500/10"
                                >
                                  <Ban className="h-3.5 w-3.5 mr-1" />
                                  Void
                                </Button>
                              )}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Payments Tab */}
      {activeTab === 'payments' && (
        <div className="space-y-3">
          {isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : filteredPayments.length === 0 ? (
            <Card className="bg-slate-900/50 border-slate-800">
              <CardContent className="py-12 text-center text-slate-400">
                No payment receipts recorded yet.
              </CardContent>
            </Card>
          ) : (
            filteredPayments.map((payment) => (
              <Card key={payment.id} className="bg-slate-900/70 border-slate-800">
                <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                        {payment.receiptNumber}
                      </span>
                      <Badge variant="outline" className={PAYMENT_STATUS_STYLES[payment.status]}>
                        {payment.status}
                      </Badge>
                      <Badge variant="outline" className="bg-slate-800 text-slate-300 border-slate-700">
                        {PAYMENT_METHOD_LABELS[payment.paymentMethod]}
                      </Badge>
                    </div>
                    <div className="text-sm font-semibold text-slate-100">
                      {payment.customer?.name ?? 'Customer'} · Invoice{' '}
                      <span className="font-mono text-sky-400">{payment.invoice?.invoiceNumber}</span>
                    </div>
                    <div className="text-xs text-slate-400 flex flex-wrap gap-x-4">
                      <span>Paid: {payment.paidAt.slice(0, 10)}</span>
                      {payment.referenceNumber && <span>Ref: {payment.referenceNumber}</span>}
                      {payment.notes && <span>{payment.notes}</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="text-lg font-bold text-emerald-400">
                        {formatMoney(payment.amountUsd, payment.currency)}
                      </div>
                    </div>
                    {canManage && payment.status === 'COMPLETED' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleRefundPayment(payment)}
                        className="border-purple-500/40 text-purple-300 hover:bg-purple-500/10"
                      >
                        <RotateCcw className="h-3.5 w-3.5 mr-1" />
                        Refund
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Create Custom Invoice Modal */}
      {isCreateInvoiceOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <Card className="w-full max-w-lg bg-slate-900 border-slate-700 max-h-[90vh] overflow-y-auto">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-slate-100">Create Invoice</CardTitle>
                <CardDescription>Issue a custom invoice for waste haulage or ad-hoc services.</CardDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsCreateInvoiceOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => void handleCreateInvoice(e)} className="space-y-4">
                {formError && (
                  <Alert variant="destructive">
                    <AlertDescription>{formError}</AlertDescription>
                  </Alert>
                )}

                <div>
                  <Label htmlFor="inv-customer">Customer *</Label>
                  <select
                    id="inv-customer"
                    required
                    value={invCustomerId}
                    onChange={(e) => setInvCustomerId(e.target.value)}
                    className="w-full h-9 rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 mt-1"
                  >
                    <option value="">Select customer...</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.customerNumber})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <Label htmlFor="inv-item-desc">Line Item Description *</Label>
                  <Input
                    id="inv-item-desc"
                    required
                    value={invItemDesc}
                    onChange={(e) => setInvItemDesc(e.target.value)}
                    placeholder="Bulk commercial construction waste haulage"
                    className="bg-slate-950 border-slate-700 mt-1"
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <Label htmlFor="inv-item-qty">Quantity *</Label>
                    <Input
                      id="inv-item-qty"
                      type="number"
                      step="0.01"
                      min={0.01}
                      required
                      value={invItemQty}
                      onChange={(e) => setInvItemQty(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="inv-item-unit">Unit</Label>
                    <Input
                      id="inv-item-unit"
                      value={invItemUnit}
                      onChange={(e) => setInvItemUnit(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="inv-item-price">Unit Price (USD) *</Label>
                    <Input
                      id="inv-item-price"
                      type="number"
                      step="0.01"
                      min={0}
                      required
                      value={invItemPrice}
                      onChange={(e) => setInvItemPrice(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <Label htmlFor="inv-tax">Tax (%)</Label>
                    <Input
                      id="inv-tax"
                      type="number"
                      step="0.1"
                      min={0}
                      max={100}
                      value={invTaxRate}
                      onChange={(e) => setInvTaxRate(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="inv-discount">Discount ($)</Label>
                    <Input
                      id="inv-discount"
                      type="number"
                      step="0.01"
                      min={0}
                      value={invDiscount}
                      onChange={(e) => setInvDiscount(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="inv-status">Status</Label>
                    <select
                      id="inv-status"
                      value={invStatus}
                      onChange={(e) => setInvStatus(e.target.value as 'ISSUED' | 'DRAFT')}
                      className="w-full h-9 rounded-md border border-slate-700 bg-slate-950 px-2 text-sm text-slate-100 mt-1"
                    >
                      <option value="ISSUED">Issued</option>
                      <option value="DRAFT">Draft</option>
                    </select>
                  </div>
                </div>

                <div>
                  <Label htmlFor="inv-due">Due Date *</Label>
                  <Input
                    id="inv-due"
                    type="date"
                    required
                    value={invDueDate}
                    onChange={(e) => setInvDueDate(e.target.value)}
                    className="bg-slate-950 border-slate-700 mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="inv-notes">Notes</Label>
                  <Input
                    id="inv-notes"
                    value={invNotes}
                    onChange={(e) => setInvNotes(e.target.value)}
                    placeholder="Payment terms: Net 14 days"
                    className="bg-slate-950 border-slate-700 mt-1"
                  />
                </div>

                <div className="rounded-md bg-slate-950 border border-slate-800 p-3 flex items-center justify-between text-sm">
                  <span className="text-slate-400">Calculated Total (incl. tax & discount)</span>
                  <span className="font-bold text-emerald-400">{formatMoney(previewCustomTotal)}</span>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setIsCreateInvoiceOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    {isSubmitting ? 'Saving...' : 'Save Invoice'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Generate Invoice From Contract Modal */}
      {isGenerateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <Card className="w-full max-w-md bg-slate-900 border-slate-700">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-slate-100">Bill Active Contract</CardTitle>
                <CardDescription>Auto-generate an invoice using contracted recurring pricing.</CardDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsGenerateOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => void handleGenerateFromContract(e)} className="space-y-4">
                {formError && (
                  <Alert variant="destructive">
                    <AlertDescription>{formError}</AlertDescription>
                  </Alert>
                )}

                <div>
                  <Label htmlFor="gen-contract">Active Contract *</Label>
                  <select
                    id="gen-contract"
                    required
                    value={genContractId}
                    onChange={(e) => setGenContractId(e.target.value)}
                    className="w-full h-9 rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 mt-1"
                  >
                    <option value="">Select active contract...</option>
                    {activeContracts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.contractNumber} — {c.customer?.name} ({formatMoney(c.cyclePriceUsd)}/{c.billingCycle})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="gen-tax">Tax Rate (%)</Label>
                    <Input
                      id="gen-tax"
                      type="number"
                      step="0.1"
                      min={0}
                      value={genTaxRate}
                      onChange={(e) => setGenTaxRate(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="gen-due">Due Date *</Label>
                    <Input
                      id="gen-due"
                      type="date"
                      required
                      value={genDueDate}
                      onChange={(e) => setGenDueDate(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="gen-notes">Billing Notes</Label>
                  <Input
                    id="gen-notes"
                    value={genNotes}
                    onChange={(e) => setGenNotes(e.target.value)}
                    placeholder="December 2026 recurring billing cycle"
                    className="bg-slate-950 border-slate-700 mt-1"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setIsGenerateOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-sky-600 hover:bg-sky-500 text-white"
                  >
                    {isSubmitting ? 'Generating...' : 'Generate Invoice'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Record Payment Modal */}
      {paymentTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <Card className="w-full max-w-md bg-slate-900 border-slate-700">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-slate-100">Record Payment</CardTitle>
                <CardDescription>
                  {paymentTarget.invoiceNumber} — Balance Due:{' '}
                  {formatMoney(paymentTarget.balanceDueUsd, paymentTarget.currency)}
                </CardDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setPaymentTarget(null)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => void handleRecordPayment(e)} className="space-y-4">
                {formError && (
                  <Alert variant="destructive">
                    <AlertDescription>{formError}</AlertDescription>
                  </Alert>
                )}

                <div>
                  <Label htmlFor="pay-amount">Payment Amount (USD) *</Label>
                  <Input
                    id="pay-amount"
                    type="number"
                    step="0.01"
                    min={0.01}
                    max={paymentTarget.balanceDueUsd}
                    required
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="bg-slate-950 border-slate-700 mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="pay-method">Payment Method</Label>
                  <select
                    id="pay-method"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="w-full h-9 rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 mt-1"
                  >
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="MOBILE_MONEY">Mobile Money</option>
                    <option value="CASH">Cash</option>
                    <option value="CREDIT_CARD">Credit Card</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="ONLINE_PORTAL">Online Portal</option>
                  </select>
                </div>

                <div>
                  <Label htmlFor="pay-ref">Transaction Reference</Label>
                  <Input
                    id="pay-ref"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="MPESA-XYZ123 / EFT-88912"
                    className="bg-slate-950 border-slate-700 mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="pay-notes">Receipt Notes</Label>
                  <Input
                    id="pay-notes"
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    placeholder="Verified by accounts desk"
                    className="bg-slate-950 border-slate-700 mt-1"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setPaymentTarget(null)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    {isSubmitting ? 'Recording...' : 'Confirm Payment'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Void Invoice Modal */}
      {voidTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <Card className="w-full max-w-md bg-slate-900 border-slate-700">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-slate-100">Void Invoice</CardTitle>
                <CardDescription>{voidTarget.invoiceNumber}</CardDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setVoidTarget(null)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => void handleVoidInvoice(e)} className="space-y-4">
                {formError && (
                  <Alert variant="destructive">
                    <AlertDescription>{formError}</AlertDescription>
                  </Alert>
                )}

                <div>
                  <Label htmlFor="void-reason">Reason for Voiding *</Label>
                  <Input
                    id="void-reason"
                    required
                    value={voidReason}
                    onChange={(e) => setVoidReason(e.target.value)}
                    placeholder="Duplicate invoice issued in error"
                    className="bg-slate-950 border-slate-700 mt-1"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setVoidTarget(null)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-rose-600 hover:bg-rose-500 text-white"
                  >
                    {isSubmitting ? 'Voiding...' : 'Confirm Void'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Invoice Detail Modal */}
      {detailInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <Card className="w-full max-w-2xl bg-slate-900 border-slate-700 max-h-[88vh] overflow-y-auto">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-slate-100">Invoice {detailInvoice.invoiceNumber}</CardTitle>
                <CardDescription>
                  {detailInvoice.customer?.name} · Issued {detailInvoice.issueDate.slice(0, 10)} · Due{' '}
                  {detailInvoice.dueDate.slice(0, 10)}
                </CardDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setDetailInvoice(null)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="rounded-lg border border-slate-800 overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-slate-950 text-slate-400 text-xs">
                    <tr>
                      <th className="text-left p-2.5">Description</th>
                      <th className="text-right p-2.5">Qty</th>
                      <th className="text-right p-2.5">Unit Price</th>
                      <th className="text-right p-2.5">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-200">
                    {(detailInvoice.items ?? []).map((item) => (
                      <tr key={item.id}>
                        <td className="p-2.5">{item.description}</td>
                        <td className="p-2.5 text-right">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="p-2.5 text-right">
                          {formatMoney(item.unitPriceUsd, detailInvoice.currency)}
                        </td>
                        <td className="p-2.5 text-right font-medium">
                          {formatMoney(item.lineTotalUsd, detailInvoice.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-1 text-sm max-w-xs ml-auto">
                <div className="flex justify-between text-slate-400">
                  <span>Subtotal</span>
                  <span>{formatMoney(detailInvoice.subtotalUsd, detailInvoice.currency)}</span>
                </div>
                {detailInvoice.discountUsd > 0 && (
                  <div className="flex justify-between text-slate-400">
                    <span>Discount</span>
                    <span>-{formatMoney(detailInvoice.discountUsd, detailInvoice.currency)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-400">
                  <span>Tax ({detailInvoice.taxRatePercent}%)</span>
                  <span>{formatMoney(detailInvoice.taxAmountUsd, detailInvoice.currency)}</span>
                </div>
                <div className="flex justify-between font-bold text-slate-100 border-t border-slate-800 pt-1">
                  <span>Total</span>
                  <span>{formatMoney(detailInvoice.totalAmountUsd, detailInvoice.currency)}</span>
                </div>
                <div className="flex justify-between text-emerald-400">
                  <span>Amount Paid</span>
                  <span>{formatMoney(detailInvoice.amountPaidUsd, detailInvoice.currency)}</span>
                </div>
                <div className="flex justify-between font-bold text-amber-400">
                  <span>Balance Due</span>
                  <span>{formatMoney(detailInvoice.balanceDueUsd, detailInvoice.currency)}</span>
                </div>
              </div>

              {detailInvoice.payments && detailInvoice.payments.length > 0 && (
                <div className="space-y-2 border-t border-slate-800 pt-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Recorded Payments
                  </h4>
                  {detailInvoice.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between text-xs rounded bg-slate-950/70 border border-slate-800 p-2.5"
                    >
                      <div>
                        <span className="font-mono text-slate-200">{p.receiptNumber}</span> ·{' '}
                        {PAYMENT_METHOD_LABELS[p.paymentMethod]} ({p.status})
                        {p.referenceNumber ? ` · Ref: ${p.referenceNumber}` : ''}
                      </div>
                      <span className="font-semibold text-emerald-400">
                        {formatMoney(p.amountUsd, p.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
