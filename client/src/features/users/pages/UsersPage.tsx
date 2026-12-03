import { useState, useEffect, useMemo, useCallback, type FormEvent } from 'react';
import {
  UserCog,
  Plus,
  Search,
  CheckCircle2,
  Ban,
  Shield,
  Trash2,
  X,
  AlertCircle,
  Mail,
  Phone,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { userService, type ManagedUser, type UserStatus } from '@/services/user.service';
import { roleService } from '@/services/role.service';
import type { Role } from '@/types/auth';

const STATUS_STYLES: Record<UserStatus, string> = {
  ACTIVE: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  PENDING: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  SUSPENDED: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
};

export function UsersPage() {
  const { user: currentUser, hasPermission, isSuperAdmin } = useAuth();
  const canManage = hasPermission('users:manage');

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Create Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [roleTitle, setRoleTitle] = useState('Operations Staff');
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const usersRes = await userService.getUsers();
      setUsers(usersRes.data ?? []);

      try {
        const rolesRes = await roleService.getRoles();
        const available = (rolesRes.data ?? []).filter((r) => isSuperAdmin || r.code !== 'SUPER_ADMIN');
        setRoles(available);
      } catch {
        setRoles([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load user accounts');
    } finally {
      setIsLoading(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'ALL' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        `${u.firstName} ${u.lastName}`.toLowerCase().includes(q)
      );
    });
  }, [users, search, statusFilter]);

  const activeCount = users.filter((u) => u.status === 'ACTIVE').length;
  const suspendedCount = users.filter((u) => u.status === 'SUSPENDED').length;

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedRoleId) {
      setFormError('Please select a role for the new user');
      return;
    }
    setIsSubmitting(true);
    try {
      await userService.createUser({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        password,
        phoneNumber: phoneNumber.trim() || undefined,
        roleTitle: roleTitle.trim() || 'Staff Member',
        roleIds: [selectedRoleId],
      });
      setIsCreateOpen(false);
      setFirstName('');
      setLastName('');
      setEmail('');
      setPassword('');
      setPhoneNumber('');
      setSelectedRoleId('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create user');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (u: ManagedUser) => {
    setActionError(null);
    const nextStatus: UserStatus = u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await userService.updateUser(u.id, { status: nextStatus });
      await loadData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update user status');
    }
  };

  const handleDeleteUser = async (u: ManagedUser) => {
    setActionError(null);
    try {
      await userService.deleteUser(u.id);
      await loadData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete user');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50 flex items-center gap-2">
            <UserCog className="h-6 w-6 text-emerald-400" />
            User Management
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage platform and organization staff accounts, RBAC role assignments, and account access states.
          </p>
        </div>

        {canManage && (
          <Button
            onClick={() => {
              setFormError(null);
              setIsCreateOpen(true);
            }}
            className="bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Staff User
          </Button>
        )}
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {actionError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Action blocked</AlertTitle>
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      )}

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="bg-slate-900/70 border-slate-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">Total Users</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold text-slate-50">{users.length}</CardContent>
        </Card>
        <Card className="bg-slate-900/70 border-slate-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">Active Accounts</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold text-emerald-400">{activeCount}</CardContent>
        </Card>
        <Card className="bg-slate-900/70 border-slate-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">Suspended Accounts</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold text-rose-400">{suspendedCount}</CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {(['ALL', 'ACTIVE', 'PENDING', 'SUSPENDED'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                statusFilter === st
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-700'
              }`}
            >
              {st === 'ALL' ? 'All Users' : st}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className="pl-9 bg-slate-900 border-slate-800 text-slate-100"
          />
        </div>
      </div>

      {/* Users List */}
      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : filteredUsers.length === 0 ? (
        <Card className="bg-slate-900/50 border-slate-800">
          <CardContent className="py-12 text-center text-slate-400">
            No user accounts match the current filter.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {filteredUsers.map((u) => {
            const isSelf = u.id === currentUser?.id;
            const assignedRoles = u.memberships.flatMap((m) => m.membershipRoles.map((mr) => mr.role));
            return (
              <Card key={u.id} className="bg-slate-900/70 border-slate-800">
                <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-semibold text-slate-100">
                        {u.firstName} {u.lastName}
                      </span>
                      <Badge variant="outline" className={STATUS_STYLES[u.status]}>
                        {u.status}
                      </Badge>
                      {u.isSuperAdmin && (
                        <Badge className="bg-purple-500/20 text-purple-300 border-purple-500/40">
                          SUPER ADMIN
                        </Badge>
                      )}
                      {isSelf && (
                        <Badge variant="outline" className="bg-sky-500/15 text-sky-300 border-sky-500/30">
                          You
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3.5 w-3.5" />
                        {u.email}
                      </span>
                      {u.phoneNumber && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5" />
                          {u.phoneNumber}
                        </span>
                      )}
                      {u.memberships[0] && (
                        <span>
                          {u.memberships[0].organization.name} · {u.memberships[0].roleTitle}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {assignedRoles.map((r) => (
                        <Badge
                          key={r.id}
                          variant="outline"
                          className="bg-slate-800 text-slate-300 border-slate-700 text-[11px]"
                        >
                          <Shield className="h-3 w-3 mr-1 text-emerald-400" />
                          {r.name}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {canManage && !isSelf && !u.isSuperAdmin && (
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleToggleStatus(u)}
                        className={
                          u.status === 'ACTIVE'
                            ? 'border-amber-500/40 text-amber-300 hover:bg-amber-500/10'
                            : 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10'
                        }
                      >
                        {u.status === 'ACTIVE' ? (
                          <>
                            <Ban className="h-3.5 w-3.5 mr-1" />
                            Suspend
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                            Activate
                          </>
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleDeleteUser(u)}
                        aria-label={`Delete user ${u.email}`}
                        className="text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create User Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <Card className="w-full max-w-lg bg-slate-900 border-slate-700">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-slate-100">Add Staff User</CardTitle>
                <CardDescription>Provision a new authenticated user with an RBAC role.</CardDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsCreateOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => void handleCreateUser(e)} className="space-y-4">
                {formError && (
                  <Alert variant="destructive">
                    <AlertDescription>{formError}</AlertDescription>
                  </Alert>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="usr-first">First Name *</Label>
                    <Input
                      id="usr-first"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="usr-last">Last Name *</Label>
                    <Input
                      id="usr-last"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="usr-email">Email Address *</Label>
                  <Input
                    id="usr-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="bg-slate-950 border-slate-700 mt-1"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="usr-pass">Temporary Password *</Label>
                    <Input
                      id="usr-pass"
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="usr-phone">Phone Number</Label>
                    <Input
                      id="usr-phone"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="usr-title">Job Title *</Label>
                    <Input
                      id="usr-title"
                      required
                      value={roleTitle}
                      onChange={(e) => setRoleTitle(e.target.value)}
                      className="bg-slate-950 border-slate-700 mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="usr-role">RBAC Role *</Label>
                    <select
                      id="usr-role"
                      required
                      value={selectedRoleId}
                      onChange={(e) => setSelectedRoleId(e.target.value)}
                      className="w-full h-9 rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 mt-1"
                    >
                      <option value="">Select role...</option>
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.code})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    {isSubmitting ? 'Creating...' : 'Create User'}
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
