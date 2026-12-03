import { useState, useEffect, useMemo, useCallback, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Megaphone,
  SlidersHorizontal,
  CheckCheck,
  Check,
  Trash2,
  Search,
  AlertTriangle,
  ExternalLink,
  Radar,
  Plus,
  X,
  AlertCircle,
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
  notificationService,
  type NotificationItem,
  type NotificationSummary,
  type Announcement,
  type NotificationPreference,
  type NotificationPriority,
  type NotificationType,
} from '@/services/notification.service';

const PRIORITY_STYLES: Record<NotificationPriority, string> = {
  LOW: 'bg-slate-800 text-slate-300 border-slate-700',
  NORMAL: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  HIGH: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  URGENT: 'bg-rose-500/20 text-rose-400 border-rose-500/40',
};

const TYPE_LABELS: Record<NotificationType, string> = {
  COLLECTION_UPDATE: 'Collection',
  SCHEDULE_REMINDER: 'Schedule',
  INVOICE_ISSUED: 'Billing',
  PAYMENT_RECEIVED: 'Payment',
  CONTRACT_RENEWAL: 'Contract',
  COMPLAINT_ALERT: 'Complaint',
  FLEET_MAINTENANCE: 'Fleet',
  LICENSE_EXPIRY: 'License',
  ANNOUNCEMENT: 'Announcement',
  SYSTEM: 'System',
};

