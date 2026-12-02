import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, CheckCircle2, Filter, RefreshCw, Search, ShieldAlert, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { organizationService } from '@/services/organization.service';
import { useAuth } from '@/features/auth/hooks/useAuth';
import type { Organization } from '@/types/auth';

export function OrganizationsPage() {
  const queryClient = useQueryClient();
  const { isSuperAdmin } = useAuth();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'MUNICIPALITY' | 'PRIVATE_COMPANY'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'REJECTED'>('ALL');

  const { data, isPending, isError, error } = useQuery({
    queryKey: ['organizations', { search, typeFilter, statusFilter }],
    queryFn: () =>
      organizationService.getOrganizations({
        search: search || undefined,
        type: typeFilter === 'ALL' ? undefined : typeFilter,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
      }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status, rejectionReason }: { id: string; status: 'ACTIVE' | 'SUSPENDED' | 'REJECTED'; rejectionReason?: string }) =>
      organizationService.updateStatus(id, status, rejectionReason),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
      toast.success(`Organization status updated to ${updated.status}`);
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to update organization status');
    },
  });

  const organizations: Organization[] = data?.data ?? [];

  return (
    <>
      <PageHeader
        title="Organizations"
        description={
          isSuperAdmin
            ? 'Manage and approve municipalities and private waste management companies.'
            : 'View and manage your organization profile.'
        }
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => queryClient.invalidateQueries({ queryKey: ['organizations'] })}
            loading={isPending}
          >
            <RefreshCw />
            Refresh
          </Button>
        }
      />

      {isSuperAdmin && (
        <Card className="mb-6">
          <CardContent className="p-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                <Input
                  placeholder="Search organizations..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>

              <div className="flex items-center gap-2">
                <Filter className="size-4 text-muted-foreground" />
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
                >
                  <option value="ALL">All Organization Types</option>
                  <option value="MUNICIPALITY">Municipality</option>
                  <option value="PRIVATE_COMPANY">Private Company</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PENDING">Pending Review</option>
                  <option value="ACTIVE">Active</option>
                  <option value="SUSPENDED">Suspended</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {isError && (
        <Card className="mb-6 border-destructive/30 bg-destructive/5">
          <CardContent className="p-4 text-sm text-destructive">
            Failed to load organizations: {(error as Error).message}
          </CardContent>
        </Card>
      )}

      {organizations.length === 0 && !isPending ? (
        <EmptyState
          icon={Building2}
          title="No organizations found"
          description={
            isSuperAdmin
              ? 'No organizations match your current search and filter criteria.'
              : 'You do not have an active organization membership assigned.'
          }
        />
      ) : (
        <div className="grid gap-4">
          {organizations.map((org) => (
            <Card key={org.id} className="transition-shadow hover:shadow-sm">
              <CardHeader className="flex flex-row items-start justify-between pb-2">
                <div>
                  <div className="flex items-center gap-2.5">
                    <CardTitle className="text-lg">{org.name}</CardTitle>
                    <Badge variant="outline">{org.type === 'MUNICIPALITY' ? 'Municipality' : 'Private Company'}</Badge>
                    <StatusBadge status={org.status} />
                  </div>
                  <CardDescription className="mt-1">
                    Reg: {org.registrationNumber} · {org.city ? `${org.city}, ` : ''}{org.country || 'Global'}
                  </CardDescription>
                </div>

                {isSuperAdmin && (
                  <div className="flex items-center gap-2">
                    {org.status === 'PENDING' && (
                      <>
                        <Button
                          size="sm"
                          className="bg-success text-white hover:bg-success/90"
                          onClick={() => statusMutation.mutate({ id: org.id, status: 'ACTIVE' })}
                          loading={statusMutation.isPending}
                        >
                          <CheckCircle2 />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => {
                            const reason = window.prompt('Enter rejection reason:');
                            if (reason !== null) {
                              statusMutation.mutate({ id: org.id, status: 'REJECTED', rejectionReason: reason });
                            }
                          }}
                          loading={statusMutation.isPending}
                        >
                          <XCircle />
                          Reject
                        </Button>
                      </>
                    )}

                    {org.status === 'ACTIVE' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => statusMutation.mutate({ id: org.id, status: 'SUSPENDED' })}
                        loading={statusMutation.isPending}
                      >
                        <ShieldAlert />
                        Suspend
                      </Button>
                    )}

                    {org.status === 'SUSPENDED' && (
                      <Button
                        size="sm"
                        className="bg-success text-white hover:bg-success/90"
                        onClick={() => statusMutation.mutate({ id: org.id, status: 'ACTIVE' })}
                        loading={statusMutation.isPending}
                      >
                        <CheckCircle2 />
                        Activate
                      </Button>
                    )}
                  </div>
                )}
              </CardHeader>

              <CardContent className="pt-2">
                <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
                  <div>
                    <span className="font-medium text-foreground">Email:</span> {org.email}
                  </div>
                  <div>
                    <span className="font-medium text-foreground">Phone:</span> {org.phone}
                  </div>
                  <div>
                    <span className="font-medium text-foreground">Members:</span> {org.memberships?.length ?? 0} registered
                  </div>
                </div>

                {org.rejectionReason && (
                  <div className="mt-3 rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">
                    <span className="font-semibold">Rejection reason:</span> {org.rejectionReason}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
