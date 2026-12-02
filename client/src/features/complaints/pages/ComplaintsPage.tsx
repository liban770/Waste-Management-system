import { useState, useEffect, useMemo, useCallback, type FormEvent } from 'react';
import {
  MessageSquareWarning,
  Plus,
  Search,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  MessageSquare,
  Users,
  ExternalLink,
  X,
  AlertCircle,
  Send,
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
  complaintService,
  type Complaint,
  type ComplaintSummary,
  type ComplaintCategory,
  type ComplaintSeverity,
  type ComplaintStatus,
} from '@/services/complaint.service';
import { employeeService, type CollectionTeam } from '@/services/employee.service';

const SEVERITY_STYLES: Record<ComplaintSeverity, string> = {
  LOW: 'bg-slate-800 text-slate-300 border-slate-700',
  MEDIUM: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  HIGH: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  CRITICAL: 'bg-rose-500/20 text-rose-400 border-rose-500/40',
};

const STATUS_STYLES: Record<ComplaintStatus, string> = {
  OPEN: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  UNDER_INVESTIGATION: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
  ASSIGNED: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  IN_PROGRESS: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
  RESOLVED: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  CLOSED: 'bg-slate-600/20 text-slate-300 border-slate-600',
  REJECTED: 'bg-rose-900/30 text-rose-400 border-rose-800',
};

const CATEGORY_LABELS: Record<ComplaintCategory, string> = {
  MISSED_COLLECTION: 'Missed Collection',
  ILLEGAL_DUMPING: 'Illegal Dumping',
  OVERFLOWING_BIN: 'Overflowing Bin',
  DAMAGED_BIN: 'Damaged Bin',
  BILLING_DISPUTE: 'Billing Dispute',
  HAZARDOUS_SPILL: 'Hazardous Spill',
  ODOR_NUISANCE: 'Odor Nuisance',
  STAFF_CONDUCT: 'Staff Conduct',
  OTHER: 'Other',
};

