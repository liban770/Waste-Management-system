import { MapPin, Recycle, Truck, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { MunicipalDashboardData } from '@/services/dashboard.service';

interface Props {
  data: MunicipalDashboardData;
}

export function MunicipalDashboard({ data }: Props) {
  const { organization, overview, collectionPerformance, wasteTrends, statusDistribution, categoryDistribution } = data;

  const maxTonnes = Math.max(...wasteTrends.map((w) => w.tonnes), 50);

  return (
    <div className="space-y-6">
      {/* Organization Banner */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-4">
        <div>
          <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
            <MapPin className="size-4 text-emerald-600" />
            {organization.name}
          </h2>
          <p className="text-xs text-muted-foreground">
            Municipal Sanitation Jurisdiction {organization.city ? `· ${organization.city}` : ''}
          </p>
        </div>
        <Badge variant="outline" className="self-start sm:self-auto text-emerald-600 border-emerald-500/30">
          {organization.status}
        </Badge>
      </div>

      {/* Overview Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Service Coverage
            </CardTitle>
            <MapPin className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overview.activeDistricts} Districts</div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-foreground font-medium">{overview.activeNeighborhoods}</span> Neighborhoods covered
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Waste Collected
            </CardTitle>
            <Recycle className="size-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overview.totalWasteCollectedTonnes} tonnes</div>
            <p className="text-xs text-muted-foreground mt-1">Recorded this billing period</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Fleet & Teams
            </CardTitle>
            <Truck className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overview.availableVehicles} Vehicles</div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-foreground font-medium">{overview.activeCollectionTeams}</span> Teams active ·{' '}
              <span className="text-foreground font-medium">{overview.totalEmployees}</span> Staff
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Completion Rate
            </CardTitle>
            <CheckCircle2 className="size-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{collectionPerformance.completionRate}%</div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-foreground font-medium">{collectionPerformance.onTimeRate}%</span> On-time rate
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Analytics Charts */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Monthly Waste Trend */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Municipal Waste Collection Trend</CardTitle>
            <CardDescription className="text-xs">Tonnage collected across municipal service areas.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-48 w-full flex items-end gap-3 pt-6 pb-2 px-2">
              {wasteTrends.map((item) => {
                const heightPercent = Math.round((item.tonnes / maxTonnes) * 100);
                return (
                  <div key={item.month} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
                    <span className="text-[11px] font-mono text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                      {item.tonnes}t
                    </span>
                    <div
                      className="w-full bg-emerald-600/80 hover:bg-emerald-600 transition-all rounded-t-md min-h-1"
                      style={{ height: `${heightPercent}%` }}
                    />
                    <span className="text-xs font-medium text-muted-foreground">{item.month}</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Collection Status Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Collection Activities by Status</CardTitle>
            <CardDescription className="text-xs">Current operational state of scheduled public collection runs.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {statusDistribution.map((status) => (
              <div key={status.status} className="flex items-center justify-between border-b pb-2 last:border-0 last:pb-0 text-xs">
                <span className="font-medium text-foreground">{status.status}</span>
                <span className="font-mono font-bold bg-muted px-2 py-0.5 rounded text-foreground">
                  {status.count}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Waste Stream Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Waste Category Classification</CardTitle>
          <CardDescription className="text-xs">Tonnage and percentage contribution by waste type.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {categoryDistribution.map((item) => (
              <div key={item.category} className="rounded-lg border p-3 bg-muted/20 space-y-1 text-xs">
                <div className="flex justify-between font-semibold">
                  <span>{item.category}</span>
                  <span className="text-primary">{item.percentage}%</span>
                </div>
                <p className="text-muted-foreground text-[11px]">{item.tonnes} metric tonnes</p>
                <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden mt-1">
                  <div className="h-full bg-primary rounded-full" style={{ width: `${item.percentage}%` }} />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
