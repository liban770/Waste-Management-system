import { useState, useEffect, useMemo, useCallback, type FormEvent } from 'react';
import {
  FileSignature,
  Plus,
  Search,
  DollarSign,
  Layers,
  AlertTriangle,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  XCircle,
  History,
  Trash2,
  X,
  AlertCircle,
  Calendar,
  ShieldCheck,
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
  contractService,
  type ServicePlan,
  type CustomerContract,
  type ContractSummary,
  type ContractStatus,
  type BillingCycle,
  type PickupFrequency,
} from '@/services/contract.service';
import { customerService, type Customer, type CustomerType } from '@/services/customer.service';

const STATUS_STYLES: Record<ContractStatus, string> = {
  DRAFT: 'bg-slate-700/40 text-slate-300 border-slate-600',
  ACTIVE: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  PAUSED: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  EXPIRED: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  CANCELLED: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  TERMINATED: 'bg-rose-900/30 text-rose-300 border-rose-800',
};

const BILLING_CYCLE_LABELS: Record<BillingCycle, string> = {
  WEEKLY: 'Weekly',
  MONTHLY: 'Monthly',
  QUARTERLY: 'Quarterly',
  SEMI_ANNUAL: 'Semi-Annual',
  ANNUAL: 'Annual',
  ONE_TIME: 'One-Time',
};

const FREQUENCY_LABELS: Record<PickupFrequency, string> = {
  DAILY: 'Daily',
  TWICE_WEEKLY: 'Twice Weekly',
  WEEKLY: 'Weekly',
  BIWEEKLY: 'Bi-Weekly',
  MONTHLY: 'Monthly',
  ON_DEMAND: 'On-Demand',
};

function isExpiringWithin30Days(contract: CustomerContract): boolean {
  if (contract.status !== 'ACTIVE' || !contract.endDate) return false;
  const now = Date.now();
  const end = new Date(contract.endDate).getTime();
  const diffDays = (end - now) / (1000 * 60 * 60 * 24);
  return diffDays >= 0 && diffDays <= 30;
}

