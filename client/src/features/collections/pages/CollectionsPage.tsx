import { useState, useEffect, useMemo, useCallback, type FormEvent } from 'react';
import {
  ClipboardList,
  Plus,
  Search,
  CheckCircle2,
  Calendar,
  Truck,
  Play,
  Flag,
  XCircle,
  AlertTriangle,
  Clock,
  MapPin,
  Scale,
  History,
  X,
  AlertCircle,
  Users,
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
  collectionService,
  type CollectionRequest,
  type CollectionSummary,
  type CollectionStatus,
  type CollectionPriority,
  type CollectionRequestType,
} from '@/services/collection.service';
import { wasteService, type WasteCategory, type MassUnit, type DisposalMethod } from '@/services/waste.service';
import { customerService, type Customer } from '@/services/customer.service';

const STATUS_META: Record<CollectionStatus, { label: string; className: string }> = {
  PENDING: { label: 'Pending Review', className: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
  APPROVED: { label: 'Approved', className: 'bg-sky-500/15 text-sky-400 border-sky-500/30' },
  SCHEDULED: { label: 'Scheduled', className: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30' },
  ASSIGNED: { label: 'Assigned', className: 'bg-purple-500/15 text-purple-400 border-purple-500/30' },
  IN_PROGRESS: { label: 'In Progress', className: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30' },
  COMPLETED: { label: 'Completed', className: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
  CANCELLED: { label: 'Cancelled', className: 'bg-slate-500/20 text-slate-400 border-slate-600' },
  FAILED: { label: 'Failed', className: 'bg-rose-500/15 text-rose-400 border-rose-500/30' },
};

const PRIORITY_STYLES: Record<CollectionPriority, string> = {
  LOW: 'bg-slate-800 text-slate-400 border-slate-700',
  NORMAL: 'bg-slate-800 text-slate-200 border-slate-700',
  HIGH: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  URGENT: 'bg-rose-500/20 text-rose-400 border-rose-500/40',
};

export function CollectionsPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('collections:create');
  const canApprove = hasPermission('collections:approve');
  const canUpdate = hasPermission('collections:update');

  const [collections, setCollections] = useState<CollectionRequest[]>([]);
  const [summary, setSummary] = useState<CollectionSummary | null>(null);
  const [categories, setCategories] = useState<WasteCategory[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');

  // Active modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [schedulingItem, setSchedulingItem] = useState<CollectionRequest | null>(null);
  const [assigningItem, setAssigningItem] = useState<CollectionRequest | null>(null);
  const [completingItem, setCompletingItem] = useState<CollectionRequest | null>(null);
  const [reasonModal, setReasonModal] = useState<{ item: CollectionRequest; mode: 'cancel' | 'fail' } | null>(null);
  const [detailItem, setDetailItem] = useState<CollectionRequest | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Create Request Form State
  const [reqType, setReqType] = useState<CollectionRequestType>('CUSTOMER_REQUEST');
  const [reqPriority, setReqPriority] = useState<CollectionPriority>('NORMAL');
  const [reqCustomerId, setReqCustomerId] = useState('');
  const [reqCategoryId, setReqCategoryId] = useState('');
  const [reqLocation, setReqLocation] = useState('');
  const [reqEstQty, setReqEstQty] = useState('');
  const [reqEstUnit, setReqEstUnit] = useState<MassUnit>('KG');
  const [reqNotes, setReqNotes] = useState('');

  // Schedule Form State
  const [schedDate, setSchedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [schedSlot, setSchedSlot] = useState('08:00 - 11:00');

  // Assign Form State
  const [assignTeam, setAssignTeam] = useState('');
  const [assignDriver, setAssignDriver] = useState('');
  const [assignPlate, setAssignPlate] = useState('');

  // Complete Form State
  const [compQty, setCompQty] = useState('');
  const [compUnit, setCompUnit] = useState<MassUnit>('KG');
  const [compNotes, setCompNotes] = useState('');
  const [compRecordWaste, setCompRecordWaste] = useState(true);
  const [compDisposalMethod, setCompDisposalMethod] = useState<DisposalMethod>('PENDING');
  const [compDisposalFacility, setCompDisposalFacility] = useState('');

  // Cancel / Fail Reason State
  const [reasonText, setReasonText] = useState('');

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [colRes, sumRes] = await Promise.all([
        collectionService.getCollections({ pageSize: 100 }),
        collectionService.getSummary(),
      ]);
      setCollections(colRes.data?.items ?? []);
      setSummary(sumRes.data ?? null);

      try {
        const catsRes = await wasteService.getCategories();
        const list = catsRes.data ?? [];
        setCategories(list);
        if (list.length > 0) {
          setReqCategoryId((prev) => prev || list[0].id);
        }
      } catch {
        setCategories([]);
      }

      try {
        const custRes = await customerService.getCustomers({ pageSize: 100 });
        setCustomers(custRes.data?.items ?? []);
      } catch {
        setCustomers([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load collection requests');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredCollections = useMemo(() => {
    return collections.filter((item) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        q === '' ||
        item.requestNumber.toLowerCase().includes(q) ||
        item.locationSummary.toLowerCase().includes(q) ||
        item.wasteCategory.name.toLowerCase().includes(q) ||
        (item.customer && item.customer.name.toLowerCase().includes(q)) ||
        (item.assignedTeamName && item.assignedTeamName.toLowerCase().includes(q)) ||
        (item.assignedVehiclePlate && item.assignedVehiclePlate.toLowerCase().includes(q));

      const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
      const matchesPriority = priorityFilter === 'ALL' || item.priority === priorityFilter;
      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [collections, search, statusFilter, priorityFilter]);

  const handleOpenCreate = () => {
    setReqType('CUSTOMER_REQUEST');
    setReqPriority('NORMAL');
    setReqCustomerId('');
    setReqLocation('');
    setReqEstQty('');
    setReqEstUnit('KG');
    setReqNotes('');
    setFormError(null);
    setIsCreateOpen(true);
  };

  const handleCustomerChange = (customerId: string) => {
    setReqCustomerId(customerId);
    const found = customers.find((c) => c.id === customerId);
    if (found && !reqLocation.trim()) {
      const primary = found.addresses.find((a) => a.isPrimary) ?? found.addresses[0];
      if (primary) {
        setReqLocation(`${found.name} — ${primary.addressLine1}`);
      }
    }
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reqCategoryId || !reqLocation.trim()) {
      setFormError('Waste category and collection location are required.');
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError(null);
      await collectionService.createCollection({
        requestType: reqType,
        priority: reqPriority,
        customerId: reqCustomerId || null,
        wasteCategoryId: reqCategoryId,
        locationSummary: reqLocation.trim(),
        estimatedQuantity: reqEstQty ? parseFloat(reqEstQty) : null,
        estimatedUnit: reqEstUnit,
        notes: reqNotes.trim() || undefined,
      });
      setIsCreateOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create collection request');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApprove = async (item: CollectionRequest) => {
    try {
      await collectionService.approveCollection(item.id, 'Approved via Operations Console');
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to approve request');
    }
  };

  const handleStart = async (item: CollectionRequest) => {
    try {
      await collectionService.startCollection(item.id, 'Collection started on-site');
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to start collection');
    }
  };

  const handleScheduleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!schedulingItem) return;
    try {
      setIsSubmitting(true);
      setFormError(null);
      await collectionService.scheduleCollection(schedulingItem.id, {
        scheduledDate: schedDate,
        scheduledTimeSlot: schedSlot.trim() || undefined,
      });
      setSchedulingItem(null);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to schedule collection');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAssignSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!assigningItem || !assignTeam.trim()) {
      setFormError('Assigned team name is required');
      return;
    }
    try {
      setIsSubmitting(true);
      setFormError(null);
      await collectionService.assignCollection(assigningItem.id, {
        assignedTeamName: assignTeam.trim(),
        assignedDriverName: assignDriver.trim() || undefined,
        assignedVehiclePlate: assignPlate.trim().toUpperCase() || undefined,
      });
      setAssigningItem(null);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to assign team');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenComplete = (item: CollectionRequest) => {
    setCompletingItem(item);
    setCompQty(item.estimatedQuantity ? String(item.estimatedQuantity) : '');
    setCompUnit(item.estimatedUnit ?? 'KG');
    setCompNotes('');
    setCompRecordWaste(true);
    setCompDisposalMethod('PENDING');
    setCompDisposalFacility('');
    setFormError(null);
  };

  const handleCompleteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!completingItem) return;
    const qty = parseFloat(compQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError('Please enter a valid collected weight greater than 0.');
      return;
    }
    try {
      setIsSubmitting(true);
      setFormError(null);
      await collectionService.completeCollection(completingItem.id, {
        actualQuantity: qty,
        actualUnit: compUnit,
        completionNotes: compNotes.trim() || undefined,
        recordWaste: compRecordWaste,
        disposalMethod: compDisposalMethod,
        disposalFacility: compDisposalFacility.trim() || undefined,
      });
      setCompletingItem(null);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to complete collection');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReasonSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reasonModal || reasonText.trim().length < 3) {
      setFormError('Please provide a reason (at least 3 characters).');
      return;
    }
    try {
      setIsSubmitting(true);
      setFormError(null);
      if (reasonModal.mode === 'cancel') {
        await collectionService.cancelCollection(reasonModal.item.id, reasonText.trim());
      } else {
        await collectionService.failCollection(reasonModal.item.id, reasonText.trim());
      }
      setReasonModal(null);
      setReasonText('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenDetails = async (item: CollectionRequest) => {
    try {
      const full = await collectionService.getCollection(item.id);
      setDetailItem(full);
    } catch {
      setDetailItem(item);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <ClipboardList className="h-7 w-7 text-emerald-400" />
            Collection Management
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Orchestrate end-to-end waste collection workflows: request intake, approval, scheduling,
            crew assignment, completion weighing, and audit history.
          </p>
        </div>

        {canCreate && (
          <Button
            onClick={handleOpenCreate}
            className="bg-emerald-600 hover:bg-emerald-500 text-white shrink-0 flex items-center gap-2"
          >
            <Plus className="h-4 w-4" /> New Collection Request
          </Button>
        )}
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Active Pipeline</CardDescription>
            <CardTitle className="text-2xl font-semibold text-white">
              {isLoading ? <Skeleton className="h-8 w-16" /> : summary?.activeRequests ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-amber-400">
            {summary?.byStatus.PENDING ?? 0} pending review & approval
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Scheduled & Dispatched</CardDescription>
            <CardTitle className="text-2xl font-semibold text-cyan-400">
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                (summary?.byStatus.SCHEDULED ?? 0) +
                (summary?.byStatus.ASSIGNED ?? 0) +
                (summary?.byStatus.IN_PROGRESS ?? 0)
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">
            {summary?.byStatus.IN_PROGRESS ?? 0} currently in progress on-site
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Completed Collections</CardDescription>
            <CardTitle className="text-2xl font-semibold text-emerald-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : summary?.byStatus.COMPLETED ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">
            {summary?.completionRatePercent ?? 100}% operational success rate
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Collected Volume</CardDescription>
            <CardTitle className="text-2xl font-semibold text-white">
              {isLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                `${(summary?.totalCollectedTonnes ?? 0).toLocaleString()} t`
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">
            {(summary?.totalCollectedKg ?? 0).toLocaleString()} kg verified mass
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search by request ID, location, customer, crew, or vehicle plate..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 bg-slate-800 border-slate-700 text-white placeholder:text-slate-500"
              />
            </div>

            <select
              aria-label="Filter by Priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-xs"
            >
              <option value="ALL">All Priorities</option>
              <option value="URGENT">Urgent</option>
              <option value="HIGH">High</option>
              <option value="NORMAL">Normal</option>
              <option value="LOW">Low</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'PENDING', 'APPROVED', 'SCHEDULED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'FAILED'] as const).map(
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

      {/* Collection Requests List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-md" />
          ))}
        </div>
      ) : filteredCollections.length === 0 ? (
        <Card className="bg-slate-900 border-slate-800 py-12 text-center">
          <CardContent className="space-y-3">
            <ClipboardList className="h-12 w-12 text-slate-600 mx-auto" />
            <h3 className="text-lg font-medium text-white">No collection requests found</h3>
            <p className="text-sm text-slate-400 max-w-sm mx-auto">
              {search || statusFilter !== 'ALL' || priorityFilter !== 'ALL'
                ? 'Try adjusting your filters or search query.'
                : 'Submit your first municipal or commercial collection request to start dispatching.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredCollections.map((item) => (
            <Card
              key={item.id}
              className="bg-slate-900 border-slate-800 hover:border-slate-700 transition-colors"
            >
              <CardContent className="p-5">
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                  {/* Left: Request Info */}
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-semibold border border-slate-700">
                        {item.requestNumber}
                      </span>
                      <Badge className={STATUS_META[item.status].className}>
                        {STATUS_META[item.status].label}
                      </Badge>
                      <Badge className={`text-[10px] ${PRIORITY_STYLES[item.priority]}`}>
                        {item.priority}
                      </Badge>
                      <Badge
                        className="border text-xs"
                        style={{
                          backgroundColor: `${item.wasteCategory.colorHex}20`,
                          color: item.wasteCategory.colorHex,
                          borderColor: `${item.wasteCategory.colorHex}45`,
                        }}
                      >
                        {item.wasteCategory.name}
                      </Badge>
                      {item.wasteRecord && (
                        <Badge className="bg-emerald-950 text-emerald-300 border-emerald-800 text-[10px] font-mono">
                          Waste Log: {item.wasteRecord.recordNumber}
                        </Badge>
                      )}
                    </div>

                    <div className="text-sm font-medium text-white flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-emerald-400 shrink-0" />
                      <span>{item.locationSummary}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                      {item.customer && (
                        <span className="text-slate-300">
                          Customer: <strong>{item.customer.name}</strong>
                        </span>
                      )}
                      {item.scheduledDate && (
                        <span className="flex items-center gap-1 text-indigo-300">
                          <Calendar className="h-3.5 w-3.5" />
                          {new Date(item.scheduledDate).toLocaleDateString()}
                          {item.scheduledTimeSlot && ` (${item.scheduledTimeSlot})`}
                        </span>
                      )}
                      {item.assignedTeamName && (
                        <span className="flex items-center gap-1 text-purple-300">
                          <Users className="h-3.5 w-3.5" />
                          {item.assignedTeamName}
                          {item.assignedDriverName && ` • ${item.assignedDriverName}`}
                          {item.assignedVehiclePlate && ` [${item.assignedVehiclePlate}]`}
                        </span>
                      )}
                      {item.actualQuantity != null ? (
                        <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                          <Scale className="h-3.5 w-3.5" />
                          Collected: {item.actualQuantity} {item.actualUnit} ({item.actualQuantityKg?.toLocaleString()} kg)
                        </span>
                      ) : item.estimatedQuantity != null ? (
                        <span className="flex items-center gap-1">
                          <Scale className="h-3.5 w-3.5 text-slate-500" />
                          Est: {item.estimatedQuantity} {item.estimatedUnit}
                        </span>
                      ) : null}
                    </div>

                    {item.cancellationReason && (
                      <p className="text-xs text-slate-400 italic">
                        Cancelled: {item.cancellationReason}
                      </p>
                    )}
                    {item.failureReason && (
                      <p className="text-xs text-rose-400 italic">
                        Failure Reason: {item.failureReason}
                      </p>
                    )}
                  </div>

                  {/* Right: Contextual Workflow Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0 self-start xl:self-center">
                    {item.status === 'PENDING' && canApprove && (
                      <Button
                        size="sm"
                        onClick={() => handleApprove(item)}
                        className="bg-sky-600 hover:bg-sky-500 text-white text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Approve
                      </Button>
                    )}

                    {(item.status === 'APPROVED' || item.status === 'SCHEDULED') && canApprove && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setSchedulingItem(item);
                          setSchedDate(
                            item.scheduledDate
                              ? item.scheduledDate.slice(0, 10)
                              : new Date().toISOString().slice(0, 10)
                          );
                          setSchedSlot(item.scheduledTimeSlot ?? '08:00 - 11:00');
                          setFormError(null);
                        }}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs"
                      >
                        <Calendar className="h-3.5 w-3.5 mr-1" />
                        {item.status === 'APPROVED' ? 'Schedule' : 'Reschedule'}
                      </Button>
                    )}

                    {(item.status === 'SCHEDULED' || item.status === 'ASSIGNED') && canUpdate && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setAssigningItem(item);
                          setAssignTeam(item.assignedTeamName ?? '');
                          setAssignDriver(item.assignedDriverName ?? '');
                          setAssignPlate(item.assignedVehiclePlate ?? '');
                          setFormError(null);
                        }}
                        className="bg-purple-600 hover:bg-purple-500 text-white text-xs"
                      >
                        <Truck className="h-3.5 w-3.5 mr-1" />
                        {item.status === 'SCHEDULED' ? 'Assign Team' : 'Reassign'}
                      </Button>
                    )}

                    {item.status === 'ASSIGNED' && canUpdate && (
                      <Button
                        size="sm"
                        onClick={() => handleStart(item)}
                        className="bg-cyan-600 hover:bg-cyan-500 text-white text-xs"
                      >
                        <Play className="h-3.5 w-3.5 mr-1" /> Start
                      </Button>
                    )}

                    {(item.status === 'IN_PROGRESS' || item.status === 'ASSIGNED') && canUpdate && (
                      <Button
                        size="sm"
                        onClick={() => handleOpenComplete(item)}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                      >
                        <Flag className="h-3.5 w-3.5 mr-1" /> Complete
                      </Button>
                    )}

                    {(item.status === 'ASSIGNED' || item.status === 'IN_PROGRESS') && canUpdate && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setReasonModal({ item, mode: 'fail' });
                          setReasonText('');
                          setFormError(null);
                        }}
                        className="border-rose-800 text-rose-400 hover:bg-rose-950/40 text-xs"
                      >
                        <AlertTriangle className="h-3.5 w-3.5 mr-1" /> Fail
                      </Button>
                    )}

                    {['PENDING', 'APPROVED', 'SCHEDULED', 'ASSIGNED'].includes(item.status) && canUpdate && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setReasonModal({ item, mode: 'cancel' });
                          setReasonText('');
                          setFormError(null);
                        }}
                        className="border-slate-700 text-slate-400 hover:bg-slate-800 text-xs"
                      >
                        <XCircle className="h-3.5 w-3.5 mr-1" /> Cancel
                      </Button>
                    )}

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleOpenDetails(item)}
                      className="border-slate-700 text-slate-300 hover:bg-slate-800 text-xs"
                    >
                      <History className="h-3.5 w-3.5 mr-1" /> History
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ---------------- NEW COLLECTION REQUEST MODAL ---------------- */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Plus className="h-5 w-5 text-emerald-400" />
                Create Collection Request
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reqType" className="text-slate-200">Request Type</Label>
                  <select
                    id="reqType"
                    value={reqType}
                    onChange={(e) => setReqType(e.target.value as CollectionRequestType)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    <option value="CUSTOMER_REQUEST">Customer Request</option>
                    <option value="MUNICIPAL_SCHEDULED">Municipal Scheduled</option>
                    <option value="PUBLIC_ON_DEMAND">Public On-Demand</option>
                    <option value="EMERGENCY">Emergency Response</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reqPriority" className="text-slate-200">Priority</Label>
                  <select
                    id="reqPriority"
                    value={reqPriority}
                    onChange={(e) => setReqPriority(e.target.value as CollectionPriority)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    <option value="LOW">Low</option>
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reqCategory" className="text-slate-200">Waste Category *</Label>
                  <select
                    id="reqCategory"
                    required
                    value={reqCategoryId}
                    onChange={(e) => setReqCategoryId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reqCustomer" className="text-slate-200">Customer (Optional)</Label>
                  <select
                    id="reqCustomer"
                    value={reqCustomerId}
                    onChange={(e) => handleCustomerChange(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    <option value="">Public / Non-Customer Site</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.customerNumber})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reqLocation" className="text-slate-200">Collection Location *</Label>
                <Input
                  id="reqLocation"
                  required
                  placeholder="e.g. Grand View Towers Loading Dock B1"
                  value={reqLocation}
                  onChange={(e) => setReqLocation(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reqEstQty" className="text-slate-200">Estimated Quantity</Label>
                  <Input
                    id="reqEstQty"
                    type="number"
                    step="any"
                    min="0.01"
                    placeholder="e.g. 500"
                    value={reqEstQty}
                    onChange={(e) => setReqEstQty(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reqEstUnit" className="text-slate-200">Unit</Label>
                  <select
                    id="reqEstUnit"
                    value={reqEstUnit}
                    onChange={(e) => setReqEstUnit(e.target.value as MassUnit)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    <option value="KG">Kilograms (KG)</option>
                    <option value="TONNE">Tonnes (TONNE)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reqNotes" className="text-slate-200">Access & Operational Notes</Label>
                <Input
                  id="reqNotes"
                  placeholder="Gate code, special bin access, or safety instructions"
                  value={reqNotes}
                  onChange={(e) => setReqNotes(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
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
                  {isSubmitting ? 'Submitting...' : 'Submit Request'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- SCHEDULE MODAL ---------------- */}
      {schedulingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white">Schedule {schedulingItem.requestNumber}</h2>
              <button onClick={() => setSchedulingItem(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleScheduleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="schedDate" className="text-slate-200">Collection Date *</Label>
                <Input
                  id="schedDate"
                  type="date"
                  required
                  value={schedDate}
                  onChange={(e) => setSchedDate(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="schedSlot" className="text-slate-200">Time Window</Label>
                <Input
                  id="schedSlot"
                  placeholder="e.g. 08:00 - 11:00"
                  value={schedSlot}
                  onChange={(e) => setSchedSlot(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button type="button" variant="outline" onClick={() => setSchedulingItem(null)} className="border-slate-700 text-slate-300">
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="bg-indigo-600 hover:bg-indigo-500 text-white">
                  {isSubmitting ? 'Saving...' : 'Confirm Schedule'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- ASSIGN TEAM & VEHICLE MODAL ---------------- */}
      {assigningItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white">Assign Crew ({assigningItem.requestNumber})</h2>
              <button onClick={() => setAssigningItem(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAssignSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="assignTeam" className="text-slate-200">Collection Team *</Label>
                <Input
                  id="assignTeam"
                  required
                  placeholder="e.g. Commercial Crew Alpha"
                  value={assignTeam}
                  onChange={(e) => setAssignTeam(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="assignDriver" className="text-slate-200">Assigned Driver</Label>
                <Input
                  id="assignDriver"
                  placeholder="e.g. Daniel Ochieng"
                  value={assignDriver}
                  onChange={(e) => setAssignDriver(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="assignPlate" className="text-slate-200">Vehicle Registration</Label>
                <Input
                  id="assignPlate"
                  placeholder="e.g. KDD 412T"
                  value={assignPlate}
                  onChange={(e) => setAssignPlate(e.target.value.toUpperCase())}
                  className="bg-slate-800 border-slate-700 text-white font-mono"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button type="button" variant="outline" onClick={() => setAssigningItem(null)} className="border-slate-700 text-slate-300">
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="bg-purple-600 hover:bg-purple-500 text-white">
                  {isSubmitting ? 'Assigning...' : 'Confirm Assignment'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- COMPLETE COLLECTION MODAL ---------------- */}
      {completingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Flag className="h-5 w-5 text-emerald-400" />
                Complete Collection ({completingItem.requestNumber})
              </h2>
              <button onClick={() => setCompletingItem(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-300">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleCompleteSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="compQty" className="text-slate-200">Collected Mass *</Label>
                  <Input
                    id="compQty"
                    type="number"
                    step="any"
                    min="0.01"
                    required
                    placeholder="e.g. 850"
                    value={compQty}
                    onChange={(e) => setCompQty(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="compUnit" className="text-slate-200">Unit *</Label>
                  <select
                    id="compUnit"
                    value={compUnit}
                    onChange={(e) => setCompUnit(e.target.value as MassUnit)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    <option value="KG">Kilograms (KG)</option>
                    <option value="TONNE">Tonnes (TONNE)</option>
                  </select>
                </div>
              </div>

              <label className="text-xs text-slate-300 flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={compRecordWaste}
                  onChange={(e) => setCompRecordWaste(e.target.checked)}
                  className="rounded border-slate-700"
                />
                Automatically create linked Waste Record for reporting
              </label>

              {compRecordWaste && (
                <div className="grid grid-cols-2 gap-3 bg-slate-950/60 p-3 rounded border border-slate-800">
                  <div className="space-y-1">
                    <Label htmlFor="compDispMethod" className="text-xs text-slate-300">Disposal Method</Label>
                    <select
                      id="compDispMethod"
                      value={compDisposalMethod}
                      onChange={(e) => setCompDisposalMethod(e.target.value as DisposalMethod)}
                      className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-8 px-2 text-xs"
                    >
                      <option value="PENDING">Pending Disposal</option>
                      <option value="RECYCLING">Recycling</option>
                      <option value="COMPOSTING">Composting</option>
                      <option value="LANDFILL">Sanitary Landfill</option>
                      <option value="INCINERATION">Incineration</option>
                      <option value="SPECIAL_TREATMENT">Special Treatment</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="compDispFac" className="text-xs text-slate-300">Facility</Label>
                    <Input
                      id="compDispFac"
                      placeholder="Optional facility"
                      value={compDisposalFacility}
                      onChange={(e) => setCompDisposalFacility(e.target.value)}
                      className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="compNotes" className="text-slate-200">Completion Notes</Label>
                <Input
                  id="compNotes"
                  placeholder="Weighbridge ticket or site sign-off remarks"
                  value={compNotes}
                  onChange={(e) => setCompNotes(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button type="button" variant="outline" onClick={() => setCompletingItem(null)} className="border-slate-700 text-slate-300">
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-500 text-white">
                  {isSubmitting ? 'Completing...' : 'Complete Collection'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- CANCEL / FAIL REASON MODAL ---------------- */}
      {reasonModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white">
                {reasonModal.mode === 'cancel' ? 'Cancel Collection' : 'Record Failed Collection'} (
                {reasonModal.item.requestNumber})
              </h2>
              <button onClick={() => setReasonModal(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleReasonSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="reasonInput" className="text-slate-200">
                  {reasonModal.mode === 'cancel' ? 'Cancellation Reason *' : 'Failure Reason *'}
                </Label>
                <Input
                  id="reasonInput"
                  required
                  placeholder={
                    reasonModal.mode === 'cancel'
                      ? 'e.g. Customer requested reschedule'
                      : 'e.g. Site gate locked or contaminated hazardous load'
                  }
                  value={reasonText}
                  onChange={(e) => setReasonText(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button type="button" variant="outline" onClick={() => setReasonModal(null)} className="border-slate-700 text-slate-300">
                  Back
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className={
                    reasonModal.mode === 'fail'
                      ? 'bg-rose-600 hover:bg-rose-500 text-white'
                      : 'bg-slate-700 hover:bg-slate-600 text-white'
                  }
                >
                  {isSubmitting
                    ? 'Saving...'
                    : reasonModal.mode === 'cancel'
                      ? 'Confirm Cancellation'
                      : 'Confirm Failure'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- HISTORY TIMELINE MODAL ---------------- */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-lg w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <History className="h-5 w-5 text-emerald-400" />
                  Collection Timeline: {detailItem.requestNumber}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">{detailItem.locationSummary}</p>
              </div>
              <button onClick={() => setDetailItem(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              {detailItem.history && detailItem.history.length > 0 ? (
                detailItem.history.map((h) => (
                  <div
                    key={h.id}
                    className="p-3 rounded-md bg-slate-950/60 border border-slate-800 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge className={STATUS_META[h.toStatus].className}>
                        {h.fromStatus ? `${h.fromStatus} → ${h.toStatus}` : h.toStatus}
                      </Badge>
                      <span className="text-[11px] text-slate-500 flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(h.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {h.reason && <p className="text-xs text-slate-300">{h.reason}</p>}
                    {h.changedBy && (
                      <p className="text-[11px] text-slate-500">
                        By {h.changedBy.firstName} {h.changedBy.lastName}
                      </p>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500 text-center py-4">No status transitions recorded.</p>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-800">
              <Button variant="outline" onClick={() => setDetailItem(null)} className="border-slate-700 text-slate-300">
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
