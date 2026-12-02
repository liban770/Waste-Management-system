import { Building2, Users, Activity, Clock } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { SuperAdminDashboardData } from '@/services/dashboard.service';

interface Props {
  data: SuperAdminDashboardData;
}

export function SuperAdminDashboard({ data }: Props) {
  const { overview, organizationsByStatus, recentOrganizations, recentActivity, platformTrends } = data;

  // Max value for SVG scaling
  const maxTonnes = Math.max(...platformTrends.monthlyCollections.map((m) => m.tonnes), 100);

  return (
    <div className="space-y-6">
      {/* Overview Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Total Organizations
            </CardTitle>
            <Building2 className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overview.totalOrganizations}</div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-foreground font-medium">{overview.totalMunicipalities}</span> Municipalities ·{' '}
              <span className="text-foreground font-medium">{overview.totalPrivateCompanies}</span> Private
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Platform Users
            </CardTitle>
            <Users className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overview.totalUsers}</div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-foreground font-medium">{overview.totalRoles}</span> Roles configured
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Registration Pipeline
            </CardTitle>
            <Clock className="size-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{organizationsByStatus.pending}</div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-emerald-600 font-medium">{organizationsByStatus.active} active</span> ·{' '}
              <span className="text-amber-600 font-medium">{organizationsByStatus.pending} pending</span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Audit Trails
            </CardTitle>
            <Activity className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overview.totalAuditLogs}</div>
            <p className="text-xs text-muted-foreground mt-1">Logged platform security events</p>
          </CardContent>
        </Card>
      </div>

      {/* Analytics Charts */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Monthly Collections Trend (SVG Bar Chart) */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Monthly Platform Waste Collection</CardTitle>
            <CardDescription className="text-xs">Aggregated waste collection volume (metric tonnes) over recent months.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-52 w-full flex items-end gap-3 pt-6 pb-2 px-2">
              {platformTrends.monthlyCollections.map((item) => {
                const heightPercent = Math.round((item.tonnes / maxTonnes) * 100);
                return (
                  <div key={item.month} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
                    <span className="text-[11px] font-mono text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                      {item.tonnes}t
                    </span>
                    <div
                      className="w-full bg-primary/80 hover:bg-primary transition-all rounded-t-md min-h-1"
                      style={{ height: `${heightPercent}%` }}
                    />
                    <span className="text-xs font-medium text-muted-foreground">{item.month}</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Waste Stream Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Waste Category Breakdown</CardTitle>
            <CardDescription className="text-xs">Distribution of collected waste by classification stream.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5">
            {platformTrends.wasteDistribution.map((item) => (
              <div key={item.category} className="space-y-1">
                <div className="flex justify-between text-xs font-medium">
                  <span>{item.category}</span>
                  <span className="text-muted-foreground">{item.percentage}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full transition-all"
                    style={{ width: `${item.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Tables: Recent Organizations & Activity */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Recent Organizations */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Recent Organizations</CardTitle>
            <CardDescription className="text-xs">Latest municipalities and private companies registered.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentOrganizations.length === 0 ? (
                <p className="text-xs text-muted-foreground">No organizations registered yet.</p>
              ) : (
                recentOrganizations.map((org) => (
                  <div key={org.id} className="flex items-center justify-between border-b pb-2.5 last:border-0 last:pb-0 text-xs">
                    <div>
                      <p className="font-semibold text-foreground">{org.name}</p>
                      <p className="text-muted-foreground text-[11px]">
                        {org.type === 'MUNICIPALITY' ? 'Municipality' : 'Private Company'}
                        {org.city ? ` · ${org.city}` : ''}
                      </p>
                    </div>
                    <Badge variant={org.status === 'ACTIVE' ? 'default' : 'secondary'} className="text-[10px]">
                      {org.status}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Recent System Activity</CardTitle>
            <CardDescription className="text-xs">Audit log stream of operations and administrative events.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentActivity.length === 0 ? (
                <p className="text-xs text-muted-foreground">No recent activity recorded.</p>
              ) : (
                recentActivity.map((act) => (
                  <div key={act.id} className="flex items-start gap-2.5 border-b pb-2.5 last:border-0 last:pb-0 text-xs">
                    <Activity className="size-3.5 text-primary shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground truncate">
                        {act.action} · <span className="font-mono text-muted-foreground">{act.entity}</span>
                      </p>
                      <p className="text-muted-foreground text-[11px] truncate">
                        {act.userEmail || 'System'} · {new Date(act.createdAt).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
