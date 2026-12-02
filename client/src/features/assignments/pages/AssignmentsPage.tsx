import { useState, useEffect, useMemo, useCallback, type FormEvent } from 'react';
import {
  Workflow,
  Plus,
  Search,
  Send,
  Play,
  CheckCircle2,
  XCircle,
  Truck,
  Users,
  Route as RouteIcon,
  Clock,
  Calendar,
  X,
  AlertCircle,
  UserCheck,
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
  assignmentService,
  type OperationalAssignment,
  type AssignmentSummary,
  type AssignmentStatus,
} from '@/services/assignment.service';
import { employeeService, type Employee, type CollectionTeam, type ShiftType } from '@/services/employee.service';
import { vehicleService, type Vehicle } from '@/services/vehicle.service';
import { routeService, type CollectionRoute } from '@/services/schedule-route.service';

const STATUS_META: Record<AssignmentStatus, { label: string; className: string }> = {
  SCHEDULED: { label: 'Scheduled', className: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30' },
  DISPATCHED: { label: 'Dispatched', className: 'bg-sky-500/15 text-sky-400 border-sky-500/30' },
  IN_PROGRESS: { label: 'In Progress', className: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30' },
  COMPLETED: { label: 'Completed', className: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
  CANCELLED: { label: 'Cancelled', className: 'bg-slate-600/20 text-slate-400 border-slate-700' },
};

export function AssignmentsPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('assignments:manage');

  const [assignments, setAssignments] = useState<OperationalAssignment[]>([]);
  const [summary, setSummary] = useState<AssignmentSummary | null>(null);
  const [teams, setTeams] = useState<CollectionTeam[]>([]);
  const [drivers, setDrivers] = useState<Employee[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [routes, setRoutes] = useState<CollectionRoute[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Create Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [assignmentDate, setAssignmentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [shiftType, setShiftType] = useState<ShiftType>('MORNING');
  const [startTime, setStartTime] = useState('07:00');
  const [endTime, setEndTime] = useState('12:00');
  const [teamId, setTeamId] = useState('');
  const [driverId, setDriverId] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [routeId, setRouteId] = useState('');
  const [notes, setNotes] = useState('');

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [asnRes, sumRes] = await Promise.all([
        assignmentService.getAssignments(),
        assignmentService.getSummary(),
      ]);
      setAssignments(asnRes.data ?? []);
      setSummary(sumRes.data ?? null);

      const [teamsRes, empsRes, vehRes, rtRes] = await Promise.allSettled([
        employeeService.getTeams(),
        employeeService.getEmployees({ employmentStatus: 'ACTIVE' }),
        vehicleService.getVehicles(),
        routeService.getRoutes(),
      ]);

      if (teamsRes.status === 'fulfilled') setTeams(teamsRes.value.data ?? []);
      if (empsRes.status === 'fulfilled') setDrivers(empsRes.value.data ?? []);
      if (vehRes.status === 'fulfilled') setVehicles(vehRes.value.data ?? []);
      if (rtRes.status === 'fulfilled') setRoutes(rtRes.value.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load operational assignments');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredAssignments = useMemo(() => {
    return assignments.filter((a) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        q === '' ||
        a.assignmentCode.toLowerCase().includes(q) ||
        a.title.toLowerCase().includes(q) ||
        (a.team && a.team.name.toLowerCase().includes(q)) ||
        (a.driver && `${a.driver.firstName} ${a.driver.lastName}`.toLowerCase().includes(q)) ||
        (a.vehicle && a.vehicle.registrationNumber.toLowerCase().includes(q)) ||
        (a.route && a.route.name.toLowerCase().includes(q));

      const matchesStatus = statusFilter === 'ALL' || a.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [assignments, search, statusFilter]);

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Assignment title is required.');
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError(null);
      await assignmentService.createAssignment({
        title: title.trim(),
        assignmentDate,
        shiftType,
        startTime,
        endTime,
        teamId: teamId || null,
        driverId: driverId || null,
        vehicleId: vehicleId || null,
        routeId: routeId || null,
        notes: notes.trim() || undefined,
      });
      setIsCreateOpen(false);
      setTitle('');
      setNotes('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create operational assignment');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTransition = async (id: string, action: 'dispatch' | 'start' | 'complete' | 'cancel') => {
    try {
      if (action === 'dispatch') await assignmentService.dispatch(id);
      if (action === 'start') await assignmentService.start(id);
      if (action === 'complete') await assignmentService.complete(id, 'Completed via dispatch console');
      if (action === 'cancel') await assignmentService.cancel(id, 'Cancelled by dispatch');
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Status update failed');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Workflow className="h-7 w-7 text-emerald-400" />
            Operational Assignments & Dispatch
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Dispatch collection teams, licensed drivers, and available vehicles to routes and
            requests with live conflict & fleet availability protection.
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
            <Plus className="h-4 w-4" /> New Dispatch Assignment
          </Button>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Active Dispatches</CardDescription>
            <CardTitle className="text-2xl font-semibold text-white">
              {isLoading ? <Skeleton className="h-8 w-16" /> : summary?.activeCount ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">
            {summary?.byStatus.SCHEDULED ?? 0} scheduled • {summary?.byStatus.DISPATCHED ?? 0} dispatched
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">In Progress On-Route</CardDescription>
            <CardTitle className="text-2xl font-semibold text-cyan-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : summary?.byStatus.IN_PROGRESS ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">Active field units currently deployed</CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Completed Shifts</CardDescription>
            <CardTitle className="text-2xl font-semibold text-emerald-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : summary?.byStatus.COMPLETED ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">Vehicles released back to fleet pool</CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Total Assignments</CardDescription>
            <CardTitle className="text-2xl font-semibold text-purple-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : summary?.totalAssignments ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">
            {summary?.byStatus.CANCELLED ?? 0} cancelled
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="p-4 space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search by code, title, driver, vehicle plate, team, or route..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 bg-slate-800 border-slate-700 text-white placeholder:text-slate-500"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'SCHEDULED', 'DISPATCHED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const).map(
              (st) => (
                <Button
                  key={st}
                  size="sm"
                  variant={statusFilter === st ? 'default' : 'outline'}
                  onClick={() => setStatusFilter(st)}
                  className={
                    statusFilter === st
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white h-7 text-xs'
                      : 'border-slate-700 text-slate-300 hover:bg-slate-800 h-7 text-xs'
                  }
                >
                  {st === 'ALL' ? 'All Statuses' : STATUS_META[st].label}
                </Button>
              )
            )}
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

      {/* Assignments List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : filteredAssignments.length === 0 ? (
        <Card className="bg-slate-900 border-slate-800 py-12 text-center">
          <CardContent className="space-y-2">
            <Workflow className="h-12 w-12 text-slate-600 mx-auto" />
            <h3 className="text-lg font-medium text-white">No operational assignments found</h3>
            <p className="text-sm text-slate-400">Create a dispatch assignment to deploy your teams and fleet.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredAssignments.map((item) => (
            <Card key={item.id} className="bg-slate-900 border-slate-800 hover:border-slate-700">
              <CardContent className="p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                      {item.assignmentCode}
                    </span>
                    <h3 className="text-base font-semibold text-white">{item.title}</h3>
                    <Badge className={STATUS_META[item.status].className}>
                      {STATUS_META[item.status].label}
                    </Badge>
                    <Badge variant="outline" className="border-slate-700 text-slate-400 text-[10px]">
                      {item.shiftType}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                    <span className="flex items-center gap-1 text-slate-200">
                      <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                      {new Date(item.assignmentDate).toLocaleDateString()}
                    </span>
                    <span className="flex items-center gap-1 text-emerald-300 font-medium">
                      <Clock className="h-3.5 w-3.5" />
                      {item.startTime} – {item.endTime}
                    </span>
                    {item.team && (
                      <span className="flex items-center gap-1 text-purple-300">
                        <Users className="h-3.5 w-3.5" /> {item.team.name}
                      </span>
                    )}
                    {item.driver && (
                      <span className="flex items-center gap-1 text-sky-300">
                        <UserCheck className="h-3.5 w-3.5" /> {item.driver.firstName} {item.driver.lastName}
                      </span>
                    )}
                    {item.vehicle && (
                      <span className="flex items-center gap-1 font-mono text-amber-300">
                        <Truck className="h-3.5 w-3.5" /> {item.vehicle.registrationNumber}
                      </span>
                    )}
                    {item.route && (
                      <span className="flex items-center gap-1 text-indigo-300">
                        <RouteIcon className="h-3.5 w-3.5" /> {item.route.name}
                      </span>
                    )}
                  </div>
                </div>

                {canManage && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {item.status === 'SCHEDULED' && (
                      <Button
                        size="sm"
                        onClick={() => handleTransition(item.id, 'dispatch')}
                        className="bg-sky-600 hover:bg-sky-500 text-white text-xs"
                      >
                        <Send className="h-3.5 w-3.5 mr-1" /> Dispatch
                      </Button>
                    )}
                    {(item.status === 'SCHEDULED' || item.status === 'DISPATCHED') && (
                      <Button
                        size="sm"
                        onClick={() => handleTransition(item.id, 'start')}
                        className="bg-cyan-600 hover:bg-cyan-500 text-white text-xs"
                      >
                        <Play className="h-3.5 w-3.5 mr-1" /> Start
                      </Button>
                    )}
                    {(item.status === 'DISPATCHED' || item.status === 'IN_PROGRESS') && (
                      <Button
                        size="sm"
                        onClick={() => handleTransition(item.id, 'complete')}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Complete
                      </Button>
                    )}
                    {(item.status === 'SCHEDULED' || item.status === 'DISPATCHED') && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleTransition(item.id, 'cancel')}
                        className="border-slate-700 text-slate-400 hover:bg-slate-800 text-xs"
                      >
                        <XCircle className="h-3.5 w-3.5 mr-1" /> Cancel
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* CREATE DISPATCH MODAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Workflow className="h-5 w-5 text-emerald-400" /> Create Operational Dispatch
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

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="asnTitle" className="text-slate-200">Dispatch Title *</Label>
                <Input
                  id="asnTitle"
                  required
                  placeholder="e.g. Westlands Afternoon Commercial Run"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="asnDate" className="text-slate-200">Date *</Label>
                  <Input
                    id="asnDate"
                    type="date"
                    required
                    value={assignmentDate}
                    onChange={(e) => setAssignmentDate(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="asnStart" className="text-slate-200">Start *</Label>
                  <Input
                    id="asnStart"
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="asnEnd" className="text-slate-200">End *</Label>
                  <Input
                    id="asnEnd"
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="asnTeam" className="text-slate-200">Collection Team</Label>
                  <select
                    id="asnTeam"
                    value={teamId}
                    onChange={(e) => setTeamId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-2 text-xs"
                  >
                    <option value="">Select team...</option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.teamCode})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="asnDriver" className="text-slate-200">Driver / Lead</Label>
                  <select
                    id="asnDriver"
                    value={driverId}
                    onChange={(e) => setDriverId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-2 text-xs"
                  >
                    <option value="">Select active employee...</option>
                    {drivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.firstName} {d.lastName} ({d.position})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="asnVeh" className="text-slate-200">Fleet Vehicle</Label>
                  <select
                    id="asnVeh"
                    value={vehicleId}
                    onChange={(e) => setVehicleId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-2 text-xs"
                  >
                    <option value="">Select vehicle...</option>
                    {vehicles.map((v) => (
                      <option
                        key={v.id}
                        value={v.id}
                        disabled={v.status === 'UNDER_MAINTENANCE' || v.status === 'OUT_OF_SERVICE'}
                      >
                        {v.registrationNumber} — {v.make} {v.model} ({v.status})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="asnRoute" className="text-slate-200">Collection Route</Label>
                  <select
                    id="asnRoute"
                    value={routeId}
                    onChange={(e) => setRouteId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-2 text-xs"
                  >
                    <option value="">Optional route...</option>
                    {routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="asnShift" className="text-slate-200">Shift</Label>
                  <select
                    id="asnShift"
                    value={shiftType}
                    onChange={(e) => setShiftType(e.target.value as ShiftType)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-2 text-xs"
                  >
                    <option value="MORNING">Morning</option>
                    <option value="AFTERNOON">Afternoon</option>
                    <option value="NIGHT">Night</option>
                    <option value="ROTATIONAL">Rotational</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="asnNotes" className="text-slate-200">Dispatch Notes</Label>
                  <Input
                    id="asnNotes"
                    placeholder="Instructions for crew"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)} className="border-slate-700 text-slate-300">
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-500 text-white">
                  {isSubmitting ? 'Creating...' : 'Create Dispatch'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