export function NotificationsPage() {
  const { hasAnyPermission, isSuperAdmin } = useAuth();
  const canBroadcast =
    isSuperAdmin || hasAnyPermission(['settings:manage', 'users:manage', 'complaints:manage']);
  const canScanAlerts =
    isSuperAdmin ||
    hasAnyPermission(['settings:manage', 'billing:manage', 'contracts:manage', 'complaints:manage']);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [summary, setSummary] = useState<NotificationSummary | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [preferences, setPreferences] = useState<NotificationPreference | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Tabs & Filters
  const [activeTab, setActiveTab] = useState<'inbox' | 'announcements' | 'preferences'>('inbox');
  const [search, setSearch] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);

  // Broadcast Modal State
  const [isBroadcastOpen, setIsBroadcastOpen] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annPriority, setAnnPriority] = useState<NotificationPriority>('NORMAL');
  const [annTargetRole, setAnnTargetRole] = useState('');
  const [annPlatformWide, setAnnPlatformWide] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [notifRes, sumRes, annRes, prefData] = await Promise.all([
        notificationService.getNotifications(),
        notificationService.getSummary(),
        notificationService.getAnnouncements(),
        notificationService.getPreferences(),
      ]);
      setNotifications(notifRes.data ?? []);
      setSummary(sumRes.data ?? null);
      setAnnouncements(annRes.data ?? []);
      setPreferences(prefData ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notifications');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredNotifications = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notifications.filter((n) => {
      if (unreadOnly && n.isRead) return false;
      if (!q) return true;
      return n.title.toLowerCase().includes(q) || n.message.toLowerCase().includes(q);
    });
  }, [notifications, search, unreadOnly]);

  const handleMarkRead = async (id: string) => {
    try {
      await notificationService.markAsRead(id);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark notification read');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const res = await notificationService.markAllAsRead();
      setStatusMessage(`Marked ${res.updatedCount} notification(s) as read.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark all read');
    }
  };

  const handleDeleteNotification = async (id: string) => {
    try {
      await notificationService.deleteNotification(id);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete notification');
    }
  };

  const handleRunAlertScan = async () => {
    setStatusMessage(null);
    setError(null);
    try {
      const res = await notificationService.dispatchOperationalAlerts();
      setStatusMessage(
        `Operational alert scan complete: generated ${res.generatedCount} new alert(s) (scanned ${res.scanned.overdueInvoices} overdue invoices, ${res.scanned.expiringContracts} expiring contracts, ${res.scanned.criticalDumping} dumping hotspots, ${res.scanned.expiringLicenses} expiring licenses).`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to run operational alert scan');
    }
  };

  const handleCreateAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSubmitting(true);
    try {
      const created = await notificationService.createAnnouncement({
        title: annTitle.trim(),
        body: annBody.trim(),
        priority: annPriority,
        targetRoleCode: annTargetRole || null,
        platformWide: isSuperAdmin && annPlatformWide,
      });
      setIsBroadcastOpen(false);
      setAnnTitle('');
      setAnnBody('');
      setAnnTargetRole('');
      setStatusMessage(`Broadcast "${created.title}" delivered to ${created.recipientCount} recipient(s).`);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to broadcast announcement');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    try {
      await notificationService.deleteAnnouncement(id);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete announcement');
    }
  };

  const handleTogglePreference = async (
    key: keyof Omit<NotificationPreference, 'id' | 'userId'>,
    value: boolean
  ) => {
    if (!preferences) return;
    setPreferences({ ...preferences, [key]: value });
    try {
      const updated = await notificationService.updatePreferences({ [key]: value });
      setPreferences(updated);
      setStatusMessage('Notification preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update preferences');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50 flex items-center gap-2">
            <Bell className="h-6 w-6 text-emerald-400" />
            Notifications & Communication
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time operational alerts, organization-wide broadcasts, and personal delivery channel preferences.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canScanAlerts && (
            <Button
              variant="outline"
              onClick={() => void handleRunAlertScan()}
              className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
            >
              <Radar className="h-4 w-4 mr-2 text-amber-400" />
              Run Alert Scan
            </Button>
          )}
          {canBroadcast && (
            <Button
              onClick={() => {
                setFormError(null);
                setIsBroadcastOpen(true);
              }}
              className="bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              <Plus className="h-4 w-4 mr-2" />
              Broadcast Announcement
            </Button>
          )}
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {statusMessage && (
        <Alert className="bg-emerald-950/50 border-emerald-500/40 text-emerald-200">
          <Check className="h-4 w-4 text-emerald-400" />
          <AlertDescription>{statusMessage}</AlertDescription>
        </Alert>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-slate-900/70 border-slate-800">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-slate-400">Unread Alerts</CardTitle>
            <Bell className="h-4 w-4 text-emerald-400" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <>
                <div className="text-2xl font-bold text-slate-50">{summary?.unreadCount ?? 0}</div>
                <p className="text-xs text-slate-400 mt-1">{summary?.total ?? 0} total in inbox</p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="bg-slate-900/70 border-slate-800">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-slate-400">High / Urgent Unread</CardTitle>
            <AlertTriangle
              className={`h-4 w-4 ${(summary?.urgentUnreadCount ?? 0) > 0 ? 'text-rose-400' : 'text-slate-500'}`}
            />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <>
                <div
                  className={`text-2xl font-bold ${
                    (summary?.urgentUnreadCount ?? 0) > 0 ? 'text-rose-400' : 'text-slate-50'
                  }`}
                >
                  {summary?.urgentUnreadCount ?? 0}
                </div>
                <p className="text-xs text-slate-400 mt-1">Priority incidents & renewals</p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="bg-slate-900/70 border-slate-800">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-slate-400">Announcements</CardTitle>
            <Megaphone className="h-4 w-4 text-sky-400" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <>
                <div className="text-2xl font-bold text-slate-50">{announcements.length}</div>
                <p className="text-xs text-slate-400 mt-1">Organization & platform bulletins</p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="bg-slate-900/70 border-slate-800">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-slate-400">Active Channels</CardTitle>
            <SlidersHorizontal className="h-4 w-4 text-purple-400" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <>
                <div className="text-lg font-bold text-slate-50">
                  {[
                    preferences?.inAppEnabled && 'In-App',
                    preferences?.emailEnabled && 'Email',
                    preferences?.smsEnabled && 'SMS',
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Muted'}
                </div>
                <p className="text-xs text-slate-400 mt-1">Configured delivery channels</p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="inline-flex rounded-lg border border-slate-800 bg-slate-900/80 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('inbox')}
            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
              activeTab === 'inbox' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Inbox ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('announcements')}
            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
              activeTab === 'announcements'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Announcements ({announcements.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('preferences')}
            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
              activeTab === 'preferences'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Preferences
          </button>
        </div>

        {activeTab === 'inbox' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search alerts..."
                className="pl-9 bg-slate-900 border-slate-800 text-slate-100"
              />
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setUnreadOnly((v) => !v)}
              className={
                unreadOnly
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-800 bg-slate-900 text-slate-300'
              }
            >
              Unread Only
            </Button>
            {(summary?.unreadCount ?? 0) > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void handleMarkAllRead()}
                className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
              >
                <CheckCheck className="h-4 w-4 mr-1.5 text-emerald-400" />
                Mark All Read
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Inbox Tab */}
      {activeTab === 'inbox' && (
        <div className="space-y-3">
          {isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : filteredNotifications.length === 0 ? (
            <Card className="bg-slate-900/50 border-slate-800">
              <CardContent className="py-12 text-center text-slate-400">
                No notifications match your current filter.
              </CardContent>
            </Card>
          ) : (
            filteredNotifications.map((item) => (
              <Card
                key={item.id}
                className={`border transition-colors ${
                  item.isRead
                    ? 'bg-slate-900/40 border-slate-800/80'
                    : 'bg-slate-900/90 border-emerald-500/30'
                }`}
              >
                <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!item.isRead && (
                        <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
                          NEW
                        </Badge>
                      )}
                      <Badge variant="outline" className={PRIORITY_STYLES[item.priority]}>
                        {item.priority}
                      </Badge>
                      <Badge variant="outline" className="bg-slate-800 text-slate-300 border-slate-700">
                        {TYPE_LABELS[item.type]}
                      </Badge>
                      <span className="text-xs text-slate-500">
                        {new Date(item.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-100">{item.title}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">{item.message}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {item.actionUrl && item.actionUrl !== '/notifications' && (
                      <Button
                        asChild
                        size="sm"
                        variant="outline"
                        className="border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-800"
                      >
                        <Link to={item.actionUrl}>
                          <ExternalLink className="h-3.5 w-3.5 mr-1" />
                          Open
                        </Link>
                      </Button>
                    )}
                    {!item.isRead && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleMarkRead(item.id)}
                        className="border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10"
                      >
                        <Check className="h-3.5 w-3.5 mr-1" />
                        Mark Read
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleDeleteNotification(item.id)}
                      aria-label={`Delete notification ${item.title}`}
                      className="text-slate-400 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Announcements Tab */}
      {activeTab === 'announcements' && (
        <div className="space-y-3">
          {announcements.length === 0 ? (
            <Card className="bg-slate-900/50 border-slate-800">
              <CardContent className="py-12 text-center text-slate-400">
                No announcements have been broadcast yet.
              </CardContent>
            </Card>
          ) : (
            announcements.map((ann) => (
              <Card key={ann.id} className="bg-slate-900/70 border-slate-800">
                <CardContent className="p-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className={PRIORITY_STYLES[ann.priority]}>
                        {ann.priority}
                      </Badge>
                      <Badge variant="outline" className="bg-slate-800 text-slate-300 border-slate-700">
                        {ann.organization ? ann.organization.name : 'Platform-Wide'}
                      </Badge>
                      {ann.targetRoleCode && (
                        <Badge variant="outline" className="bg-sky-500/10 text-sky-300 border-sky-500/30">
                          Role: {ann.targetRoleCode}
                        </Badge>
                      )}
                      <span className="text-xs text-slate-500">
                        {new Date(ann.publishedAt).toLocaleString()} · {ann.recipientCount} recipient(s)
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-100">{ann.title}</h3>
                    <p className="text-sm text-slate-300 whitespace-pre-line">{ann.body}</p>
                    {ann.author && (
                      <p className="text-xs text-slate-500">
                        Published by {ann.author.firstName} {ann.author.lastName}
                      </p>
                    )}
                  </div>

                  {canBroadcast && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleDeleteAnnouncement(ann.id)}
                      aria-label={`Delete announcement ${ann.title}`}
                      className="text-slate-400 hover:text-rose-400 shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Preferences Tab */}
      {activeTab === 'preferences' && preferences && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="bg-slate-900/70 border-slate-800">
            <CardHeader>
              <CardTitle className="text-base text-slate-100">Delivery Channels</CardTitle>
              <CardDescription>Choose how EcoTrack delivers notifications to your account.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {(
                [
                  { key: 'inAppEnabled', label: 'In-App Notification Center', desc: 'Live badge & inbox feed inside EcoTrack.' },
                  { key: 'emailEnabled', label: 'Email Digests & Alerts', desc: 'Send urgent alerts and invoices to your email.' },
                  { key: 'smsEnabled', label: 'SMS Emergency Dispatch Alerts', desc: 'Critical illegal dumping & urgent SLA SMS notices.' },
                ] as const
              ).map((row) => (
                <label
                  key={row.key}
                  className="flex items-start justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3 cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-200">{row.label}</div>
                    <div className="text-xs text-slate-400">{row.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={preferences[row.key]}
                    onChange={(e) => void handleTogglePreference(row.key, e.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-slate-700"
                  />
                </label>
              ))}
            </CardContent>
          </Card>

          <Card className="bg-slate-900/70 border-slate-800">
            <CardHeader>
              <CardTitle className="text-base text-slate-100">Alert Categories</CardTitle>
              <CardDescription>Control which operational modules trigger alerts for you.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {(
                [
                  { key: 'billingAlerts', label: 'Billing & Overdue Invoices' },
                  { key: 'contractAlerts', label: 'Contract Renewals & Expirations' },
                  { key: 'collectionAlerts', label: 'Collection & Dispatch Updates' },
                  { key: 'complaintAlerts', label: 'Complaints & Illegal Dumping Hotspots' },
                  { key: 'fleetAlerts', label: 'Fleet Maintenance & License Expiry' },
                  { key: 'announcementsEnabled', label: 'Organization Broadcast Announcements' },
                ] as const
              ).map((row) => (
                <label
                  key={row.key}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2.5 cursor-pointer"
                >
                  <span className="text-sm text-slate-200">{row.label}</span>
                  <input
                    type="checkbox"
                    checked={preferences[row.key]}
                    onChange={(e) => void handleTogglePreference(row.key, e.target.checked)}
                    className="h-4 w-4 rounded border-slate-700"
                  />
                </label>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Broadcast Announcement Modal */}
      {isBroadcastOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <Card className="w-full max-w-lg bg-slate-900 border-slate-700">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-slate-100">Broadcast Announcement</CardTitle>
                <CardDescription>
                  Publish an announcement and deliver in-app notifications to active staff members.
                </CardDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsBroadcastOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => void handleCreateAnnouncement(e)} className="space-y-4">
                {formError && (
                  <Alert variant="destructive">
                    <AlertDescription>{formError}</AlertDescription>
                  </Alert>
                )}

                <div>
                  <Label htmlFor="ann-title">Announcement Title *</Label>
                  <Input
                    id="ann-title"
                    required
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Weekend Route Detour Notice"
                    className="bg-slate-950 border-slate-700 mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="ann-body">Message Body *</Label>
                  <textarea
                    id="ann-body"
                    required
                    rows={4}
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                    placeholder="Provide schedule updates, safety advisories, or tariff notices..."
                    className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 mt-1"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="ann-priority">Priority</Label>
                    <select
                      id="ann-priority"
                      value={annPriority}
                      onChange={(e) => setAnnPriority(e.target.value as NotificationPriority)}
                      className="w-full h-9 rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 mt-1"
                    >
                      <option value="LOW">Low</option>
                      <option value="NORMAL">Normal</option>
                      <option value="HIGH">High</option>
                      <option value="URGENT">Urgent</option>
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="ann-role">Target Role (Optional)</Label>
                    <select
                      id="ann-role"
                      value={annTargetRole}
                      onChange={(e) => setAnnTargetRole(e.target.value)}
                      className="w-full h-9 rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 mt-1"
                    >
                      <option value="">All Staff in Organization</option>
                      <option value="DRIVER">Drivers</option>
                      <option value="WASTE_COLLECTOR">Waste Collectors</option>
                      <option value="SUPERVISOR">Supervisors</option>
                      <option value="OPERATIONS_MANAGER">Operations Managers</option>
                      <option value="FINANCE_OFFICER">Finance Officers</option>
                    </select>
                  </div>
                </div>

                {isSuperAdmin && (
                  <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={annPlatformWide}
                      onChange={(e) => setAnnPlatformWide(e.target.checked)}
                      className="rounded border-slate-700"
                    />
                    Send as Platform-Wide Bulletin (all organizations)
                  </label>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setIsBroadcastOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    {isSubmitting ? 'Broadcasting...' : 'Publish Broadcast'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