function formatMoney(amount: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function ContractsPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('contracts:manage');

  const [contracts, setContracts] = useState<CustomerContract[]>([]);
  const [plans, setPlans] = useState<ServicePlan[]>([]);
  const [summary, setSummary] = useState<ContractSummary | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Navigation & Filters
  const [activeTab, setActiveTab] = useState<'contracts' | 'plans'>('contracts');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Modals
  const [isCreateContractOpen, setIsCreateContractOpen] = useState(false);
  const [isCreatePlanOpen, setIsCreatePlanOpen] = useState(false);
  const [renewTarget, setRenewTarget] = useState<CustomerContract | null>(null);
  const [cancelTarget, setCancelTarget] = useState<CustomerContract | null>(null);
  const [historyTarget, setHistoryTarget] = useState<CustomerContract | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Create Plan Form State
  const [planCode, setPlanCode] = useState('');
  const [planName, setPlanName] = useState('');
  const [planDescription, setPlanDescription] = useState('');
  const [planTargetCustomerType, setPlanTargetCustomerType] = useState<CustomerType>('COMMERCIAL');
  const [planPickupFrequency, setPlanPickupFrequency] = useState<PickupFrequency>('WEEKLY');
  const [planPickupsPerPeriod, setPlanPickupsPerPeriod] = useState('4');
  const [planIncludedWeightKg, setPlanIncludedWeightKg] = useState('1000');
  const [planBillingCycle, setPlanBillingCycle] = useState<BillingCycle>('MONTHLY');
  const [planPriceUsd, setPlanPriceUsd] = useState('250');
  const [planOverageRate, setPlanOverageRate] = useState('0.10');

  // Create Contract Form State
  const [ctrCustomerId, setCtrCustomerId] = useState('');
  const [ctrPlanId, setCtrPlanId] = useState('');
  const [ctrTitle, setCtrTitle] = useState('');
  const [ctrStatus, setCtrStatus] = useState<'ACTIVE' | 'DRAFT'>('ACTIVE');
  const [ctrBillingCycle, setCtrBillingCycle] = useState<BillingCycle>('MONTHLY');
  const [ctrPickupFrequency, setCtrPickupFrequency] = useState<PickupFrequency>('WEEKLY');
  const [ctrPriceUsd, setCtrPriceUsd] = useState('');
  const [ctrStartDate, setCtrStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [ctrEndDate, setCtrEndDate] = useState(() => {
    const next = new Date();
    next.setUTCFullYear(next.getUTCFullYear() + 1);
    return next.toISOString().slice(0, 10);
  });
  const [ctrAutoRenew, setCtrAutoRenew] = useState(true);
  const [ctrSlaHours, setCtrSlaHours] = useState('24');
  const [ctrTerms, setCtrTerms] = useState('');

  // Renew / Cancel State
  const [renewMonths, setRenewMonths] = useState('12');
  const [renewPrice, setRenewPrice] = useState('');
  const [renewNotes, setRenewNotes] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [cancelTerminate, setCancelTerminate] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [ctrRes, plansRes, sumRes] = await Promise.all([
        contractService.getContracts(),
        contractService.getPlans(),
        contractService.getSummary(),
      ]);
      setContracts(ctrRes.data ?? []);
      setPlans(plansRes.data ?? []);
      setSummary(sumRes.data ?? null);

      try {
        const custRes = await customerService.getCustomers({ pageSize: 100 });
        setCustomers(custRes.data?.items ?? []);
      } catch {
        setCustomers([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load contracts and service plans');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredContracts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contracts.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.contractNumber.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        (c.customer?.name.toLowerCase().includes(q) ?? false) ||
        (c.servicePlan?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [contracts, search, statusFilter]);

  const filteredPlans = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return plans;
    return plans.filter(
      (p) =>
        p.planCode.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        (p.description?.toLowerCase().includes(q) ?? false)
    );
  }, [plans, search]);

  const handlePlanSelectForContract = (selectedId: string) => {
    setCtrPlanId(selectedId);
    const found = plans.find((p) => p.id === selectedId);
    if (found) {
      setCtrBillingCycle(found.billingCycle);
      setCtrPickupFrequency(found.pickupFrequency);
      setCtrPriceUsd(String(found.priceUsd));
    }
  };

  const handleCreatePlan = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSubmitting(true);
    try {
      await contractService.createPlan({
        planCode: planCode.trim() || undefined,
        name: planName.trim(),
        description: planDescription.trim() || undefined,
        targetCustomerType: planTargetCustomerType,
        pickupFrequency: planPickupFrequency,
        pickupsPerPeriod: Number(planPickupsPerPeriod) || 4,
        includedWeightKg: planIncludedWeightKg ? Number(planIncludedWeightKg) : null,
        billingCycle: planBillingCycle,
        priceUsd: Number(planPriceUsd) || 0,
        overageRatePerKg: Number(planOverageRate) || 0,
      });
      setIsCreatePlanOpen(false);
      setPlanCode('');
      setPlanName('');
      setPlanDescription('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create service plan');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateContract = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!ctrCustomerId) {
      setFormError('Please select a customer');
      return;
    }
    setIsSubmitting(true);
    try {
      await contractService.createContract({
        customerId: ctrCustomerId,
        servicePlanId: ctrPlanId || null,
        title: ctrTitle.trim(),
        status: ctrStatus,
        billingCycle: ctrBillingCycle,
        pickupFrequency: ctrPickupFrequency,
        cyclePriceUsd: ctrPriceUsd !== '' ? Number(ctrPriceUsd) : undefined,
        startDate: ctrStartDate,
        endDate: ctrEndDate || null,
        autoRenew: ctrAutoRenew,
        slaResponseHours: ctrSlaHours ? Number(ctrSlaHours) : null,
        termsAndConditions: ctrTerms.trim() || undefined,
      });
      setIsCreateContractOpen(false);
      setCtrTitle('');
      setCtrPlanId('');
      setCtrPriceUsd('');
      setCtrTerms('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create contract');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickLifecycleAction = async (
    contract: CustomerContract,
    action: 'activate' | 'pause' | 'resume'
  ) => {
    setActionError(null);
    try {
      if (action === 'activate') {
        await contractService.activateContract(contract.id);
      } else if (action === 'pause') {
        await contractService.pauseContract(contract.id);
      } else {
        await contractService.resumeContract(contract.id);
      }
      await loadData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Contract action failed');
    }
  };

  const handleRenewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!renewTarget) return;
    setFormError(null);
    setIsSubmitting(true);
    try {
      await contractService.renewContract(renewTarget.id, {
        extensionMonths: Number(renewMonths) || 12,
        newCyclePriceUsd: renewPrice !== '' ? Number(renewPrice) : undefined,
        notes: renewNotes.trim() || undefined,
      });
      setRenewTarget(null);
      setRenewNotes('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to renew contract');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setFormError(null);
    setIsSubmitting(true);
    try {
      await contractService.cancelContract(cancelTarget.id, {
        reason: cancelReason.trim(),
        terminate: cancelTerminate,
      });
      setCancelTarget(null);
      setCancelReason('');
      setCancelTerminate(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to cancel contract');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenHistory = async (contract: CustomerContract) => {
    try {
      const detailed = await contractService.getContract(contract.id);
      setHistoryTarget(detailed);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to load contract history');
    }
  };

  const handleTogglePlanActive = async (plan: ServicePlan) => {
    setActionError(null);
    try {
      await contractService.updatePlan(plan.id, { isActive: !plan.isActive });
      await loadData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update service plan');
    }
  };

  const handleDeletePlan = async (plan: ServicePlan) => {
    setActionError(null);
    try {
      await contractService.deletePlan(plan.id);
      await loadData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete service plan');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50 flex items-center gap-2">
            <FileSignature className="h-6 w-6 text-emerald-400" />
            Contracts & Subscriptions
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage waste collection service plans, recurring customer subscriptions, SLAs, and contract renewals.
          </p>
        </div>

        {canManage && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setFormError(null);
                setIsCreatePlanOpen(true);
              }}
              className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
            >
              <Layers className="h-4 w-4 mr-2" />
              New Service Plan
            </Button>
            <Button
              onClick={() => {
                setFormError(null);
                setIsCreateContractOpen(true);
              }}
              className="bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              <Plus className="h-4 w-4 mr-2" />
              New Contract
            </Button>
          </div>
        )}
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error loading contracts</AlertTitle>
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
            <CardTitle className="text-sm font-medium text-slate-400">Active Contracts</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <>
                <div className="text-2xl font-bold text-slate-50">{summary?.activeContracts ?? 0}</div>
                <p className="text-xs text-slate-400 mt-1">
                  {summary?.totalContracts ?? 0} total · {summary?.pausedContracts ?? 0} paused
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="bg-slate-900/70 border-slate-800">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-slate-400">Monthly Recurring Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-sky-400" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-28" />
            ) : (
              <>
                <div className="text-2xl font-bold text-slate-50">
                  {formatMoney(summary?.monthlyRecurringRevenueUsd ?? 0)}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  ARR: {formatMoney(summary?.annualizedRunRateUsd ?? 0)}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="bg-slate-900/70 border-slate-800">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-slate-400">Service Plans</CardTitle>
            <Layers className="h-4 w-4 text-purple-400" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <>
                <div className="text-2xl font-bold text-slate-50">{summary?.activePlans ?? 0}</div>
                <p className="text-xs text-slate-400 mt-1">{summary?.totalPlans ?? 0} plans configured</p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="bg-slate-900/70 border-slate-800">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-slate-400">Expiring in 30 Days</CardTitle>
            <AlertTriangle
              className={`h-4 w-4 ${(summary?.expiringWithin30Days ?? 0) > 0 ? 'text-amber-400' : 'text-slate-500'}`}
            />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <>
                <div
                  className={`text-2xl font-bold ${
                    (summary?.expiringWithin30Days ?? 0) > 0 ? 'text-amber-400' : 'text-slate-50'
                  }`}
                >
                  {summary?.expiringWithin30Days ?? 0}
                </div>
                <p className="text-xs text-slate-400 mt-1">Upcoming renewals requiring attention</p>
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
            onClick={() => setActiveTab('contracts')}
            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
              activeTab === 'contracts'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Subscriptions & Contracts ({contracts.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('plans')}
            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
              activeTab === 'plans'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Service Plans ({plans.length})
          </button>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              activeTab === 'contracts' ? 'Search contracts or customers...' : 'Search service plans...'
            }
            className="pl-9 bg-slate-900 border-slate-800 text-slate-100"
          />
        </div>
      </div>

      {/* Contracts Tab */}
      {activeTab === 'contracts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(['ALL', 'ACTIVE', 'PAUSED', 'DRAFT', 'EXPIRED', 'CANCELLED', 'TERMINATED'] as const).map(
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
                  {st === 'ALL' ? 'All Statuses' : st}
                </button>
              )
            )}
          </div>

          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
          ) : filteredContracts.length === 0 ? (
            <Card className="bg-slate-900/50 border-slate-800">
              <CardContent className="py-12 text-center text-slate-400">
                No customer contracts match the current filters.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {filteredContracts.map((contract) => {
                const expiringSoon = isExpiringWithin30Days(contract);
                return (
                  <Card key={contract.id} className="bg-slate-900/70 border-slate-800">
                    <CardContent className="p-5">
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="space-y-2 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                              {contract.contractNumber}
                            </span>
                            <Badge variant="outline" className={STATUS_STYLES[contract.status]}>
                              {contract.status}
                            </Badge>
                            {expiringSoon && (
                              <Badge
                                variant="outline"
                                className="bg-amber-500/15 text-amber-300 border-amber-500/40"
                              >
                                <AlertTriangle className="h-3 w-3 mr-1" />
                                Expiring Soon
                              </Badge>
                            )}
                            {contract.autoRenew && contract.status === 'ACTIVE' && (
                              <Badge
                                variant="outline"
                                className="bg-sky-500/10 text-sky-300 border-sky-500/30"
                              >
                                Auto-Renew
                              </Badge>
                            )}
                          </div>

                          <h3 className="text-base font-semibold text-slate-100">{contract.title}</h3>

                          <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-400">
                            <span>
                              Customer:{' '}
                              <strong className="text-slate-200">
                                {contract.customer?.name ?? 'Unknown'}
                              </strong>{' '}
                              {contract.customer?.customerNumber ? `(${contract.customer.customerNumber})` : ''}
                            </span>
                            {contract.servicePlan && (
                              <span>
                                Plan: <strong className="text-slate-200">{contract.servicePlan.name}</strong>
                              </span>
                            )}
                            <span>
                              Pickup:{' '}
                              <strong className="text-slate-200">
                                {FREQUENCY_LABELS[contract.pickupFrequency]}
                              </strong>
                            </span>
                            {contract.slaResponseHours && (
                              <span className="inline-flex items-center gap-1">
                                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                                {contract.slaResponseHours}h SLA
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-400">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5 text-slate-500" />
                              Term: {contract.startDate.slice(0, 10)} →{' '}
                              {contract.endDate ? contract.endDate.slice(0, 10) : 'Open-ended'}
                            </span>
                            {contract.renewalCount > 0 && (
                              <span>Renewals: {contract.renewalCount}</span>
                            )}
                            {contract.cancellationReason && (
                              <span className="text-rose-400">
                                Reason: {contract.cancellationReason}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3">
                          <div className="text-left lg:text-right">
                            <div className="text-lg font-bold text-emerald-400">
                              {formatMoney(contract.cyclePriceUsd, contract.currency)}
                              <span className="text-xs font-normal text-slate-400">
                                {' '}
                                / {BILLING_CYCLE_LABELS[contract.billingCycle]}
                              </span>
                            </div>
                            <div className="text-xs text-slate-400">
                              MRR: {formatMoney(contract.monthlyEquivalentUsd, contract.currency)}/mo
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void handleOpenHistory(contract)}
                              className="border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-800"
                            >
                              <History className="h-3.5 w-3.5 mr-1" />
                              History
                            </Button>

                            {canManage && contract.status === 'DRAFT' && (
                              <Button
                                size="sm"
                                onClick={() => void handleQuickLifecycleAction(contract, 'activate')}
                                className="bg-emerald-600 hover:bg-emerald-500 text-white"
                              >
                                <PlayCircle className="h-3.5 w-3.5 mr-1" />
                                Activate
                              </Button>
                            )}

                            {canManage && contract.status === 'ACTIVE' && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void handleQuickLifecycleAction(contract, 'pause')}
                                className="border-amber-500/40 text-amber-300 hover:bg-amber-500/10"
                              >
                                <PauseCircle className="h-3.5 w-3.5 mr-1" />
                                Pause
                              </Button>
                            )}

                            {canManage && contract.status === 'PAUSED' && (
                              <Button
                                size="sm"
                                onClick={() => void handleQuickLifecycleAction(contract, 'resume')}
                                className="bg-emerald-600 hover:bg-emerald-500 text-white"
                              >
                                <PlayCircle className="h-3.5 w-3.5 mr-1" />
                                Resume
                              </Button>
                            )}

                            {canManage &&
                              contract.status !== 'CANCELLED' &&
                              contract.status !== 'TERMINATED' && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      setFormError(null);
                                      setRenewMonths('12');
                                      setRenewPrice(String(contract.cyclePriceUsd));
                                      setRenewNotes('');
                                      setRenewTarget(contract);
                                    }}
                                    className="border-sky-500/40 text-sky-300 hover:bg-sky-500/10"
                                  >
                                    <RefreshCw className="h-3.5 w-3.5 mr-1" />
                                    Renew
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      setFormError(null);
                                      setCancelReason('');
                                      setCancelTerminate(false);
                                      setCancelTarget(contract);
                                    }}
                                    className="border-rose-500/40 text-rose-300 hover:bg-rose-500/10"
                                  >
                                    <XCircle className="h-3.5 w-3.5 mr-1" />
                                    Cancel
                                  </Button>
                                </>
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

      {/* Service Plans Tab */}
      {activeTab === 'plans' && (
        <div>
          {isLoading ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <Skeleton className="h-48 w-full" />
              <Skeleton className="h-48 w-full" />
            </div>
          ) : filteredPlans.length === 0 ? (
            <Card className="bg-slate-900/50 border-slate-800">
              <CardContent className="py-12 text-center text-slate-400">
                No service plans configured yet.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredPlans.map((plan) => (
                <Card key={plan.id} className="bg-slate-900/70 border-slate-800 flex flex-col justify-between">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                        {plan.planCode}
                      </span>
                      <Badge
                        variant="outline"
                        className={
                          plan.isActive
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                            : 'bg-slate-700/40 text-slate-400 border-slate-600'
                        }
                      >
                        {plan.isActive ? 'ACTIVE' : 'INACTIVE'}
                      </Badge>
                    </div>
                    <CardTitle className="text-lg text-slate-100 mt-2">{plan.name}</CardTitle>
                    {plan.description && (
                      <CardDescription className="text-slate-400">{plan.description}</CardDescription>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <span className="text-2xl font-bold text-emerald-400">
                        {formatMoney(plan.priceUsd, plan.currency)}
                      </span>
                      <span className="text-xs text-slate-400">
                        {' '}
                        / {BILLING_CYCLE_LABELS[plan.billingCycle]}
                      </span>
                    </div>

                    <div className="space-y-1 text-xs text-slate-300 border-t border-slate-800 pt-3">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Target Customer</span>
                        <span>{plan.targetCustomerType}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Pickup Frequency</span>
                        <span>
                          {FREQUENCY_LABELS[plan.pickupFrequency]} ({plan.pickupsPerPeriod}/period)
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Included Allowance</span>
                        <span>
                          {plan.includedWeightKg != null ? `${plan.includedWeightKg} kg` : 'Unlimited'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Overage Rate</span>
                        <span>{formatMoney(plan.overageRatePerKg, plan.currency)}/kg</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Linked Contracts</span>
                        <span>{plan._count?.contracts ?? 0}</span>
                      </div>
                    </div>

                    {canManage && (
                      <div className="flex items-center gap-2 pt-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleTogglePlanActive(plan)}
                          className="flex-1 border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-800"
                        >
                          {plan.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleDeletePlan(plan)}
                          className="border-rose-500/40 text-rose-300 hover:bg-rose-500/10"
                          aria-label={`Delete plan ${plan.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create Service Plan Modal */}
      {isCreatePlanOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <Card className="w-full max-w-lg bg-slate-900 border-slate-700 max-h-[90vh] overflow-y-auto">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-slate-100">Create Service Plan</CardTitle>
                <CardDescription>Define reusable waste collection tiers and recurring rates.</CardDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsCreatePlanOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => void handleCreatePlan(e)} className="space-y-4">
                {formError && (
                  <Alert variant="destructive">
                    <AlertDescription>{formError}</AlertDescription>
                  </Alert>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="plan-name">Plan Name *</Label>
                    <Input
                      id="plan-name"
                      required
                      value={planName}
                      onChange={(e) => setPlanName(e.target.value)}
                      placeholder="Industrial Daily Bulk"
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="plan-code">Plan Code (Optional)</Label>
                    <Input
                      id="plan-code"
                      value={planCode}
                      onChange={(e) => setPlanCode(e.target.value)}
                      placeholder="PLAN-IND-01"
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="plan-desc">Description</Label>
                  <Input
                    id="plan-desc"
                    value={planDescription}
                    onChange={(e) => setPlanDescription(e.target.value)}
                    placeholder="Daily compactor pickup with hazardous sorting..."
                    className="bg-slate-950 border-slate-700 mt-1"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="plan-cust-type">Target Customer</Label>
                    <select
                      id="plan-cust-type"
                      value={planTargetCustomerType}
                      onChange={(e) => setPlanTargetCustomerType(e.target.value as CustomerType)}
                      className="w-full h-9 rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 mt-1"
                    >
                      <option value="RESIDENTIAL">Residential</option>
                      <option value="COMMERCIAL">Commercial</option>
                      <option value="INDUSTRIAL">Industrial</option>
                      <option value="INSTITUTIONAL">Institutional</option>
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="plan-billing-cycle">Billing Cycle</Label>
                    <select
                      id="plan-billing-cycle"
                      value={planBillingCycle}
                      onChange={(e) => setPlanBillingCycle(e.target.value as BillingCycle)}
                      className="w-full h-9 rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 mt-1"
                    >
                      <option value="WEEKLY">Weekly</option>
                      <option value="MONTHLY">Monthly</option>
                      <option value="QUARTERLY">Quarterly</option>
                      <option value="SEMI_ANNUAL">Semi-Annual</option>
                      <option value="ANNUAL">Annual</option>
                      <option value="ONE_TIME">One-Time</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="plan-frequency">Pickup Frequency</Label>
                    <select
                      id="plan-frequency"
                      value={planPickupFrequency}
                      onChange={(e) => setPlanPickupFrequency(e.target.value as PickupFrequency)}
                      className="w-full h-9 rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 mt-1"
                    >
                      <option value="DAILY">Daily</option>
                      <option value="TWICE_WEEKLY">Twice Weekly</option>
                      <option value="WEEKLY">Weekly</option>
                      <option value="BIWEEKLY">Bi-Weekly</option>
                      <option value="MONTHLY">Monthly</option>
                      <option value="ON_DEMAND">On-Demand</option>
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="plan-pickups">Pickups / Period</Label>
                    <Input
                      id="plan-pickups"
                      type="number"
                      min={1}
                      value={planPickupsPerPeriod}
                      onChange={(e) => setPlanPickupsPerPeriod(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <Label htmlFor="plan-price">Cycle Price (USD) *</Label>
                    <Input
                      id="plan-price"
                      type="number"
                      step="0.01"
                      min={0}
                      required
                      value={planPriceUsd}
                      onChange={(e) => setPlanPriceUsd(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="plan-weight">Included KG</Label>
                    <Input
                      id="plan-weight"
                      type="number"
                      min={0}
                      value={planIncludedWeightKg}
                      onChange={(e) => setPlanIncludedWeightKg(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="plan-overage">Overage $/kg</Label>
                    <Input
                      id="plan-overage"
                      type="number"
                      step="0.01"
                      min={0}
                      value={planOverageRate}
                      onChange={(e) => setPlanOverageRate(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setIsCreatePlanOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    {isSubmitting ? 'Saving...' : 'Create Plan'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Create Contract Modal */}
      {isCreateContractOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <Card className="w-full max-w-lg bg-slate-900 border-slate-700 max-h-[90vh] overflow-y-auto">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-slate-100">Create Customer Contract</CardTitle>
                <CardDescription>Enroll a customer in a recurring waste collection agreement.</CardDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsCreateContractOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => void handleCreateContract(e)} className="space-y-4">
                {formError && (
                  <Alert variant="destructive">
                    <AlertDescription>{formError}</AlertDescription>
                  </Alert>
                )}

                <div>
                  <Label htmlFor="ctr-customer">Customer *</Label>
                  <select
                    id="ctr-customer"
                    required
                    value={ctrCustomerId}
                    onChange={(e) => setCtrCustomerId(e.target.value)}
                    className="w-full h-9 rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 mt-1"
                  >
                    <option value="">Select a customer...</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.customerNumber})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <Label htmlFor="ctr-plan">Service Plan (Optional)</Label>
                  <select
                    id="ctr-plan"
                    value={ctrPlanId}
                    onChange={(e) => handlePlanSelectForContract(e.target.value)}
                    className="w-full h-9 rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 mt-1"
                  >
                    <option value="">Custom pricing (no plan)</option>
                    {plans
                      .filter((p) => p.isActive)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — {formatMoney(p.priceUsd, p.currency)}/{BILLING_CYCLE_LABELS[p.billingCycle]}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <Label htmlFor="ctr-title">Contract Title *</Label>
                  <Input
                    id="ctr-title"
                    required
                    value={ctrTitle}
                    onChange={(e) => setCtrTitle(e.target.value)}
                    placeholder="Westlands Mall — Annual Waste Recycling SLA"
                    className="bg-slate-950 border-slate-700 mt-1"
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <Label htmlFor="ctr-price">Cycle Price (USD) *</Label>
                    <Input
                      id="ctr-price"
                      type="number"
                      step="0.01"
                      min={0}
                      required
                      value={ctrPriceUsd}
                      onChange={(e) => setCtrPriceUsd(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="ctr-cycle">Billing Cycle</Label>
                    <select
                      id="ctr-cycle"
                      value={ctrBillingCycle}
                      onChange={(e) => setCtrBillingCycle(e.target.value as BillingCycle)}
                      className="w-full h-9 rounded-md border border-slate-700 bg-slate-950 px-2 text-sm text-slate-100 mt-1"
                    >
                      <option value="WEEKLY">Weekly</option>
                      <option value="MONTHLY">Monthly</option>
                      <option value="QUARTERLY">Quarterly</option>
                      <option value="SEMI_ANNUAL">Semi-Annual</option>
                      <option value="ANNUAL">Annual</option>
                      <option value="ONE_TIME">One-Time</option>
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="ctr-status">Initial Status</Label>
                    <select
                      id="ctr-status"
                      value={ctrStatus}
                      onChange={(e) => setCtrStatus(e.target.value as 'ACTIVE' | 'DRAFT')}
                      className="w-full h-9 rounded-md border border-slate-700 bg-slate-950 px-2 text-sm text-slate-100 mt-1"
                    >
                      <option value="ACTIVE">Active</option>
                      <option value="DRAFT">Draft</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="ctr-start">Start Date *</Label>
                    <Input
                      id="ctr-start"
                      type="date"
                      required
                      value={ctrStartDate}
                      onChange={(e) => setCtrStartDate(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="ctr-end">End Date</Label>
                    <Input
                      id="ctr-end"
                      type="date"
                      value={ctrEndDate}
                      onChange={(e) => setCtrEndDate(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 items-center">
                  <div>
                    <Label htmlFor="ctr-sla">SLA Response (Hours)</Label>
                    <Input
                      id="ctr-sla"
                      type="number"
                      min={1}
                      value={ctrSlaHours}
                      onChange={(e) => setCtrSlaHours(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm text-slate-300 mt-5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ctrAutoRenew}
                      onChange={(e) => setCtrAutoRenew(e.target.checked)}
                      className="rounded border-slate-700"
                    />
                    Auto-renew at term end
                  </label>
                </div>

                <div>
                  <Label htmlFor="ctr-terms">Terms & Conditions</Label>
                  <Input
                    id="ctr-terms"
                    value={ctrTerms}
                    onChange={(e) => setCtrTerms(e.target.value)}
                    placeholder="Standard commercial collection agreement terms..."
                    className="bg-slate-950 border-slate-700 mt-1"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setIsCreateContractOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    {isSubmitting ? 'Creating...' : 'Save Contract'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Renew Contract Modal */}
      {renewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <Card className="w-full max-w-md bg-slate-900 border-slate-700">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-slate-100">Renew Contract</CardTitle>
                <CardDescription>
                  {renewTarget.contractNumber} — {renewTarget.title}
                </CardDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setRenewTarget(null)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => void handleRenewSubmit(e)} className="space-y-4">
                {formError && (
                  <Alert variant="destructive">
                    <AlertDescription>{formError}</AlertDescription>
                  </Alert>
                )}

                <div>
                  <Label htmlFor="renew-months">Extension Duration (Months) *</Label>
                  <Input
                    id="renew-months"
                    type="number"
                    min={1}
                    max={120}
                    required
                    value={renewMonths}
                    onChange={(e) => setRenewMonths(e.target.value)}
                    className="bg-slate-950 border-slate-700 mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="renew-price">Updated Cycle Price (USD)</Label>
                  <Input
                    id="renew-price"
                    type="number"
                    step="0.01"
                    min={0}
                    value={renewPrice}
                    onChange={(e) => setRenewPrice(e.target.value)}
                    className="bg-slate-950 border-slate-700 mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="renew-notes">Renewal Notes</Label>
                  <Input
                    id="renew-notes"
                    value={renewNotes}
                    onChange={(e) => setRenewNotes(e.target.value)}
                    placeholder="Signed annual extension addendum..."
                    className="bg-slate-950 border-slate-700 mt-1"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setRenewTarget(null)}>
                    Close
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-sky-600 hover:bg-sky-500 text-white"
                  >
                    {isSubmitting ? 'Renewing...' : 'Confirm Renewal'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Cancel / Terminate Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <Card className="w-full max-w-md bg-slate-900 border-slate-700">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-slate-100">Cancel Contract</CardTitle>
                <CardDescription>
                  {cancelTarget.contractNumber} — {cancelTarget.customer?.name}
                </CardDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setCancelTarget(null)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => void handleCancelSubmit(e)} className="space-y-4">
                {formError && (
                  <Alert variant="destructive">
                    <AlertDescription>{formError}</AlertDescription>
                  </Alert>
                )}

                <div>
                  <Label htmlFor="cancel-reason">Cancellation Reason *</Label>
                  <Input
                    id="cancel-reason"
                    required
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Customer relocated outside service area..."
                    className="bg-slate-950 border-slate-700 mt-1"
                  />
                </div>

                <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cancelTerminate}
                    onChange={(e) => setCancelTerminate(e.target.checked)}
                    className="rounded border-slate-700"
                  />
                  Mark as Terminated (breach / immediate termination)
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setCancelTarget(null)}>
                    Keep Active
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-rose-600 hover:bg-rose-500 text-white"
                  >
                    {isSubmitting ? 'Processing...' : 'Confirm Cancellation'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Lifecycle History Modal */}
      {historyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <Card className="w-full max-w-lg bg-slate-900 border-slate-700 max-h-[85vh] overflow-y-auto">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-slate-100">Contract Lifecycle History</CardTitle>
                <CardDescription>
                  {historyTarget.contractNumber} — {historyTarget.title}
                </CardDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setHistoryTarget(null)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {!historyTarget.events || historyTarget.events.length === 0 ? (
                <p className="text-sm text-slate-400">No lifecycle events recorded.</p>
              ) : (
                historyTarget.events.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <Badge variant="outline" className="bg-slate-800 text-slate-200 border-slate-700">
                        {ev.eventType}
                      </Badge>
                      <span className="text-slate-500">{new Date(ev.createdAt).toLocaleString()}</span>
                    </div>
                    {ev.notes && <p className="text-sm text-slate-200">{ev.notes}</p>}
                    <div className="text-xs text-slate-400">
                      {ev.previousStatus && ev.newStatus
                        ? `${ev.previousStatus} → ${ev.newStatus}`
                        : ev.newStatus ?? ''}
                      {ev.actor ? ` · by ${ev.actor.firstName} ${ev.actor.lastName}` : ''}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
