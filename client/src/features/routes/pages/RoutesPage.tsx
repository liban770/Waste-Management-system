import { useState, useEffect, useMemo, useCallback, type FormEvent } from 'react';
import {
  Route as RouteIcon,
  Plus,
  Search,
  MapPin,
  Truck,
  Play,
  CheckCircle2,
  Trash2,
  X,
  AlertCircle,
  Clock,
  Navigation,
  History,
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
  routeService,
  type CollectionRoute,
  type RouteStatus,
} from '@/services/schedule-route.service';
import { geographyService, type ServiceArea } from '@/services/geography.service';

const ROUTE_STATUS_STYLES: Record<RouteStatus, string> = {
  ACTIVE: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  IN_PROGRESS: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
  COMPLETED: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  INACTIVE: 'bg-slate-500/20 text-slate-400 border-slate-600',
  ARCHIVED: 'bg-slate-700/30 text-slate-500 border-slate-700',
};

export function RoutesPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('routes:manage');

  const [routes, setRoutes] = useState<CollectionRoute[]>([]);
  const [serviceAreas, setServiceAreas] = useState<ServiceArea[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [stopsRoute, setStopsRoute] = useState<CollectionRoute | null>(null);
  const [runsRoute, setRunsRoute] = useState<CollectionRoute | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Create Route Form
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [startLocation, setStartLocation] = useState('');
  const [endLocation, setEndLocation] = useState('');
  const [serviceAreaId, setServiceAreaId] = useState('');
  const [teamName, setTeamName] = useState('');
  const [driverName, setDriverName] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [distanceKm, setDistanceKm] = useState('');
  const [durationMin, setDurationMin] = useState('');

  // Add Stop Form
  const [stopName, setStopName] = useState('');
  const [stopAddress, setStopAddress] = useState('');
  const [stopEta, setStopEta] = useState('');

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await routeService.getRoutes();
      const loaded = res.data ?? [];
      setRoutes(loaded);

      // Keep open modal data fresh
      setStopsRoute((prev) => (prev ? loaded.find((r) => r.id === prev.id) ?? null : null));
      setRunsRoute((prev) => (prev ? loaded.find((r) => r.id === prev.id) ?? null : null));

      try {
        const saRes = await geographyService.getServiceAreas();
        setServiceAreas(saRes.data ?? []);
      } catch {
        setServiceAreas([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load collection routes');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredRoutes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return routes.filter(
      (r) =>
        q === '' ||
        r.name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.startLocation.toLowerCase().includes(q) ||
        r.endLocation.toLowerCase().includes(q) ||
        (r.assignedVehiclePlate && r.assignedVehiclePlate.toLowerCase().includes(q)) ||
        (r.assignedDriverName && r.assignedDriverName.toLowerCase().includes(q))
    );
  }, [routes, search]);

  const metrics = useMemo(() => {
    const active = routes.filter((r) => r.status === 'ACTIVE' || r.status === 'IN_PROGRESS').length;
    const totalStops = routes.reduce((acc, r) => acc + r.stops.length, 0);
    const inProgress = routes.filter((r) => r.status === 'IN_PROGRESS').length;
    const completedRuns = routes.reduce(
      (acc, r) => acc + r.runs.filter((run) => run.status === 'COMPLETED').length,
      0
    );
    return { active, totalStops, inProgress, completedRuns };
  }, [routes]);

  const handleCreateRoute = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim() || !startLocation.trim() || !endLocation.trim()) {
      setFormError('Code, name, start location, and end location are required.');
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError(null);
      await routeService.createRoute({
        code: code.trim().toUpperCase(),
        name: name.trim(),
        startLocation: startLocation.trim(),
        endLocation: endLocation.trim(),
        serviceAreaId: serviceAreaId || null,
        assignedTeamName: teamName.trim() || null,
        assignedDriverName: driverName.trim() || null,
        assignedVehiclePlate: vehiclePlate.trim().toUpperCase() || null,
        estimatedDistanceKm: distanceKm ? parseFloat(distanceKm) : null,
        estimatedDurationMin: durationMin ? parseInt(durationMin, 10) : null,
      });
      setIsCreateOpen(false);
      setCode('');
      setName('');
      setStartLocation('');
      setEndLocation('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create route');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddStop = async (e: FormEvent) => {
    e.preventDefault();
    if (!stopsRoute || !stopName.trim() || !stopAddress.trim()) return;
    try {
      setIsSubmitting(true);
      setFormError(null);
      await routeService.addStop(stopsRoute.id, {
        name: stopName.trim(),
        address: stopAddress.trim(),
        estimatedArrivalMin: stopEta ? parseInt(stopEta, 10) : null,
      });
      setStopName('');
      setStopAddress('');
      setStopEta('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to add stop');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteStop = async (routeId: string, stopId: string) => {
    try {
      await routeService.deleteStop(routeId, stopId);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete stop');
    }
  };

  const handleStartRun = async (route: CollectionRoute) => {
    try {
      await routeService.startRun(route.id, { status: 'IN_PROGRESS', notes: 'Dispatched from operations console' });
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to start route run');
    }
  };

  const handleCompleteRun = async (routeId: string, runId: string) => {
    try {
      await routeService.updateRun(routeId, runId, {
        status: 'COMPLETED',
        notes: 'Route run completed cleanly',
      });
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to complete route run');
    }
  };

  const handleDeleteRoute = async (route: CollectionRoute) => {
    if (!window.confirm(`Delete route "${route.name}" (${route.code})?`)) return;
    try {
      await routeService.deleteRoute(route.id);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete route');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <RouteIcon className="h-7 w-7 text-emerald-400" />
            Route Management
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Plan collection routes, sequence stops across neighborhoods, assign vehicles and crews,
            and track route run completion history.
          </p>
        </div>

        {canManage && (
          <Button
            onClick={() => {
              setFormError(null);
              setIsCreateOpen(true);
            }}
            className="bg-emerald-600 hover:bg-emerald-500 text-white shrink-0 flex items-center gap-2"
          >
            <Plus className="h-4 w-4" /> Create Route
          </Button>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Active Routes</CardDescription>
            <CardTitle className="text-2xl font-semibold text-white">
              {isLoading ? <Skeleton className="h-8 w-16" /> : metrics.active}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">{routes.length} total planned routes</CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Collection Stops</CardDescription>
            <CardTitle className="text-2xl font-semibold text-emerald-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : metrics.totalStops}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">Sequenced pickup points</CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Routes In Progress</CardDescription>
            <CardTitle className="text-2xl font-semibold text-cyan-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : metrics.inProgress}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">Live active dispatches</CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Completed Runs</CardDescription>
            <CardTitle className="text-2xl font-semibold text-purple-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : metrics.completedRuns}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">Logged route executions</CardContent>
        </Card>
      </div>

      {/* Search Bar */}
      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search routes by code, name, start/end depot, driver, or vehicle..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 bg-slate-800 border-slate-700 text-white placeholder:text-slate-500"
            />
          </div>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-300">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Routes List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : filteredRoutes.length === 0 ? (
        <Card className="bg-slate-900 border-slate-800 py-12 text-center">
          <CardContent className="space-y-2">
            <RouteIcon className="h-12 w-12 text-slate-600 mx-auto" />
            <h3 className="text-lg font-medium text-white">No collection routes found</h3>
            <p className="text-sm text-slate-400">Create your first collection route and add ordered stops.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredRoutes.map((route) => {
            const activeRun = route.runs.find((r) => r.status === 'IN_PROGRESS');
            return (
              <Card key={route.id} className="bg-slate-900 border-slate-800 hover:border-slate-700">
                <CardContent className="p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                        {route.code}
                      </span>
                      <h3 className="text-base font-semibold text-white">{route.name}</h3>
                      <Badge className={ROUTE_STATUS_STYLES[route.status]}>{route.status}</Badge>
                      <Badge variant="outline" className="border-slate-700 text-slate-300 text-[10px]">
                        {route.stops.length} {route.stops.length === 1 ? 'stop' : 'stops'}
                      </Badge>
                    </div>

                    <div className="text-xs text-slate-300 flex flex-wrap items-center gap-2">
                      <Navigation className="h-3.5 w-3.5 text-emerald-400" />
                      <span>{route.startLocation}</span>
                      <span className="text-slate-500">→</span>
                      <span>{route.endLocation}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                      {route.estimatedDistanceKm != null && (
                        <span>Est. Distance: {route.estimatedDistanceKm} km</span>
                      )}
                      {route.estimatedDurationMin != null && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-slate-500" />
                          {route.estimatedDurationMin} min
                        </span>
                      )}
                      {route.assignedVehiclePlate && (
                        <span className="flex items-center gap-1 text-purple-300">
                          <Truck className="h-3.5 w-3.5" />
                          {route.assignedVehiclePlate}
                          {route.assignedDriverName && ` • ${route.assignedDriverName}`}
                        </span>
                      )}
                      {route.serviceArea && <span>Area: {route.serviceArea.name}</span>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setFormError(null);
                        setStopsRoute(route);
                      }}
                      className="border-slate-700 text-slate-200 hover:bg-slate-800 text-xs"
                    >
                      <MapPin className="h-3.5 w-3.5 mr-1 text-emerald-400" /> Stops ({route.stops.length})
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setRunsRoute(route)}
                      className="border-slate-700 text-slate-200 hover:bg-slate-800 text-xs"
                    >
                      <History className="h-3.5 w-3.5 mr-1 text-sky-400" /> Runs ({route.runs.length})
                    </Button>

                    {canManage &&
                      (activeRun ? (
                        <Button
                          size="sm"
                          onClick={() => handleCompleteRun(route.id, activeRun.id)}
                          className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Complete Run
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => handleStartRun(route)}
                          className="bg-cyan-600 hover:bg-cyan-500 text-white text-xs"
                        >
                          <Play className="h-3.5 w-3.5 mr-1" /> Start Run
                        </Button>
                      ))}

                    {canManage && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDeleteRoute(route)}
                        className="border-slate-700 text-red-400 hover:bg-red-950/30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* CREATE ROUTE MODAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <RouteIcon className="h-5 w-5 text-emerald-400" />
                Create Collection Route
              </h2>
              <button onClick={() => setIsCreateOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-300">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleCreateRoute} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="rtCode" className="text-slate-200">Route Code *</Label>
                  <Input
                    id="rtCode"
                    required
                    placeholder="RT-CBD-02"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    className="bg-slate-800 border-slate-700 text-white font-mono"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="rtName" className="text-slate-200">Route Name *</Label>
                  <Input
                    id="rtName"
                    required
                    placeholder="e.g. Westlands North Recycling Loop"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="rtStart" className="text-slate-200">Start Location *</Label>
                  <Input
                    id="rtStart"
                    required
                    placeholder="Depot Yard A"
                    value={startLocation}
                    onChange={(e) => setStartLocation(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rtEnd" className="text-slate-200">End Location *</Label>
                  <Input
                    id="rtEnd"
                    required
                    placeholder="Transfer Station / MRF"
                    value={endLocation}
                    onChange={(e) => setEndLocation(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="rtSa" className="text-slate-200">Service Area</Label>
                  <select
                    id="rtSa"
                    value={serviceAreaId}
                    onChange={(e) => setServiceAreaId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-2 text-xs"
                  >
                    <option value="">Optional zone</option>
                    {serviceAreas.map((sa) => (
                      <option key={sa.id} value={sa.id}>
                        {sa.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rtDist" className="text-slate-200">Est. Distance (km)</Label>
                  <Input
                    id="rtDist"
                    type="number"
                    step="any"
                    placeholder="22.5"
                    value={distanceKm}
                    onChange={(e) => setDistanceKm(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rtDur" className="text-slate-200">Est. Duration (min)</Label>
                  <Input
                    id="rtDur"
                    type="number"
                    placeholder="150"
                    value={durationMin}
                    onChange={(e) => setDurationMin(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="rtTeam" className="text-xs text-slate-300">Team</Label>
                  <Input
                    id="rtTeam"
                    placeholder="Crew Alpha"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="rtDriver" className="text-xs text-slate-300">Driver</Label>
                  <Input
                    id="rtDriver"
                    placeholder="Driver name"
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="rtPlate" className="text-xs text-slate-300">Vehicle Plate</Label>
                  <Input
                    id="rtPlate"
                    placeholder="KDD 412T"
                    value={vehiclePlate}
                    onChange={(e) => setVehiclePlate(e.target.value.toUpperCase())}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)} className="border-slate-700 text-slate-300">
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-500 text-white">
                  {isSubmitting ? 'Creating...' : 'Save Route'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MANAGE STOPS MODAL */}
      {stopsRoute && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-2xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-white">Route Stops: {stopsRoute.name}</h2>
                <p className="text-xs text-slate-400 font-mono">{stopsRoute.code}</p>
              </div>
              <button onClick={() => setStopsRoute(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2">
              {stopsRoute.stops.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">No stops added yet.</p>
              ) : (
                stopsRoute.stops.map((stop) => (
                  <div
                    key={stop.id}
                    className="p-3 rounded bg-slate-950/60 border border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <span className="h-6 w-6 rounded-full bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center text-xs font-bold shrink-0">
                        {stop.stopOrder}
                      </span>
                      <div>
                        <p className="text-sm font-medium text-white">{stop.name}</p>
                        <p className="text-xs text-slate-400">{stop.address}</p>
                        {stop.estimatedArrivalMin != null && (
                          <p className="text-[11px] text-slate-500">ETA +{stop.estimatedArrivalMin} min</p>
                        )}
                      </div>
                    </div>
                    {canManage && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteStop(stopsRoute.id, stop.id)}
                        className="text-red-400 hover:bg-red-950/30 h-7 w-7 p-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                ))
              )}
            </div>

            {canManage && (
              <form onSubmit={handleAddStop} className="space-y-3 pt-3 border-t border-slate-800">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Add Collection Stop
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <Input
                    required
                    placeholder="Stop name *"
                    value={stopName}
                    onChange={(e) => setStopName(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                  <Input
                    required
                    placeholder="Street address *"
                    value={stopAddress}
                    onChange={(e) => setStopAddress(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                  <Input
                    type="number"
                    placeholder="ETA offset (min)"
                    value={stopEta}
                    onChange={(e) => setStopEta(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                </div>
                <div className="flex justify-end">
                  <Button type="submit" size="sm" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs">
                    <Plus className="h-3.5 w-3.5 mr-1" /> Add Stop
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ROUTE RUNS HISTORY MODAL */}
      {runsRoute && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-lg w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-white">Route Execution History</h2>
                <p className="text-xs text-slate-400">{runsRoute.name} ({runsRoute.code})</p>
              </div>
              <button onClick={() => setRunsRoute(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              {runsRoute.runs.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">No runs recorded yet.</p>
              ) : (
                runsRoute.runs.map((run) => (
                  <div key={run.id} className="p-3 rounded bg-slate-950/60 border border-slate-800 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-white">
                        {new Date(run.runDate).toLocaleDateString()}
                      </span>
                      <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 text-[10px]">
                        {run.status}
                      </Badge>
                    </div>
                    <div className="text-xs text-slate-400 flex flex-wrap gap-3">
                      <span>Stops: {run.stopsCompleted}/{run.totalStops}</span>
                      {run.actualDistanceKm != null && <span>{run.actualDistanceKm} km</span>}
                      {run.actualDurationMin != null && <span>{run.actualDurationMin} min</span>}
                      {run.vehiclePlate && <span>{run.vehiclePlate}</span>}
                    </div>
                    {run.notes && <p className="text-xs text-slate-500 italic">{run.notes}</p>}
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-800">
              <Button variant="outline" onClick={() => setRunsRoute(null)} className="border-slate-700 text-slate-300">
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
