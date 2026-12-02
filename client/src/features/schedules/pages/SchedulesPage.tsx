import { useState, useEffect, useMemo, useCallback, type FormEvent } from 'react';
import {
  CalendarDays,
  Plus,
  Search,
  Clock,
  Truck,
  Pause,
  Play,
  Trash2,
  X,
  AlertCircle,
  Route as RouteIcon,
  Calendar as CalendarIcon,
  ListChecks,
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
  scheduleService,
  routeService,
  type CollectionSchedule,
  type ScheduleCalendarDay,
  type CollectionRoute,
  type ScheduleFrequency,
  type ScheduleTargetType,
  type ScheduleStatus,
} from '@/services/schedule-route.service';
import { wasteService, type WasteCategory } from '@/services/waste.service';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const STATUS_BADGES: Record<ScheduleStatus, string> = {
  ACTIVE: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  PAUSED: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  COMPLETED: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  CANCELLED: 'bg-slate-500/20 text-slate-400 border-slate-600',
};

export function SchedulesPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('schedules:manage');

  const [activeTab, setActiveTab] = useState<'list' | 'calendar'>('list');
  const [schedules, setSchedules] = useState<CollectionSchedule[]>([]);
  const [calendar, setCalendar] = useState<ScheduleCalendarDay[]>([]);
  const [routes, setRoutes] = useState<CollectionRoute[]>([]);
  const [categories, setCategories] = useState<WasteCategory[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [frequencyFilter, setFrequencyFilter] = useState<string>('ALL');

  // Create Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [frequency, setFrequency] = useState<ScheduleFrequency>('WEEKLY');
  const [targetType, setTargetType] = useState<ScheduleTargetType>('ROUTE');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([1, 3, 5]);
  const [dayOfMonth, setDayOfMonth] = useState('1');
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('11:00');
  const [routeId, setRouteId] = useState('');
  const [wasteCategoryId, setWasteCategoryId] = useState('');
  const [teamName, setTeamName] = useState('');
  const [driverName, setDriverName] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [schRes, calRes] = await Promise.all([
        scheduleService.getSchedules(),
        scheduleService.getCalendar(7),
      ]);
      setSchedules(schRes.data ?? []);
      setCalendar(calRes.data ?? []);

      try {
        const routesRes = await routeService.getRoutes();
        setRoutes(routesRes.data ?? []);
      } catch {
        setRoutes([]);
      }

      try {
        const catsRes = await wasteService.getCategories();
        setCategories(catsRes.data ?? []);
      } catch {
        setCategories([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load collection schedules');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredSchedules = useMemo(() => {
    return schedules.filter((sch) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        q === '' ||
        sch.title.toLowerCase().includes(q) ||
        sch.scheduleCode.toLowerCase().includes(q) ||
        (sch.assignedTeamName && sch.assignedTeamName.toLowerCase().includes(q)) ||
        (sch.assignedDriverName && sch.assignedDriverName.toLowerCase().includes(q)) ||
        (sch.assignedVehiclePlate && sch.assignedVehiclePlate.toLowerCase().includes(q)) ||
        (sch.route && sch.route.name.toLowerCase().includes(q));

      const matchesFreq = frequencyFilter === 'ALL' || sch.frequency === frequencyFilter;
      return matchesSearch && matchesFreq;
    });
  }, [schedules, search, frequencyFilter]);

  const metrics = useMemo(() => {
    const active = schedules.filter((s) => s.status === 'ACTIVE').length;
    const daily = schedules.filter((s) => s.frequency === 'DAILY' && s.status === 'ACTIVE').length;
    const weekly = schedules.filter(
      (s) => (s.frequency === 'WEEKLY' || s.frequency === 'BIWEEKLY') && s.status === 'ACTIVE'
    ).length;
    const upcomingRuns = calendar.reduce((sum, day) => sum + day.events.length, 0);
    return { active, daily, weekly, upcomingRuns };
  }, [schedules, calendar]);

  const toggleDay = (dayIdx: number) => {
    setDaysOfWeek((prev) =>
      prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx].sort((a, b) => a - b)
    );
  };

  const handleCreateSchedule = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Schedule title is required.');
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError(null);
      await scheduleService.createSchedule({
        title: title.trim(),
        frequency,
        targetType,
        daysOfWeek: frequency === 'MONTHLY' || frequency === 'ONE_TIME' ? [] : daysOfWeek,
        dayOfMonth: frequency === 'MONTHLY' ? Number(dayOfMonth) : null,
        startTime,
        endTime,
        routeId: routeId || null,
        wasteCategoryId: wasteCategoryId || null,
        assignedTeamName: teamName.trim() || null,
        assignedDriverName: driverName.trim() || null,
        assignedVehiclePlate: vehiclePlate.trim().toUpperCase() || null,
      });
      setIsCreateOpen(false);
      setTitle('');
      setTeamName('');
      setDriverName('');
      setVehiclePlate('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create schedule');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (sch: CollectionSchedule) => {
    const nextStatus: ScheduleStatus = sch.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    try {
      await scheduleService.updateSchedule(sch.id, { status: nextStatus });
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Unable to change schedule status');
    }
  };

  const handleDeleteSchedule = async (sch: CollectionSchedule) => {
    if (!window.confirm(`Delete schedule "${sch.title}" (${sch.scheduleCode})?`)) return;
    try {
      await scheduleService.deleteSchedule(sch.id);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete schedule');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <CalendarDays className="h-7 w-7 text-emerald-400" />
            Schedule Management
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Configure daily, weekly, and monthly recurring waste collection schedules with automated
            vehicle, driver, and route conflict prevention.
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
            <Plus className="h-4 w-4" /> Create Schedule
          </Button>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Active Schedules</CardDescription>
            <CardTitle className="text-2xl font-semibold text-emerald-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : metrics.active}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">{schedules.length} total configured</CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Daily Operations</CardDescription>
            <CardTitle className="text-2xl font-semibold text-white">
              {isLoading ? <Skeleton className="h-8 w-16" /> : metrics.daily}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">High-frequency public & market sweeps</CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Weekly / Biweekly</CardDescription>
            <CardTitle className="text-2xl font-semibold text-sky-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : metrics.weekly}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">Recurring commercial & zone pickups</CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Next 7 Days Runs</CardDescription>
            <CardTitle className="text-2xl font-semibold text-purple-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : metrics.upcomingRuns}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">Scheduled dispatches in calendar</CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-800 pb-3">
        <Button
          variant={activeTab === 'list' ? 'default' : 'ghost'}
          onClick={() => setActiveTab('list')}
          className={
            activeTab === 'list'
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }
        >
          <ListChecks className="h-4 w-4 mr-2" /> Schedule Directory ({schedules.length})
        </Button>
        <Button
          variant={activeTab === 'calendar' ? 'default' : 'ghost'}
          onClick={() => setActiveTab('calendar')}
          className={
            activeTab === 'calendar'
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }
        >
          <CalendarIcon className="h-4 w-4 mr-2" /> 7-Day Calendar
        </Button>
      </div>

      {error && (
        <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-300">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* TAB 1: SCHEDULE LIST */}
      {activeTab === 'list' && (
        <div className="space-y-4">
          <Card className="bg-slate-900 border-slate-800">
            <CardContent className="p-4 flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search schedules by title, code, route, driver, or vehicle..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 bg-slate-800 border-slate-700 text-white placeholder:text-slate-500"
                />
              </div>
              <select
                aria-label="Filter by Frequency"
                value={frequencyFilter}
                onChange={(e) => setFrequencyFilter(e.target.value)}
                className="bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-xs"
              >
                <option value="ALL">All Frequencies</option>
                <option value="DAILY">Daily</option>
                <option value="WEEKLY">Weekly</option>
                <option value="BIWEEKLY">Biweekly</option>
                <option value="MONTHLY">Monthly</option>
                <option value="ONE_TIME">One-Time</option>
              </select>
            </CardContent>
          </Card>

          {isLoading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
          ) : filteredSchedules.length === 0 ? (
            <Card className="bg-slate-900 border-slate-800 py-12 text-center">
              <CardContent className="space-y-2">
                <CalendarDays className="h-12 w-12 text-slate-600 mx-auto" />
                <h3 className="text-lg font-medium text-white">No schedules found</h3>
                <p className="text-sm text-slate-400">Create a recurring schedule to automate collection cycles.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredSchedules.map((sch) => (
                <Card key={sch.id} className="bg-slate-900 border-slate-800 hover:border-slate-700">
                  <CardContent className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-2 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                          {sch.scheduleCode}
                        </span>
                        <h3 className="text-base font-semibold text-white">{sch.title}</h3>
                        <Badge className={STATUS_BADGES[sch.status]}>{sch.status}</Badge>
                        <Badge className="bg-indigo-500/15 text-indigo-300 border-indigo-500/30 text-[10px]">
                          {sch.frequency}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                        <span className="flex items-center gap-1 text-emerald-300 font-medium">
                          <Clock className="h-3.5 w-3.5" />
                          {sch.startTime} – {sch.endTime}
                        </span>
                        {sch.daysOfWeek.length > 0 && (
                          <span className="flex items-center gap-1">
                            {sch.daysOfWeek.map((d) => (
                              <span
                                key={d}
                                className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-medium"
                              >
                                {DAY_LABELS[d]}
                              </span>
                            ))}
                          </span>
                        )}
                        {sch.frequency === 'MONTHLY' && sch.dayOfMonth && (
                          <span>Day {sch.dayOfMonth} of every month</span>
                        )}
                        {sch.route && (
                          <span className="flex items-center gap-1 text-sky-300">
                            <RouteIcon className="h-3.5 w-3.5" />
                            {sch.route.name} ({sch.route.code})
                          </span>
                        )}
                        {sch.assignedVehiclePlate && (
                          <span className="flex items-center gap-1 text-purple-300">
                            <Truck className="h-3.5 w-3.5" />
                            {sch.assignedVehiclePlate}
                            {sch.assignedDriverName && ` • ${sch.assignedDriverName}`}
                          </span>
                        )}
                      </div>
                    </div>

                    {canManage && (
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleToggleStatus(sch)}
                          className="border-slate-700 text-slate-200 hover:bg-slate-800 text-xs"
                        >
                          {sch.status === 'ACTIVE' ? (
                            <>
                              <Pause className="h-3.5 w-3.5 mr-1 text-amber-400" /> Pause
                            </>
                          ) : (
                            <>
                              <Play className="h-3.5 w-3.5 mr-1 text-emerald-400" /> Resume
                            </>
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDeleteSchedule(sch)}
                          className="border-slate-700 text-red-400 hover:bg-red-950/30"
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

      {/* TAB 2: 7-DAY CALENDAR */}
      {activeTab === 'calendar' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-3">
          {calendar.map((day) => (
            <Card key={day.date} className="bg-slate-900 border-slate-800 flex flex-col">
              <CardHeader className="p-3 pb-2 border-b border-slate-800">
                <CardDescription className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">
                  {DAY_LABELS[day.dayOfWeek]}
                </CardDescription>
                <CardTitle className="text-sm text-white font-mono">{day.date}</CardTitle>
              </CardHeader>
              <CardContent className="p-2.5 space-y-2 flex-1">
                {day.events.length === 0 ? (
                  <p className="text-[11px] text-slate-600 italic text-center py-4">No runs</p>
                ) : (
                  day.events.map((ev) => (
                    <div
                      key={`${day.date}-${ev.scheduleId}`}
                      className="p-2 rounded bg-slate-950/70 border border-slate-800 space-y-1 text-xs"
                    >
                      <div className="font-mono text-[10px] text-emerald-400">
                        {ev.startTime} – {ev.endTime}
                      </div>
                      <div className="font-medium text-white leading-tight">{ev.title}</div>
                      {ev.assignedVehiclePlate && (
                        <div className="text-[10px] text-purple-300 font-mono">
                          {ev.assignedVehiclePlate}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* CREATE SCHEDULE MODAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-emerald-400" />
                Create Collection Schedule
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

            <form onSubmit={handleCreateSchedule} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="schTitle" className="text-slate-200">Schedule Title *</Label>
                <Input
                  id="schTitle"
                  required
                  placeholder="e.g. Westlands Morning Recyclables Run"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="schFreq" className="text-slate-200">Frequency</Label>
                  <select
                    id="schFreq"
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as ScheduleFrequency)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    <option value="DAILY">Daily</option>
                    <option value="WEEKLY">Weekly</option>
                    <option value="BIWEEKLY">Biweekly</option>
                    <option value="MONTHLY">Monthly</option>
                    <option value="ONE_TIME">One-Time</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="schTarget" className="text-slate-200">Target Scope</Label>
                  <select
                    id="schTarget"
                    value={targetType}
                    onChange={(e) => setTargetType(e.target.value as ScheduleTargetType)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    <option value="ROUTE">Collection Route</option>
                    <option value="NEIGHBORHOOD">Neighborhood</option>
                    <option value="SERVICE_AREA">Service Area</option>
                    <option value="CUSTOMER">Customer-Specific</option>
                  </select>
                </div>
              </div>

              {(frequency === 'DAILY' || frequency === 'WEEKLY' || frequency === 'BIWEEKLY') && (
                <div className="space-y-1.5">
                  <Label className="text-slate-200">Operating Days</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {DAY_LABELS.map((label, idx) => (
                      <button
                        type="button"
                        key={label}
                        onClick={() => toggleDay(idx)}
                        className={`px-2.5 py-1 rounded text-xs font-medium border ${
                          daysOfWeek.includes(idx)
                            ? 'bg-emerald-600 text-white border-emerald-500'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {frequency === 'MONTHLY' && (
                <div className="space-y-1.5">
                  <Label htmlFor="schDom" className="text-slate-200">Day of Month (1–31)</Label>
                  <Input
                    id="schDom"
                    type="number"
                    min="1"
                    max="31"
                    value={dayOfMonth}
                    onChange={(e) => setDayOfMonth(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="schStart" className="text-slate-200">Start Time *</Label>
                  <Input
                    id="schStart"
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="schEnd" className="text-slate-200">End Time *</Label>
                  <Input
                    id="schEnd"
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="schRoute" className="text-slate-200">Collection Route</Label>
                  <select
                    id="schRoute"
                    value={routeId}
                    onChange={(e) => setRouteId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    <option value="">Unlinked / Custom Area</option>
                    {routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="schCat" className="text-slate-200">Waste Stream</Label>
                  <select
                    id="schCat"
                    value={wasteCategoryId}
                    onChange={(e) => setWasteCategoryId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    <option value="">Mixed / All Streams</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="schTeam" className="text-xs text-slate-300">Team Name</Label>
                  <Input
                    id="schTeam"
                    placeholder="Crew Alpha"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="schDriver" className="text-xs text-slate-300">Driver Name</Label>
                  <Input
                    id="schDriver"
                    placeholder="Driver full name"
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="schPlate" className="text-xs text-slate-300">Vehicle Plate</Label>
                  <Input
                    id="schPlate"
                    placeholder="KDD 412T"
                    value={vehiclePlate}
                    onChange={(e) => setVehiclePlate(e.target.value.toUpperCase())}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCreateOpen(false)}
                  className="border-slate-700 text-slate-300"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  {isSubmitting ? 'Saving...' : 'Save Schedule'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
