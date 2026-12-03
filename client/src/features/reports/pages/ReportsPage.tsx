import { useState, useEffect, useCallback } from 'react';
import {
  BarChart3,
  Download,
  Printer,
  Recycle,
  DollarSign,
  Truck,
  ClipboardCheck,
  AlertCircle,
  Check,
  FileSpreadsheet,
  FileJson,
  Calendar,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  reportService,
  type ExecutiveReport,
  type FinancialReport,
  type FleetReportItem,
  type ExportReportType,
  type ExportFormat,
} from '@/services/report.service';

function formatMoney(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(amount);
}

const EXPORT_CATALOG: Array<{ type: ExportReportType; label: string; description: string }> = [
  { type: 'waste', label: 'Waste & Disposal Log', description: 'Collected quantities, categories, hazard flags & facilities' },
  { type: 'collections', label: 'Collection Requests', description: 'Operational workflow statuses, actual tonnage & timestamps' },
  { type: 'financial', label: 'Invoices & Receivables', description: 'Billed amounts, taxes, discounts, payments & balances' },
  { type: 'fleet', label: 'Fleet Operating Costs', description: 'Per-vehicle maintenance spend, fuel consumption & dispatches' },
  { type: 'complaints', label: 'Complaints & Dumping', description: 'Geo-tagged illegal dumping hotspots & SLA resolution history' },
  { type: 'contracts', label: 'Contracts & MRR', description: 'Active customer agreements, service plans & recurring revenue' },
];

