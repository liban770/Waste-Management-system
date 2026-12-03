import { useState, useEffect, useCallback, type FormEvent } from 'react';
import {
  Settings,
  Building2,
  ShieldCheck,
  History,
  Server,
  Check,
  AlertCircle,
  Search,
  Save,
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
  settingsService,
  type OrganizationSettings,
  type SystemSettingItem,
  type AuditLogEntry,
} from '@/services/settings.service';

export function SettingsPage() {
  const { hasPermission, isSuperAdmin } = useAuth();
  const canManage = hasPermission('settings:manage');
  const canViewAudit = isSuperAdmin || hasPermission('audit-logs:view');

  const [orgSettings, setOrgSettings] = useState<OrganizationSettings | null>(null);
  const [systemSettings, setSystemSettings] = useState<SystemSettingItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [activeTab, setActiveTab] = useState<'organization' | 'audit' | 'system'>('organization');
  const [auditSearch, setAuditSearch] = useState('');

  // Editable org profile fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [taxNumber, setTaxNumber] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [address, setAddress] = useState('');

  // Super Admin new system setting form
  const [sysKey, setSysKey] = useState('');
  const [sysValue, setSysValue] = useState('');
  const [sysDesc, setSysDesc] = useState('');
  const [sysPublic, setSysPublic] = useState(true);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [orgRes, sysRes] = await Promise.all([
        settingsService.getOrganizationSettings(),
        settingsService.getSystemSettings(),
      ]);

      const org = orgRes.data ?? null;
      setOrgSettings(org);
      if (org) {
        setName(org.name);
        setEmail(org.email);
        setPhone(org.phone);
        setTaxNumber(org.taxNumber ?? '');
        setCity(org.city ?? '');
        setCountry(org.country ?? '');
        setAddress(org.address ?? '');
      }
      setSystemSettings(sysRes.data ?? []);

      if (canViewAudit) {
        try {
          const auditRes = await settingsService.getAuditLogs({ limit: 50 });
          setAuditLogs(auditRes.data ?? []);
        } catch {
          setAuditLogs([]);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings');
    } finally {
      setIsLoading(false);
    }
  }, [canViewAudit]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveOrg = async (e: FormEvent) => {
    e.preventDefault();
    setSaveMessage(null);
    setError(null);
    setIsSaving(true);
    try {
      const updated = await settingsService.updateOrganizationSettings({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        taxNumber: taxNumber.trim() || null,
        city: city.trim() || null,
        country: country.trim() || null,
        address: address.trim() || null,
      });
      setOrgSettings(updated);
      setSaveMessage('Organization profile settings saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update organization settings');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveSystemSetting = async (e: FormEvent) => {
    e.preventDefault();
    setSaveMessage(null);
    setError(null);
    setIsSaving(true);
    try {
      await settingsService.upsertSystemSetting(sysKey.trim(), {
        value: sysValue.trim(),
        description: sysDesc.trim() || undefined,
        isPublic: sysPublic,
      });
      setSysKey('');
      setSysValue('');
      setSysDesc('');
      setSaveMessage('Platform system setting saved.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save system setting');
    } finally {
      setIsSaving(false);
    }
  };

  const filteredLogs = auditLogs.filter((log) => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      log.action.toLowerCase().includes(q) ||
      log.entity.toLowerCase().includes(q) ||
      (log.user?.email.toLowerCase().includes(q) ?? false)
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-50 flex items-center gap-2">
          <Settings className="h-6 w-6 text-emerald-400" />
          Settings & Security Audit
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Configure organization profile details, inspect security audit trails, and review platform hardening controls.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Settings Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {saveMessage && (
        <Alert className="bg-emerald-950/50 border-emerald-500/40 text-emerald-200">
          <Check className="h-4 w-4 text-emerald-400" />
          <AlertDescription>{saveMessage}</AlertDescription>
        </Alert>
      )}

      {/* Tabs */}
      <div className="inline-flex flex-wrap rounded-lg border border-slate-800 bg-slate-900/80 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('organization')}
          className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors inline-flex items-center gap-1.5 ${
            activeTab === 'organization' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Building2 className="h-4 w-4" />
          Organization Profile
        </button>
        {canViewAudit && (
          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors inline-flex items-center gap-1.5 ${
              activeTab === 'audit' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="h-4 w-4" />
            Audit Logs ({auditLogs.length})
          </button>
        )}
        <button
          type="button"
          onClick={() => setActiveTab('system')}
          className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors inline-flex items-center gap-1.5 ${
            activeTab === 'system' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Server className="h-4 w-4" />
          System & Security
        </button>
      </div>

      {/* Organization Profile Tab */}
      {activeTab === 'organization' && (
        <Card className="bg-slate-900/70 border-slate-800 max-w-2xl">
          <CardHeader>
            <CardTitle className="text-base text-slate-100">Organization Profile</CardTitle>
            <CardDescription>
              {orgSettings
                ? `${orgSettings.type} · Registration #${orgSettings.registrationNumber}`
                : 'Super Administrator global scope (select an organization to edit tenant profile).'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : !orgSettings ? (
              <p className="text-sm text-slate-400">
                You are signed in as Platform Super Administrator with global platform scope. Manage tenant organizations on the Organizations page or platform settings in the System & Security tab.
              </p>
            ) : (
              <form onSubmit={(e) => void handleSaveOrg(e)} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="org-name">Organization Name</Label>
                    <Input
                      id="org-name"
                      disabled={!canManage}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="org-tax">Tax / Registration ID</Label>
                    <Input
                      id="org-tax"
                      disabled={!canManage}
                      value={taxNumber}
                      onChange={(e) => setTaxNumber(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="org-email">Official Email</Label>
                    <Input
                      id="org-email"
                      type="email"
                      disabled={!canManage}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="org-phone">Contact Phone</Label>
                    <Input
                      id="org-phone"
                      disabled={!canManage}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="org-city">City</Label>
                    <Input
                      id="org-city"
                      disabled={!canManage}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="org-country">Country</Label>
                    <Input
                      id="org-country"
                      disabled={!canManage}
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="org-address">Headquarters Address</Label>
                  <Input
                    id="org-address"
                    disabled={!canManage}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="bg-slate-950 border-slate-700 mt-1"
                  />
                </div>

                {canManage && (
                  <Button
                    type="submit"
                    disabled={isSaving}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    <Save className="h-4 w-4 mr-2" />
                    {isSaving ? 'Saving...' : 'Save Organization Profile'}
                  </Button>
                )}
              </form>
            )}
          </CardContent>
        </Card>
      )}

      {/* Audit Logs Tab */}
      {activeTab === 'audit' && canViewAudit && (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Filter audit action, entity, or actor..."
              className="pl-9 bg-slate-900 border-slate-800 text-slate-100"
            />
          </div>

          <Card className="bg-slate-900/70 border-slate-800">
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="text-left p-3">Timestamp</th>
                    <th className="text-left p-3">Action</th>
                    <th className="text-left p-3">Entity</th>
                    <th className="text-left p-3">Actor</th>
                    <th className="text-left p-3">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-200">
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-slate-400">
                        No audit entries found.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="p-3 text-slate-400 whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                        <td className="p-3">
                          <Badge variant="outline" className="font-mono bg-slate-800 text-emerald-300 border-slate-700">
                            {log.action}
                          </Badge>
                        </td>
                        <td className="p-3 text-slate-300">{log.entity}</td>
                        <td className="p-3 text-slate-300">
                          {log.user ? `${log.user.firstName} ${log.user.lastName} (${log.user.email})` : 'System'}
                        </td>
                        <td className="p-3 font-mono text-slate-500">{log.ipAddress ?? '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* System & Security Tab */}
      {activeTab === 'system' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="bg-slate-900/70 border-slate-800">
            <CardHeader>
              <CardTitle className="text-base text-slate-100 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Production Security Hardening Controls
              </CardTitle>
              <CardDescription>Verified security controls active across EcoTrack API & Web.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              {[
                'Strict Multi-Tenant Data Isolation (404 on cross-tenant lookups)',
                'Fine-Grained RBAC Permission Middleware (40+ permissions)',
                'JWT Access Tokens + HttpOnly Rotating Refresh Token Cookies',
                'Helmet Security Headers & Locked-Down API CSP',
                'Strict CORS Origin Whitelist & Request Rate Limiting',
                'Zod Runtime Input Validation (422) & Immutable Audit Trail',
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2 rounded-md border border-slate-800 bg-slate-950/60 px-3 py-2 text-slate-200"
                >
                  <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="bg-slate-900/70 border-slate-800">
            <CardHeader>
              <CardTitle className="text-base text-slate-100">Platform System Settings</CardTitle>
              <CardDescription>Key-value platform settings managed by Super Administrators.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {systemSettings.length === 0 ? (
                <p className="text-xs text-slate-400">No custom system settings stored yet.</p>
              ) : (
                <div className="space-y-2">
                  {systemSettings.map((s) => (
                    <div
                      key={s.id}
                      className="rounded border border-slate-800 bg-slate-950/60 p-2.5 text-xs flex justify-between gap-2"
                    >
                      <div>
                        <div className="font-mono text-emerald-300">{s.key}</div>
                        {s.description && <div className="text-slate-400">{s.description}</div>}
                      </div>
                      <div className="font-mono text-slate-200">{JSON.stringify(s.value)}</div>
                    </div>
                  ))}
                </div>
              )}

              {isSuperAdmin && (
                <form
                  onSubmit={(e) => void handleSaveSystemSetting(e)}
                  className="space-y-3 border-t border-slate-800 pt-4"
                >
                  <div className="text-xs font-semibold text-slate-300">Add / Update Platform Setting</div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      required
                      value={sysKey}
                      onChange={(e) => setSysKey(e.target.value)}
                      placeholder="platform.currency"
                      className="bg-slate-950 border-slate-700 text-xs"
                    />
                    <Input
                      required
                      value={sysValue}
                      onChange={(e) => setSysValue(e.target.value)}
                      placeholder="USD"
                      className="bg-slate-950 border-slate-700 text-xs"
                    />
                  </div>
                  <Input
                    value={sysDesc}
                    onChange={(e) => setSysDesc(e.target.value)}
                    placeholder="Optional description"
                    className="bg-slate-950 border-slate-700 text-xs"
                  />
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sysPublic}
                      onChange={(e) => setSysPublic(e.target.checked)}
                    />
                    Visible to tenant organizations
                  </label>
                  <Button size="sm" type="submit" disabled={isSaving} className="bg-emerald-600 text-white">
                    Save Setting
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