export function ComplaintsPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('complaints:create');
  const canManage = hasPermission('complaints:manage');

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [summary, setSummary] = useState<ComplaintSummary | null>(null);
  const [teams, setTeams] = useState<CollectionTeam[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [typeTab, setTypeTab] = useState<'all' | 'dumping' | 'service'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [detailTicket, setDetailTicket] = useState<Complaint | null>(null);
  const [resolveTicket, setResolveTicket] = useState<Complaint | null>(null);
  const [assignTicket, setAssignTicket] = useState<Complaint | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Create Form State
  const [category, setCategory] = useState<ComplaintCategory>('ILLEGAL_DUMPING');
  const [severity, setSeverity] = useState<ComplaintSeverity>('HIGH');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [reporterPhone, setReporterPhone] = useState('');
  const [locationAddress, setLocationAddress] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');

  // Comment / Resolve / Assign States
  const [newComment, setNewComment] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [assignTeamId, setAssignTeamId] = useState('');

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [cmpRes, sumRes] = await Promise.all([
        complaintService.getComplaints(),
        complaintService.getSummary(),
      ]);
      setComplaints(cmpRes.data ?? []);
      setSummary(sumRes.data ?? null);

      try {
        const tRes = await employeeService.getTeams();
        setTeams(tRes.data ?? []);
      } catch {
        setTeams([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load complaints');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredComplaints = useMemo(() => {
    return complaints.filter((c) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        q === '' ||
        c.ticketNumber.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.locationAddress.toLowerCase().includes(q) ||
        c.reporterName.toLowerCase().includes(q);

      const matchesTab =
        typeTab === 'all' ||
        (typeTab === 'dumping' && c.isIllegalDumping) ||
        (typeTab === 'service' && !c.isIllegalDumping);

      const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;
      return matchesSearch && matchesTab && matchesStatus;
    });
  }, [complaints, search, typeTab, statusFilter]);

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || !reporterName.trim() || !locationAddress.trim()) {
      setFormError('Title, description, reporter name, and location are required.');
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError(null);
      await complaintService.createComplaint({
        category,
        severity,
        isIllegalDumping: category === 'ILLEGAL_DUMPING',
        title: title.trim(),
        description: description.trim(),
        reporterName: reporterName.trim(),
        reporterPhone: reporterPhone.trim() || undefined,
        locationAddress: locationAddress.trim(),
        latitude: latitude ? parseFloat(latitude) : null,
        longitude: longitude ? parseFloat(longitude) : null,
      });
      setIsCreateOpen(false);
      setTitle('');
      setDescription('');
      setReporterName('');
      setReporterPhone('');
      setLocationAddress('');
      setLatitude('');
      setLongitude('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to submit report');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenDetail = async (item: Complaint) => {
    try {
      const full = await complaintService.getComplaint(item.id);
      setDetailTicket(full);
    } catch {
      setDetailTicket(item);
    }
    setNewComment('');
  };

  const handleAddComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!detailTicket || !newComment.trim()) return;
    try {
      setIsSubmitting(true);
      await complaintService.addComment(detailTicket.id, { comment: newComment.trim(), isInternal: false });
      const updated = await complaintService.getComplaint(detailTicket.id);
      setDetailTicket(updated);
      setNewComment('');
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to post update');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAssignSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!assignTicket || !assignTeamId) return;
    try {
      setIsSubmitting(true);
      await complaintService.assignComplaint(assignTicket.id, {
        assignedTeamId: assignTeamId,
        notes: 'Assigned via Complaints & Dumping Triage Console',
      });
      setAssignTicket(null);
      setAssignTeamId('');
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to assign team');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResolveSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!resolveTicket) return;
    try {
      setIsSubmitting(true);
      await complaintService.transitionStatus(resolveTicket.id, {
        status: 'RESOLVED',
        resolutionNotes: resolutionNotes.trim() || 'Issue verified and resolved.',
      });
      setResolveTicket(null);
      setResolutionNotes('');
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to resolve ticket');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <MessageSquareWarning className="h-7 w-7 text-emerald-400" />
            Complaints & Illegal Dumping
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Triage customer sanitation complaints and geo-tagged illegal dumping hotspots, assign
            response crews, and track resolution compliance.
          </p>
        </div>

        {canCreate && (
          <Button
            onClick={() => {
              setFormError(null);
              setIsCreateOpen(true);
            }}
            className="bg-emerald-600 hover:bg-emerald-500 text-white shrink-0 flex items-center gap-2"
          >
            <Plus className="h-4 w-4" /> Log Report / Complaint
          </Button>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Open Tickets</CardDescription>
            <CardTitle className="text-2xl font-semibold text-amber-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : summary?.openCount ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">
            {summary?.inProgressCount ?? 0} currently assigned / in progress
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Illegal Dumping Reports</CardDescription>
            <CardTitle className="text-2xl font-semibold text-rose-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : summary?.illegalDumpingCount ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">
            {summary?.criticalOpenCount ?? 0} high/critical unresolved cases
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Resolved Cases</CardDescription>
            <CardTitle className="text-2xl font-semibold text-emerald-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : summary?.resolvedCount ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">{summary?.total ?? 0} total reports logged</CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Resolution Rate</CardDescription>
            <CardTitle className="text-2xl font-semibold text-white">
              {isLoading ? (
                <Skeleton className="h-8 w-20" />
              ) : (
                `${summary?.resolutionRatePercent ?? 100}%`
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">Closed & verified sanitation SLA</CardContent>
        </Card>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        <Button
          variant={typeTab === 'all' ? 'default' : 'ghost'}
          onClick={() => setTypeTab('all')}
          className={
            typeTab === 'all'
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }
        >
          All Reports ({complaints.length})
        </Button>
        <Button
          variant={typeTab === 'dumping' ? 'default' : 'ghost'}
          onClick={() => setTypeTab('dumping')}
          className={
            typeTab === 'dumping'
              ? 'bg-rose-600 hover:bg-rose-500 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }
        >
          <AlertTriangle className="h-4 w-4 mr-1.5" /> Illegal Dumping (
          {complaints.filter((c) => c.isIllegalDumping).length})
        </Button>
        <Button
          variant={typeTab === 'service' ? 'default' : 'ghost'}
          onClick={() => setTypeTab('service')}
          className={
            typeTab === 'service'
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }
        >
          Service Complaints ({complaints.filter((c) => !c.isIllegalDumping).length})
        </Button>
      </div>

      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="p-4 flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search by ticket #, title, reporter, or address..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 bg-slate-800 border-slate-700 text-white placeholder:text-slate-500"
            />
          </div>
          <select
            aria-label="Filter by Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="OPEN">Open</option>
            <option value="UNDER_INVESTIGATION">Under Investigation</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="RESOLVED">Resolved</option>
            <option value="CLOSED">Closed</option>
          </select>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-300">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Tickets List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : filteredComplaints.length === 0 ? (
        <Card className="bg-slate-900 border-slate-800 py-12 text-center">
          <CardContent className="space-y-2">
            <MessageSquareWarning className="h-12 w-12 text-slate-600 mx-auto" />
            <h3 className="text-lg font-medium text-white">No reports found</h3>
            <p className="text-sm text-slate-400">No sanitation complaints or dumping incidents match your filters.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredComplaints.map((item) => (
            <Card key={item.id} className="bg-slate-900 border-slate-800 hover:border-slate-700">
              <CardContent className="p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                      {item.ticketNumber}
                    </span>
                    <Badge className={STATUS_STYLES[item.status]}>{item.status.replace('_', ' ')}</Badge>
                    <Badge className={`text-[10px] ${SEVERITY_STYLES[item.severity]}`}>{item.severity}</Badge>
                    <Badge variant="outline" className="border-slate-700 text-slate-300 text-[10px]">
                      {CATEGORY_LABELS[item.category]}
                    </Badge>
                    {item.isIllegalDumping && (
                      <Badge className="bg-rose-500/20 text-rose-400 border-rose-500/40 text-[10px]">
                        Illegal Dumping Hotspot
                      </Badge>
                    )}
                  </div>

                  <h3 className="text-base font-semibold text-white">{item.title}</h3>
                  <p className="text-xs text-slate-400 line-clamp-2">{item.description}</p>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 pt-1">
                    <span className="flex items-center gap-1 text-slate-300">
                      <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                      {item.locationAddress}
                    </span>
                    {item.latitude != null && item.longitude != null && (
                      <a
                        href={`https://www.google.com/maps?q=${item.latitude},${item.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sky-400 hover:underline flex items-center gap-1 font-mono"
                      >
                        {item.latitude}, {item.longitude} <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <span>Reporter: {item.reporterName}</span>
                    {item.assignedTeam && (
                      <span className="text-purple-300 flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" /> {item.assignedTeam.name}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {canManage && item.status !== 'RESOLVED' && item.status !== 'CLOSED' && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setAssignTicket(item);
                          setAssignTeamId(item.assignedTeam?.id ?? '');
                        }}
                        className="border-slate-700 text-slate-200 hover:bg-slate-800 text-xs"
                      >
                        <Users className="h-3.5 w-3.5 mr-1 text-sky-400" /> Assign Crew
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => {
                          setResolveTicket(item);
                          setResolutionNotes('');
                        }}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Resolve
                      </Button>
                    </>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleOpenDetail(item)}
                    className="border-slate-700 text-slate-300 hover:bg-slate-800 text-xs"
                  >
                    <MessageSquare className="h-3.5 w-3.5 mr-1" /> Updates ({item._count?.comments ?? 0})
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* CREATE COMPLAINT / DUMPING MODAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <MessageSquareWarning className="h-5 w-5 text-emerald-400" /> Log Complaint or Dumping Report
              </h2>
              <button onClick={() => setIsCreateOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-300">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cmpCat" className="text-slate-200">Category</Label>
                  <select
                    id="cmpCat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-2 text-xs"
                  >
                    {(Object.keys(CATEGORY_LABELS) as ComplaintCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cmpSev" className="text-slate-200">Severity</Label>
                  <select
                    id="cmpSev"
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as ComplaintSeverity)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-2 text-xs"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cmpTitle" className="text-slate-200">Incident Title *</Label>
                <Input
                  id="cmpTitle"
                  required
                  placeholder="e.g. Illegal plastic dumping near bridge"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cmpDesc" className="text-slate-200">Description *</Label>
                <Input
                  id="cmpDesc"
                  required
                  placeholder="Detailed description of waste volume, hazard, or missed service"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cmpRep" className="text-slate-200">Reporter Name *</Label>
                  <Input
                    id="cmpRep"
                    required
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cmpPhone" className="text-slate-200">Reporter Phone</Label>
                  <Input
                    id="cmpPhone"
                    placeholder="+254-7..."
                    value={reporterPhone}
                    onChange={(e) => setReporterPhone(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cmpLoc" className="text-slate-200">Location Address *</Label>
                <Input
                  id="cmpLoc"
                  required
                  placeholder="Street, landmark, or estate name"
                  value={locationAddress}
                  onChange={(e) => setLocationAddress(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="cmpLat" className="text-xs text-slate-300">GPS Latitude (optional)</Label>
                  <Input
                    id="cmpLat"
                    type="number"
                    step="any"
                    placeholder="-1.2841"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cmpLng" className="text-xs text-slate-300">GPS Longitude (optional)</Label>
                  <Input
                    id="cmpLng"
                    type="number"
                    step="any"
                    placeholder="36.8285"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)} className="border-slate-700 text-slate-300">
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-500 text-white">
                  {isSubmitting ? 'Submitting...' : 'Submit Ticket'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ASSIGN CREW MODAL */}
      {assignTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white">Assign Crew ({assignTicket.ticketNumber})</h2>
              <button onClick={() => setAssignTicket(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAssignSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="assignTeamSel" className="text-slate-200">Cleanup / Response Team *</Label>
                <select
                  id="assignTeamSel"
                  required
                  value={assignTeamId}
                  onChange={(e) => setAssignTeamId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                >
                  <option value="">Select team...</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.teamCode})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button type="button" variant="outline" onClick={() => setAssignTicket(null)} className="border-slate-700 text-slate-300">
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="bg-sky-600 hover:bg-sky-500 text-white">
                  Assign Crew
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESOLVE MODAL */}
      {resolveTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white">Resolve Ticket ({resolveTicket.ticketNumber})</h2>
              <button onClick={() => setResolveTicket(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleResolveSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="resNotes" className="text-slate-200">Resolution Summary *</Label>
                <Input
                  id="resNotes"
                  required
                  placeholder="Describe clearance action or service recovery taken"
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button type="button" variant="outline" onClick={() => setResolveTicket(null)} className="border-slate-700 text-slate-300">
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-500 text-white">
                  Mark Resolved
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UPDATES / COMMENTS MODAL */}
      {detailTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-lg w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-white">{detailTicket.ticketNumber}: Case Updates</h2>
                <p className="text-xs text-slate-400">{detailTicket.title}</p>
              </div>
              <button onClick={() => setDetailTicket(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2.5 max-h-64 overflow-y-auto">
              {detailTicket.comments && detailTicket.comments.length > 0 ? (
                detailTicket.comments.map((c) => (
                  <div key={c.id} className="p-3 rounded bg-slate-950/60 border border-slate-800 space-y-1">
                    <p className="text-xs text-slate-200">{c.comment}</p>
                    <p className="text-[10px] text-slate-500">
                      {c.author ? `${c.author.firstName} ${c.author.lastName}` : 'System'} •{' '}
                      {new Date(c.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500 text-center py-4">No investigation updates yet.</p>
              )}
            </div>

            <form onSubmit={handleAddComment} className="flex gap-2 pt-2 border-t border-slate-800">
              <Input
                placeholder="Add investigation note or response..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                className="bg-slate-800 border-slate-700 text-white h-9 text-xs"
              />
              <Button type="submit" size="sm" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-500 text-white">
                <Send className="h-3.5 w-3.5" />
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