export function ReportsPage() {
  const { hasPermission } = useAuth();
  const canExport = hasPermission('reports:export');

  const [executive, setExecutive] = useState<ExecutiveReport | null>(null);
  const [financial, setFinancial] = useState<FinancialReport | null>(null);
  const [fleet, setFleet] = useState<FleetReportItem[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportingKey, setExportingKey] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'executive' | 'financial' | 'fleet' | 'exports'>('executive');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const loadReports = useCallback(async (from?: string, to?: string) => {
    try {
      setIsLoading(true);
      setError(null);
      const filters = {
        from: from || undefined,
        to: to || undefined,
      };
      const [execRes, finRes, fleetRes] = await Promise.all([
        reportService.getExecutiveReport(filters),
        reportService.getFinancialReport(filters),
        reportService.getFleetReport(filters),
      ]);
      setExecutive(execRes.data ?? null);
      setFinancial(finRes.data ?? null);
      setFleet(fleetRes.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reporting analytics');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleApplyFilters = () => {
    void loadReports(fromDate, toDate);
  };

  const handleResetFilters = () => {
    setFromDate('');
    setToDate('');
    void loadReports();
  };

  const handleExport = async (reportType: ExportReportType, format: ExportFormat) => {
    const key = `${reportType}:${format}`;
    setExportingKey(key);
    setExportStatus(null);
    setError(null);
    try {
      const res = await reportService.downloadExport(reportType, format, {
        from: fromDate || undefined,
        to: toDate || undefined,
      });
      setExportStatus(`Downloaded ${res.filename} successfully.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export report');
    } finally {
      setExportingKey(null);
    }
  };

  const maxCategoryKg = Math.max(1, ...(executive?.waste.byCategory.map((c) => c.totalKg) ?? [1]));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50 flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-emerald-400" />
            Reporting & Analytics
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Cross-module environmental, operational, fleet, and financial intelligence with Excel-ready CSV & JSON exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => window.print()}
            className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
          >
            <Printer className="h-4 w-4 mr-2" />
            Print / PDF
          </Button>
          {canExport && (
            <Button
              onClick={() => setActiveTab('exports')}
              className="bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              <Download className="h-4 w-4 mr-2" />
              Export Center
            </Button>
          )}
        </div>
      </div>

      {/* Date Range Filter Bar */}
      <Card className="bg-slate-900/70 border-slate-800">
        <CardContent className="p-4 flex flex-wrap items-end gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-400 mr-2 self-center">
            <Calendar className="h-4 w-4 text-emerald-400" />
            Reporting Period
          </div>
          <div>
            <label htmlFor="rep-from" className="block text-xs text-slate-400 mb-1">
              From Date
            </label>
            <Input
              id="rep-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-9 bg-slate-950 border-slate-800 text-slate-100 w-40"
            />
          </div>
          <div>
            <label htmlFor="rep-to" className="block text-xs text-slate-400 mb-1">
              To Date
            </label>
            <Input
              id="rep-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-9 bg-slate-950 border-slate-800 text-slate-100 w-40"
            />
          </div>
          <Button size="sm" onClick={handleApplyFilters} className="bg-emerald-600 hover:bg-emerald-500 text-white">
            Apply Period
          </Button>
          {(fromDate || toDate) && (
            <Button size="sm" variant="outline" onClick={handleResetFilters} className="border-slate-700 text-slate-300">
              Reset
            </Button>
          )}
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Reporting Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {exportStatus && (
        <Alert className="bg-emerald-950/50 border-emerald-500/40 text-emerald-200">
          <Check className="h-4 w-4 text-emerald-400" />
          <AlertDescription>{exportStatus}</AlertDescription>
        </Alert>
      )}

      {/* Headline KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-slate-900/70 border-slate-800">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-slate-400">Waste Collected</CardTitle>
            <Recycle className="h-4 w-4 text-emerald-400" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <>
                <div className="text-2xl font-bold text-slate-50">
                  {executive?.waste.totalTonnes ?? 0} t
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {executive?.waste.diversionRatePercent ?? 0}% landfill diversion rate
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="bg-slate-900/70 border-slate-800">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-slate-400">Collection Completion</CardTitle>
            <ClipboardCheck className="h-4 w-4 text-sky-400" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <>
                <div className="text-2xl font-bold text-slate-50">
                  {executive?.operations.completionRatePercent ?? 0}%
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {executive?.operations.completedCollections ?? 0} / {executive?.operations.totalCollections ?? 0} completed
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="bg-slate-900/70 border-slate-800">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-slate-400">Revenue Collected</CardTitle>
            <DollarSign className="h-4 w-4 text-emerald-400" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-28" />
            ) : (
              <>
                <div className="text-2xl font-bold text-emerald-400">
                  {formatMoney(executive?.financial.totalCollectedUsd ?? 0)}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {executive?.financial.collectionRatePercent ?? 0}% of {formatMoney(executive?.financial.totalBilledUsd ?? 0)} billed
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="bg-slate-900/70 border-slate-800">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-slate-400">Fleet Operating Cost</CardTitle>
            <Truck className="h-4 w-4 text-amber-400" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-28" />
            ) : (
              <>
                <div className="text-2xl font-bold text-slate-50">
                  {formatMoney(executive?.fleet.totalFleetCostUsd ?? 0)}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Fuel: {formatMoney(executive?.fleet.fuelSpendUsd ?? 0)} · Maint: {formatMoney(executive?.fleet.maintenanceSpendUsd ?? 0)}
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Navigation Tabs */}
      <div className="inline-flex flex-wrap rounded-lg border border-slate-800 bg-slate-900/80 p-1">
        {(
          [
            { id: 'executive', label: 'Executive & Waste' },
            { id: 'financial', label: 'Financial & Aging' },
            { id: 'fleet', label: 'Fleet Cost Analysis' },
            { id: 'exports', label: 'Export Center' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
              activeTab === tab.id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Executive & Waste */}
      {activeTab === 'executive' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="bg-slate-900/70 border-slate-800">
            <CardHeader>
              <CardTitle className="text-base text-slate-100">Waste Stream Breakdown (KG)</CardTitle>
              <CardDescription>Normalized tonnage collected across waste categories.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {isLoading ? (
                <Skeleton className="h-32 w-full" />
              ) : !executive || executive.waste.byCategory.length === 0 ? (
                <p className="text-sm text-slate-400">No waste records in this period.</p>
              ) : (
                executive.waste.byCategory.map((cat) => (
                  <div key={cat.name} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-200 font-medium">{cat.name}</span>
                      <span className="text-slate-400">{cat.totalKg.toLocaleString()} kg</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(4, (cat.totalKg / maxCategoryKg) * 100)}%`,
                          backgroundColor: cat.colorHex || '#10b981',
                        }}
                      />
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="bg-slate-900/70 border-slate-800">
            <CardHeader>
              <CardTitle className="text-base text-slate-100">Cross-Module Operational Scorecard</CardTitle>
              <CardDescription>Workforce, recurring revenue, and complaint SLA performance.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                <div className="text-xs text-slate-400">Monthly Recurring Revenue</div>
                <div className="text-lg font-bold text-emerald-400 mt-0.5">
                  {formatMoney(executive?.financial.mrrUsd ?? 0)}
                </div>
                <div className="text-xs text-slate-500">
                  ARR: {formatMoney(executive?.financial.arrUsd ?? 0)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                <div className="text-xs text-slate-400">Active Workforce</div>
                <div className="text-lg font-bold text-slate-100 mt-0.5">
                  {executive?.workforce.activeEmployees ?? 0} Staff
                </div>
                <div className="text-xs text-slate-500">
                  {executive?.workforce.activeTeams ?? 0} collection teams
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                <div className="text-xs text-slate-400">Complaint Resolution</div>
                <div className="text-lg font-bold text-sky-400 mt-0.5">
                  {executive?.complaints.resolutionRatePercent ?? 0}%
                </div>
                <div className="text-xs text-slate-500">
                  {executive?.complaints.illegalDumpingCount ?? 0} illegal dumping cases
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                <div className="text-xs text-slate-400">Route Distance Logged</div>
                <div className="text-lg font-bold text-slate-100 mt-0.5">
                  {executive?.operations.totalDistanceKm ?? 0} km
                </div>
                <div className="text-xs text-slate-500">
                  {executive?.operations.totalRouteRuns ?? 0} executed route runs
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 2: Financial & Receivables Aging */}
      {activeTab === 'financial' && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="bg-slate-900/70 border-slate-800">
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-slate-400">Current (Not Yet Due)</CardTitle>
              </CardHeader>
              <CardContent className="text-xl font-bold text-emerald-400">
                {formatMoney(financial?.aging.currentUsd ?? 0)}
              </CardContent>
            </Card>
            <Card className="bg-slate-900/70 border-slate-800">
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-slate-400">1–30 Days Overdue</CardTitle>
              </CardHeader>
              <CardContent className="text-xl font-bold text-amber-400">
                {formatMoney(financial?.aging.days1To30Usd ?? 0)}
              </CardContent>
            </Card>
            <Card className="bg-slate-900/70 border-slate-800">
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-slate-400">31–60 Days Overdue</CardTitle>
              </CardHeader>
              <CardContent className="text-xl font-bold text-orange-400">
                {formatMoney(financial?.aging.days31To60Usd ?? 0)}
              </CardContent>
            </Card>
            <Card className="bg-slate-900/70 border-slate-800">
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-slate-400">60+ Days Overdue</CardTitle>
              </CardHeader>
              <CardContent className="text-xl font-bold text-rose-400">
                {formatMoney(financial?.aging.days60PlusUsd ?? 0)}
              </CardContent>
            </Card>
          </div>

          <Card className="bg-slate-900/70 border-slate-800">
            <CardHeader>
              <CardTitle className="text-base text-slate-100">Customer Accounts Receivable Summary</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-slate-800 text-xs text-slate-400">
                  <tr>
                    <th className="text-left py-2">Customer</th>
                    <th className="text-right py-2">Total Billed</th>
                    <th className="text-right py-2">Total Paid</th>
                    <th className="text-right py-2">Outstanding Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-200">
                  {(financial?.customerBalances ?? []).map((cb) => (
                    <tr key={cb.customerId}>
                      <td className="py-2.5">
                        <span className="font-medium">{cb.name}</span>{' '}
                        <span className="font-mono text-xs text-slate-400">({cb.customerNumber})</span>
                      </td>
                      <td className="py-2.5 text-right">{formatMoney(cb.totalBilledUsd)}</td>
                      <td className="py-2.5 text-right text-emerald-400">{formatMoney(cb.totalPaidUsd)}</td>
                      <td className="py-2.5 text-right font-semibold text-amber-400">
                        {formatMoney(cb.balanceDueUsd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 3: Fleet Cost Analysis */}
      {activeTab === 'fleet' && (
        <Card className="bg-slate-900/70 border-slate-800">
          <CardHeader>
            <CardTitle className="text-base text-slate-100">Per-Vehicle Fleet Cost & Utilization</CardTitle>
            <CardDescription>Maintenance expenditure, fuel burn, and dispatch counts across fleet units.</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-800 text-xs text-slate-400">
                <tr>
                  <th className="text-left py-2">Vehicle</th>
                  <th className="text-left py-2">Status</th>
                  <th className="text-right py-2">Dispatches</th>
                  <th className="text-right py-2">Fuel (L)</th>
                  <th className="text-right py-2">Fuel Cost</th>
                  <th className="text-right py-2">Maintenance</th>
                  <th className="text-right py-2">Total Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-200">
                {fleet.map((v) => (
                  <tr key={v.id}>
                    <td className="py-2.5">
                      <div className="font-mono text-xs text-slate-100">{v.registrationNumber}</div>
                      <div className="text-xs text-slate-400">
                        {v.make} {v.model}
                      </div>
                    </td>
                    <td className="py-2.5">
                      <Badge variant="outline" className="bg-slate-800 text-slate-300 border-slate-700 text-[11px]">
                        {v.status}
                      </Badge>
                    </td>
                    <td className="py-2.5 text-right">{v.dispatchCount}</td>
                    <td className="py-2.5 text-right">{v.fuelLiters} L</td>
                    <td className="py-2.5 text-right">{formatMoney(v.fuelCostUsd)}</td>
                    <td className="py-2.5 text-right">{formatMoney(v.maintenanceCostUsd)}</td>
                    <td className="py-2.5 text-right font-semibold text-amber-400">
                      {formatMoney(v.totalOperatingCostUsd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Tab 4: Export Center */}
      {activeTab === 'exports' && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {EXPORT_CATALOG.map((item) => (
            <Card key={item.type} className="bg-slate-900/70 border-slate-800 flex flex-col justify-between">
              <CardHeader>
                <CardTitle className="text-base text-slate-100">{item.label}</CardTitle>
                <CardDescription className="text-slate-400">{item.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex items-center gap-2">
                {canExport ? (
                  <>
                    <Button
                      size="sm"
                      disabled={exportingKey === `${item.type}:csv`}
                      onClick={() => void handleExport(item.type, 'csv')}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5 mr-1.5" />
                      Export CSV
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={exportingKey === `${item.type}:json`}
                      onClick={() => void handleExport(item.type, 'json')}
                      className="border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-800"
                    >
                      <FileJson className="h-3.5 w-3.5 mr-1.5" />
                      JSON
                    </Button>
                  </>
                ) : (
                  <p className="text-xs text-slate-500">Requires `reports:export` permission.</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
