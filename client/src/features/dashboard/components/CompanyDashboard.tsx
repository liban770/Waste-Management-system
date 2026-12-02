import { DollarSign, Users, CheckCircle2, Truck, Building } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { CompanyDashboardData } from '@/services/dashboard.service';

interface Props {
  data: CompanyDashboardData;
}

export function CompanyDashboard({ data }: Props) {
  const { organization, overview, performance, monthlyRevenueTrends, collectionTrends, categoryDistribution } = data;

  const maxRevenue = Math.max(...monthlyRevenueTrends.map((r) => r.revenue), 1000);
  const maxCollections = Math.max(...collectionTrends.map((c) => c.count), 50);

  return (
    <div className="space-y-6">
      {/* Organization Banner */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between rounded-lg bg-blue-500/10 border border-blue-500/20 p-4">
        <div>
          <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
            <Building className="size-4 text-blue-600" />
            {organization.name}
          </h2>
          <p className="text-xs text-muted-foreground">
            Private Waste Management Company {organization.city ? `· ${organization.city}` : ''}
          </p>
        </div>
        <Badge variant="outline" className="self-start sm:self-auto text-blue-600 border-blue-500/30">
          {organization.status}
        </Badge>
      </div>

      {/* Commercial Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Monthly Revenue
            </CardTitle>
            <DollarSign className="size-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${overview.monthlyRevenueUsd.toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-foreground font-medium">{overview.outstandingInvoices}</span> Invoices outstanding
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Customer Accounts
            </CardTitle>
            <Users className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overview.totalCustomers}</div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-foreground font-medium">{overview.activeSubscriptions}</span> Active subscriptions
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Completed Collections
            </CardTitle>
            <CheckCircle2 className="size-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overview.completedCollections}</div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-amber-600 font-medium">{overview.pendingRequests}</span> Pending requests
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Fleet & Satisfaction
            </CardTitle>
            <Truck className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{performance.customerSatisfaction}%</div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-foreground font-medium">{overview.totalVehicles}</span> Vehicles in fleet
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Revenue & Collection Trends */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Monthly Revenue (SVG Bar Chart) */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Monthly Commercial Revenue ($)</CardTitle>
            <CardDescription className="text-xs">Subscription and on-demand collection revenue trend.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-48 w-full flex items-end gap-3 pt-6 pb-2 px-2">
              {monthlyRevenueTrends.map((item) => {
                const heightPercent = Math.round((item.revenue / maxRevenue) * 100);
                return (
                  <div key={item.month} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
                    <span className="text-[10px] font-mono text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                      ${Math.round(item.revenue / 1000)}k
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

        {/* Collection Volume Trends */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Commercial Collections Completed</CardTitle>
            <CardDescription className="text-xs">Total collection operations fulfilled over time.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-48 w-full flex items-end gap-3 pt-6 pb-2 px-2">
              {collectionTrends.map((item) => {
                const heightPercent = Math.round((item.count / maxCollections) * 100);
                return (
                  <div key={item.month} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
                    <span className="text-[10px] font-mono text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                      {item.count}
                    </span>
                    <div
                      className="w-full bg-blue-600/80 hover:bg-blue-600 transition-all rounded-t-md min-h-1"
                      style={{ height: `${heightPercent}%` }}
                    />
                    <span className="text-xs font-medium text-muted-foreground">{item.month}</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Waste Stream Distribution */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Client Waste Streams</CardTitle>
          <CardDescription className="text-xs">Breakdown of commercial service volume by stream.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {categoryDistribution.map((item) => (
            <div key={item.category} className="space-y-1">
              <div className="flex justify-between text-xs font-medium">
                <span>{item.category}</span>
                <span className="text-muted-foreground">{item.percentage}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all"
                  style={{ width: `${item.percentage}%` }}
                />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
