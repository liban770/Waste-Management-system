import { useState, useEffect, useCallback } from 'react';
import { Activity, CheckCircle2, Clock, Database, RefreshCw, Server, XCircle, AlertCircle } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useApiLiveness, useApiReadiness, systemHealthKeys } from '@/hooks/useSystemHealth';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { dashboardService, type DashboardData } from '@/services/dashboard.service';
import { SuperAdminDashboard } from '../components/SuperAdminDashboard';
import { MunicipalDashboard } from '../components/MunicipalDashboard';
import { CompanyDashboard } from '../components/CompanyDashboard';
import { navigation } from '@/components/layout/navigation';
import { formatUptime } from '../utils/formatUptime';

export function DashboardPage() {
  const { user, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const liveness = useApiLiveness();
  const readiness = useApiReadiness();

  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  const apiOnline = liveness.isSuccess;
  const dbUp = readiness.data?.checks.database.status === 'up';
  const refreshing = liveness.isFetching || readiness.isFetching || dashboardLoading;

  const loadDashboardAnalytics = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      setDashboardLoading(true);
      setDashboardError(null);
      const res = await dashboardService.getDashboard();
      setDashboardData(res.data);
    } catch (err) {
      setDashboardError(err instanceof Error ? err.message : 'Failed to load operational analytics');
    } finally {
      setDashboardLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      void loadDashboardAnalytics();
    }
  }, [isAuthenticated, loadDashboardAnalytics]);

  const handleRefreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: systemHealthKeys.all });
    if (isAuthenticated) {
      void loadDashboardAnalytics();
    }
  };

  const getDashboardDescription = () => {
    if (!isAuthenticated) return 'Platform foundation and operational analytics.';
    if (user?.isSuperAdmin) return 'Platform-wide operational analytics, organization metrics, and activity monitoring.';
    if (user?.activeOrganization?.type === 'MUNICIPALITY') {
      return `Municipal waste collection, jurisdiction coverage, and sanitation performance for ${user.activeOrganization.name}.`;
    }
    if (user?.activeOrganization?.type === 'PRIVATE_COMPANY') {
      return `Commercial subscriptions, revenue trends, and collection fulfillment for ${user.activeOrganization.name}.`;
    }
    return 'Role-tailored waste management operational analytics.';
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={getDashboardDescription()}
        actions={
          <Button variant="outline" onClick={handleRefreshAll} loading={refreshing}>
            {!refreshing && <RefreshCw className="size-4" />}
            Refresh status
          </Button>
        }
      />

      {liveness.isError && (
        <Alert variant="destructive" className="mb-6">
          <XCircle />
          <AlertTitle>Cannot reach the EcoTrack API</AlertTitle>
          <AlertDescription>{liveness.error.message} Make sure the server is running on port 4000.</AlertDescription>
        </Alert>
      )}

      {/* Role-Specific Operational Analytics Section */}
      {isAuthenticated && (
        <div>
          {dashboardError && (
            <Alert variant="destructive" className="mb-6">
              <AlertCircle className="size-4" />
              <AlertTitle>Analytics Error</AlertTitle>
              <AlertDescription>{dashboardError}</AlertDescription>
            </Alert>
          )}

          {dashboardLoading ? (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Card key={i} className="animate-pulse">
                    <CardHeader className="pb-2">
                      <Skeleton className="h-4 w-1/2" />
                    </CardHeader>
                    <CardContent>
                      <Skeleton className="h-8 w-3/4" />
                      <Skeleton className="h-3 w-full mt-2" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ) : dashboardData ? (
            <div className="space-y-6">
              {dashboardData.role === 'SUPER_ADMIN' && <SuperAdminDashboard data={dashboardData} />}
              {dashboardData.role === 'MUNICIPALITY' && <MunicipalDashboard data={dashboardData} />}
              {dashboardData.role === 'PRIVATE_COMPANY' && <CompanyDashboard data={dashboardData} />}
            </div>
          ) : null}
        </div>
      )}

      {/* System Health Section */}
      <div className="pt-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
          <Activity className="size-3.5 text-primary" />
          Platform Health & Infrastructure
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="API service"
            icon={Server}
            loading={liveness.isPending}
            value={<StatusBadge status={apiOnline ? 'UP' : 'DOWN'} className="text-sm" />}
            hint={liveness.data ? `v${liveness.data.version} · ${liveness.data.environment}` : undefined}
            tone={apiOnline || liveness.isPending ? 'primary' : 'danger'}
          />
          <StatCard
            label="Database"
            icon={Database}
            loading={readiness.isPending}
            value={<StatusBadge status={dbUp ? 'UP' : 'DOWN'} className="text-sm" />}
            hint={readiness.data ? `PostgreSQL · ${readiness.data.checks.database.latencyMs} ms` : undefined}
            tone={dbUp || readiness.isPending ? 'success' : 'danger'}
          />
          <StatCard
            label="API uptime"
            icon={Clock}
            loading={liveness.isPending}
            value={liveness.data ? formatUptime(liveness.data.uptimeSeconds) : '—'}
            hint={liveness.data ? `Since ${new Date(liveness.data.startedAt).toLocaleString()}` : undefined}
          />
          <StatCard
            label="Last checked"
            icon={Activity}
            loading={readiness.isPending}
            value={readiness.data ? new Date(readiness.data.timestamp).toLocaleTimeString() : '—'}
            hint="Auto-refreshes every 30 seconds"
          />
        </div>
      </div>

      {/* Module Roadmap Section */}
      {!isAuthenticated && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Module roadmap</CardTitle>
            <CardDescription>Each module is delivered and verified in its own phase.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b text-xs uppercase tracking-wide text-muted-foreground">
                    <th scope="col" className="py-2.5 pr-4 font-medium">Phase</th>
                    <th scope="col" className="py-2.5 pr-4 font-medium">Module</th>
                    <th scope="col" className="hidden py-2.5 pr-4 font-medium md:table-cell">Scope</th>
                    <th scope="col" className="py-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b">
                    <td className="py-3 pr-4 font-medium tabular-nums">01</td>
                    <td className="py-3 pr-4 font-medium text-foreground">Project foundation</td>
                    <td className="hidden py-3 pr-4 text-muted-foreground md:table-cell">
                      Repository, API, database, design system, layout, login interface
                    </td>
                    <td className="py-3">
                      <span className="inline-flex items-center gap-1.5 text-success">
                        <CheckCircle2 className="size-4" aria-hidden="true" /> Completed
                      </span>
                    </td>
                  </tr>
                  {navigation
                    .flatMap((s) => s.items)
                    .sort((a, b) => a.phase - b.phase)
                    .map((item) => (
                      <tr key={item.key} className="border-b last:border-0">
                        <td className="py-3 pr-4 font-medium tabular-nums">{String(item.phase).padStart(2, '0')}</td>
                        <td className="py-3 pr-4 font-medium text-foreground">{item.label}</td>
                        <td className="hidden py-3 pr-4 text-muted-foreground md:table-cell">{item.description}</td>
                        <td className="py-3">
                          <StatusBadge status={item.phase <= 4 ? 'UP' : 'PENDING'} />
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
