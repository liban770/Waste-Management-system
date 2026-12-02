import { useState, useEffect, useMemo, type FormEvent } from 'react';
import {
  Shield,
  ShieldCheck,
  Plus,
  Search,
  Users,
  Key,
  X,
  Trash2,
  CheckCircle2,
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
import { roleService } from '@/services/role.service';
import type { Role, Permission } from '@/types/auth';

export function RolesPage() {
  const { hasPermission } = useAuth();
  const canManageRoles = hasPermission('roles:manage');

  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'system' | 'custom'>('all');

  // Modals state
  const [selectedRoleForView, setSelectedRoleForView] = useState<Role | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Create form state
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleCode, setNewRoleCode] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');
  const [selectedPermissionCodes, setSelectedPermissionCodes] = useState<string[]>([]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [rolesRes, permsRes] = await Promise.all([
        roleService.getRoles(),
        roleService.getPermissions(),
      ]);
      setRoles(rolesRes.data ?? []);
      setPermissions(permsRes.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load roles and permissions');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  // Group permissions by module
  const permissionsByModule = useMemo(() => {
    const map = new Map<string, Permission[]>();
    for (const p of permissions) {
      const list = map.get(p.module) ?? [];
      list.push(p);
      map.set(p.module, list);
    }
    return map;
  }, [permissions]);

  const filteredRoles = useMemo(() => {
    return roles.filter((role) => {
      const matchesSearch =
        role.name.toLowerCase().includes(search.toLowerCase()) ||
        role.code.toLowerCase().includes(search.toLowerCase()) ||
        (role.description && role.description.toLowerCase().includes(search.toLowerCase()));

      if (!matchesSearch) return false;
      if (filterType === 'system') return role.isSystem;
      if (filterType === 'custom') return !role.isSystem;
      return true;
    });
  }, [roles, search, filterType]);

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim() || !newRoleCode.trim()) {
      setFormError('Role name and unique code are required.');
      return;
    }
    if (selectedPermissionCodes.length === 0) {
      setFormError('Please select at least one permission for this role.');
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError(null);
      await roleService.createRole({
        name: newRoleName.trim(),
        code: newRoleCode.trim().toUpperCase().replace(/\s+/g, '_'),
        description: newRoleDesc.trim() || undefined,
        permissionCodes: selectedPermissionCodes,
      });

      // Reset and refresh
      setIsCreateModalOpen(false);
      setNewRoleName('');
      setNewRoleCode('');
      setNewRoleDesc('');
      setSelectedPermissionCodes([]);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create role');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteRole = async (role: Role) => {
    if (role.isSystem) return;
    const confirmed = window.confirm(
      `Are you sure you want to delete role "${role.name}" (${role.code})? This action cannot be undone.`
    );
    if (!confirmed) return;

    try {
      await roleService.deleteRole(role.id);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete role');
    }
  };

  const togglePermission = (code: string) => {
    setSelectedPermissionCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const toggleModulePermissions = (modulePerms: Permission[]) => {
    const codes = modulePerms.map((p) => p.code);
    const allSelected = codes.every((c) => selectedPermissionCodes.includes(c));
    if (allSelected) {
      setSelectedPermissionCodes((prev) => prev.filter((c) => !codes.includes(c)));
    } else {
      setSelectedPermissionCodes((prev) => Array.from(new Set([...prev, ...codes])));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <ShieldCheck className="size-6 text-primary" />
            Roles & Permissions
          </h1>
          <p className="text-sm text-muted-foreground">
            Role-Based Access Control (RBAC): Inspect predefined system roles and configure organization-specific custom roles.
          </p>
        </div>

        {canManageRoles && (
          <Button
            onClick={() => {
              setFormError(null);
              setIsCreateModalOpen(true);
            }}
            className="shrink-0"
          >
            <Plus className="mr-2 size-4" />
            Create Custom Role
          </Button>
        )}
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertTitle>Error loading roles</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Filters and Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <Input
            placeholder="Search roles by name or code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={filterType === 'all' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilterType('all')}
          >
            All ({roles.length})
          </Button>
          <Button
            variant={filterType === 'system' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilterType('system')}
          >
            System ({roles.filter((r) => r.isSystem).length})
          </Button>
          <Button
            variant={filterType === 'custom' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilterType('custom')}
          >
            Custom ({roles.filter((r) => !r.isSystem).length})
          </Button>
        </div>
      </div>

      {/* Roles Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="space-y-2">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </CardHeader>
              <CardContent className="space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredRoles.length === 0 ? (
        <Card className="py-12 text-center">
          <CardContent className="space-y-3">
            <Shield className="mx-auto size-10 text-muted-foreground/60" />
            <p className="text-base font-semibold">No roles found</p>
            <p className="text-sm text-muted-foreground">
              Try adjusting your search criteria or create a new custom role.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRoles.map((role) => (
            <Card key={role.id} className="flex flex-col justify-between hover:border-primary/50 transition-colors">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base font-semibold">{role.name}</CardTitle>
                    <p className="text-xs font-mono text-muted-foreground mt-0.5">{role.code}</p>
                  </div>
                  <Badge variant={role.isSystem ? 'secondary' : 'default'} className="shrink-0 text-xs">
                    {role.isSystem ? 'System' : 'Custom'}
                  </Badge>
                </div>
                <CardDescription className="text-xs line-clamp-2 mt-1">
                  {role.description || 'No description provided.'}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4 pt-0">
                <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/40 p-2 text-xs">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Key className="size-3.5" />
                    <span>
                      <strong className="text-foreground">{role.rolePermissions.length}</strong> permissions
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Users className="size-3.5" />
                    <span>
                      <strong className="text-foreground">{role._count?.membershipRoles ?? 0}</strong> users
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full text-xs"
                    onClick={() => setSelectedRoleForView(role)}
                  >
                    View Permissions
                  </Button>

                  {!role.isSystem && canManageRoles && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-destructive hover:bg-destructive/10"
                      onClick={() => handleDeleteRole(role)}
                      title="Delete custom role"
                      aria-label="Delete custom role"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Permissions Viewer Modal */}
      {selectedRoleForView && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4">
          <div className="relative w-full max-w-2xl max-h-[85vh] flex flex-col rounded-xl border bg-background shadow-xl">
            <div className="flex items-center justify-between border-b px-6 py-4">
              <div>
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <ShieldCheck className="size-5 text-primary" />
                  {selectedRoleForView.name}
                </h3>
                <p className="text-xs font-mono text-muted-foreground">{selectedRoleForView.code}</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSelectedRoleForView(null)}
                aria-label="Close"
              >
                <X className="size-5" />
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <p className="text-sm text-muted-foreground">
                {selectedRoleForView.description || 'Predefined system role.'}
              </p>

              <div className="space-y-4">
                <h4 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  Assigned Permissions ({selectedRoleForView.rolePermissions.length})
                </h4>

                {selectedRoleForView.rolePermissions.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No permissions assigned.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedRoleForView.rolePermissions.map((rp) => (
                      <div
                        key={rp.permission.code}
                        className="flex items-start gap-2 rounded-md border p-2 text-xs bg-muted/20"
                      >
                        <CheckCircle2 className="size-4 text-primary shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold">{rp.permission.name}</p>
                          <p className="text-[11px] font-mono text-muted-foreground">{rp.permission.code}</p>
                          <Badge variant="outline" className="mt-1 text-[10px] uppercase">
                            {rp.permission.module}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end border-t px-6 py-3">
              <Button variant="outline" onClick={() => setSelectedRoleForView(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Create Custom Role Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="relative w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl border bg-background shadow-xl"
          >
            <div className="flex items-center justify-between border-b px-6 py-4">
              <div>
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <Plus className="size-5 text-primary" />
                  Create Custom Role
                </h3>
                <p className="text-xs text-muted-foreground">
                  Define a tailored role and select the exact permissions granted to members.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setIsCreateModalOpen(false)}
                aria-label="Close"
              >
                <X className="size-5" />
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {formError && (
                <Alert variant="destructive">
                  <AlertCircle className="size-4" />
                  <AlertTitle>Form Error</AlertTitle>
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="role-name">Role Name *</Label>
                  <Input
                    id="role-name"
                    placeholder="e.g. Sanitation Shift Leader"
                    value={newRoleName}
                    onChange={(e) => setNewRoleName(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="role-code">Role Code *</Label>
                  <Input
                    id="role-code"
                    placeholder="e.g. SHIFT_LEADER"
                    value={newRoleCode}
                    onChange={(e) => setNewRoleCode(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="role-desc">Description</Label>
                <Input
                  id="role-desc"
                  placeholder="Responsibilities and purpose of this custom role..."
                  value={newRoleDesc}
                  onChange={(e) => setNewRoleDesc(e.target.value)}
                />
              </div>

              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold">
                    Role Permissions ({selectedPermissionCodes.length} selected)
                  </Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-xs"
                    onClick={() => {
                      if (selectedPermissionCodes.length === permissions.length) {
                        setSelectedPermissionCodes([]);
                      } else {
                        setSelectedPermissionCodes(permissions.map((p) => p.code));
                      }
                    }}
                  >
                    {selectedPermissionCodes.length === permissions.length ? 'Deselect All' : 'Select All'}
                  </Button>
                </div>

                <div className="space-y-4 max-h-72 overflow-y-auto rounded-lg border p-3">
                  {Array.from(permissionsByModule.entries()).map(([module, modulePerms]) => {
                    const allInModuleSelected = modulePerms.every((p) =>
                      selectedPermissionCodes.includes(p.code)
                    );

                    return (
                      <div key={module} className="rounded-md border p-3 bg-muted/20">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                            {module}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-6 text-[11px] px-2"
                            onClick={() => toggleModulePermissions(modulePerms)}
                          >
                            {allInModuleSelected ? 'Clear Module' : 'Select Module'}
                          </Button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {modulePerms.map((perm) => {
                            const isChecked = selectedPermissionCodes.includes(perm.code);
                            return (
                              <label
                                key={perm.code}
                                className={`flex items-start gap-2 p-2 rounded border cursor-pointer transition-colors text-xs ${
                                  isChecked ? 'bg-primary/10 border-primary' : 'bg-background hover:bg-muted'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  className="mt-0.5"
                                  checked={isChecked}
                                  onChange={() => togglePermission(perm.code)}
                                />
                                <div>
                                  <p className="font-medium text-foreground">{perm.name}</p>
                                  <p className="font-mono text-[10px] text-muted-foreground">{perm.code}</p>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t px-6 py-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateModalOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Creating...' : 'Create Role'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
