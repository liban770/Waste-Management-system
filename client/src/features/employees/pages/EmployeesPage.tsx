import { useState, useEffect, useMemo, useCallback, type FormEvent } from 'react';
import {
  UsersRound,
  UserPlus,
  Plus,
  Search,
  Phone,
  Mail,
  ShieldCheck,
  AlertTriangle,
  Trash2,
  X,
  AlertCircle,
  Clock,
  Briefcase,
  UserMinus,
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
  employeeService,
  type Employee,
  type CollectionTeam,
  type WorkforceSummary,
  type EmployeeDepartment,
  type EmployeePosition,
  type EmploymentStatus,
  type ShiftType,
} from '@/services/employee.service';

const STATUS_BADGES: Record<EmploymentStatus, string> = {
  ACTIVE: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  ON_LEAVE: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  SUSPENDED: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  TERMINATED: 'bg-slate-600/20 text-slate-400 border-slate-700',
};

const POSITION_LABELS: Record<EmployeePosition, string> = {
  DRIVER: 'Driver',
  WASTE_COLLECTOR: 'Waste Collector',
  SUPERVISOR: 'Supervisor',
  OPERATIONS_MANAGER: 'Operations Manager',
  DISPATCHER: 'Dispatcher',
  MECHANIC: 'Mechanic',
  FINANCE_OFFICER: 'Finance Officer',
  CUSTOMER_SUPPORT: 'Customer Support',
  SAFETY_INSPECTOR: 'Safety Inspector',
  ADMINISTRATOR: 'Administrator',
};

const DEPARTMENT_LABELS: Record<EmployeeDepartment, string> = {
  SANITATION_OPERATIONS: 'Sanitation Operations',
  FLEET_LOGISTICS: 'Fleet & Logistics',
  CUSTOMER_SERVICE: 'Customer Service',
  FINANCE_BILLING: 'Finance & Billing',
  COMPLIANCE_SAFETY: 'Compliance & Safety',
  ADMINISTRATION: 'Administration',
  MAINTENANCE: 'Workshop & Maintenance',
};

export function EmployeesPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('employees:manage');

  const [activeTab, setActiveTab] = useState<'directory' | 'teams'>('directory');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [teams, setTeams] = useState<CollectionTeam[]>([]);
  const [summary, setSummary] = useState<WorkforceSummary | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [positionFilter, setPositionFilter] = useState<string>('ALL');

  // Modals
  const [isAddEmpOpen, setIsAddEmpOpen] = useState(false);
  const [isAddTeamOpen, setIsAddTeamOpen] = useState(false);
  const [managingTeam, setManagingTeam] = useState<CollectionTeam | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Employee Form
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState<EmployeeDepartment>('SANITATION_OPERATIONS');
  const [position, setPosition] = useState<EmployeePosition>('WASTE_COLLECTOR');
  const [shiftType, setShiftType] = useState<ShiftType>('MORNING');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [licenseClass, setLicenseClass] = useState('');
  const [licenseExpiry, setLicenseExpiry] = useState('');

  // Team Form
  const [teamName, setTeamName] = useState('');
  const [teamShift, setTeamShift] = useState<ShiftType>('MORNING');
  const [teamDesc, setTeamDesc] = useState('');
  const [teamSupervisorId, setTeamSupervisorId] = useState('');

  // Add Member Form
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [roleInTeam, setRoleInTeam] = useState('COLLECTOR');

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [empRes, teamRes, sumRes] = await Promise.all([
        employeeService.getEmployees(),
        employeeService.getTeams(),
        employeeService.getSummary(),
      ]);
      const loadedEmps = empRes.data ?? [];
      const loadedTeams = teamRes.data ?? [];
      setEmployees(loadedEmps);
      setTeams(loadedTeams);
      setSummary(sumRes.data ?? null);

      setManagingTeam((prev) => (prev ? loadedTeams.find((t) => t.id === prev.id) ?? null : null));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load workforce data');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredEmployees = useMemo(() => {
    return employees.filter((e) => {
      const q = search.trim().toLowerCase();
      const fullName = `${e.firstName} ${e.lastName}`.toLowerCase();
      const matchesSearch =
        q === '' ||
        fullName.includes(q) ||
        e.employeeNumber.toLowerCase().includes(q) ||
        e.phone.toLowerCase().includes(q) ||
        (e.email && e.email.toLowerCase().includes(q)) ||
        (e.licenseNumber && e.licenseNumber.toLowerCase().includes(q));

      const matchesPos = positionFilter === 'ALL' || e.position === positionFilter;
      return matchesSearch && matchesPos;
    });
  }, [employees, search, positionFilter]);

  const handleCreateEmployee = async (e: FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !phone.trim()) {
      setFormError('First name, last name, and phone number are required.');
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError(null);
      await employeeService.createEmployee({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim() || undefined,
        phone: phone.trim(),
        department,
        position,
        shiftType,
        licenseNumber: licenseNumber.trim() || null,
        licenseClass: licenseClass.trim() || null,
        licenseExpiry: licenseExpiry || null,
      });
      setIsAddEmpOpen(false);
      setFirstName('');
      setLastName('');
      setEmail('');
      setPhone('');
      setLicenseNumber('');
      setLicenseClass('');
      setLicenseExpiry('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to register employee');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStatusChange = async (emp: Employee, nextStatus: EmploymentStatus) => {
    try {
      await employeeService.updateEmployee(emp.id, { employmentStatus: nextStatus });
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to update status');
    }
  };

  const handleDeleteEmployee = async (emp: Employee) => {
    if (!window.confirm(`Delete employee ${emp.firstName} ${emp.lastName} (${emp.employeeNumber})?`)) return;
    try {
      await employeeService.deleteEmployee(emp.id);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete employee');
    }
  };

  const handleCreateTeam = async (e: FormEvent) => {
    e.preventDefault();
    if (!teamName.trim()) {
      setFormError('Team name is required.');
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError(null);
      await employeeService.createTeam({
        name: teamName.trim(),
        description: teamDesc.trim() || undefined,
        shiftType: teamShift,
        supervisorId: teamSupervisorId || null,
      });
      setIsAddTeamOpen(false);
      setTeamName('');
      setTeamDesc('');
      setTeamSupervisorId('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create collection team');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddMember = async (e: FormEvent) => {
    e.preventDefault();
    if (!managingTeam || !selectedMemberId) return;
    try {
      setIsSubmitting(true);
      setFormError(null);
      await employeeService.addTeamMember(managingTeam.id, {
        employeeId: selectedMemberId,
        roleInTeam: roleInTeam.trim() || 'COLLECTOR',
      });
      setSelectedMemberId('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to add team member');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveMember = async (teamId: string, employeeId: string) => {
    try {
      await employeeService.removeTeamMember(teamId, employeeId);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to remove member');
    }
  };

  const handleDeleteTeam = async (team: CollectionTeam) => {
    if (!window.confirm(`Delete collection team "${team.name}"?`)) return;
    try {
      await employeeService.deleteTeam(team.id);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete team');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <UsersRound className="h-7 w-7 text-emerald-400" />
            Employee Management
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage sanitation crews, drivers, supervisors, commercial driver licenses, shifts, and
            collection team rosters.
          </p>
        </div>

        {canManage && (
          <div className="flex flex-wrap gap-2 shrink-0">
            <Button
              variant="outline"
              onClick={() => {
                setFormError(null);
                setIsAddTeamOpen(true);
              }}
              className="border-slate-700 text-slate-200 hover:bg-slate-800"
            >
              <Plus className="h-4 w-4 mr-1" /> New Team
            </Button>
            <Button
              onClick={() => {
                setFormError(null);
                setIsAddEmpOpen(true);
              }}
              className="bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5"
            >
              <UserPlus className="h-4 w-4" /> Register Employee
            </Button>
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Active Workforce</CardDescription>
            <CardTitle className="text-2xl font-semibold text-emerald-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : summary?.activeCount ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">
            {summary?.totalEmployees ?? 0} total staff • {summary?.onLeaveCount ?? 0} on leave
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Drivers & Collectors</CardDescription>
            <CardTitle className="text-2xl font-semibold text-white">
              {isLoading ? (
                <Skeleton className="h-8 w-20" />
              ) : (
                `${summary?.driversCount ?? 0} / ${summary?.collectorsCount ?? 0}`
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">Licensed drivers / field collectors</CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Active Collection Teams</CardDescription>
            <CardTitle className="text-2xl font-semibold text-sky-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : summary?.activeTeamsCount ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">Operational field squads</CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">License Alerts (60d)</CardDescription>
            <CardTitle className="text-2xl font-semibold text-amber-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : summary?.expiringLicensesCount ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">Driver licenses expiring soon</CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-800 pb-3">
        <Button
          variant={activeTab === 'directory' ? 'default' : 'ghost'}
          onClick={() => setActiveTab('directory')}
          className={
            activeTab === 'directory'
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }
        >
          Workforce Directory ({employees.length})
        </Button>
        <Button
          variant={activeTab === 'teams' ? 'default' : 'ghost'}
          onClick={() => setActiveTab('teams')}
          className={
            activeTab === 'teams'
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }
        >
          Collection Teams ({teams.length})
        </Button>
      </div>

      {error && (
        <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-300">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* TAB 1: DIRECTORY */}
      {activeTab === 'directory' && (
        <div className="space-y-4">
          <Card className="bg-slate-900 border-slate-800">
            <CardContent className="p-4 flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search employees by name, ID, phone, email, or driver license..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 bg-slate-800 border-slate-700 text-white placeholder:text-slate-500"
                />
              </div>
              <select
                aria-label="Filter by Position"
                value={positionFilter}
                onChange={(e) => setPositionFilter(e.target.value)}
                className="bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-xs"
              >
                <option value="ALL">All Positions</option>
                {(Object.keys(POSITION_LABELS) as EmployeePosition[]).map((p) => (
                  <option key={p} value={p}>
                    {POSITION_LABELS[p]}
                  </option>
                ))}
              </select>
            </CardContent>
          </Card>

          {isLoading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
          ) : filteredEmployees.length === 0 ? (
            <Card className="bg-slate-900 border-slate-800 py-12 text-center">
              <CardContent className="space-y-2">
                <UsersRound className="h-12 w-12 text-slate-600 mx-auto" />
                <h3 className="text-lg font-medium text-white">No employees found</h3>
                <p className="text-sm text-slate-400">Register staff members to organize shifts and field teams.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredEmployees.map((emp) => {
                const isLicenseExpiring =
                  emp.licenseExpiry &&
                  new Date(emp.licenseExpiry).getTime() <= Date.now() + 60 * 24 * 60 * 60 * 1000;
                return (
                  <Card key={emp.id} className="bg-slate-900 border-slate-800 hover:border-slate-700">
                    <CardContent className="p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                      <div className="space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                            {emp.employeeNumber}
                          </span>
                          <h3 className="text-base font-semibold text-white">
                            {emp.firstName} {emp.lastName}
                          </h3>
                          <Badge className={STATUS_BADGES[emp.employmentStatus]}>
                            {emp.employmentStatus.replace('_', ' ')}
                          </Badge>
                          <Badge variant="outline" className="border-slate-700 text-sky-300 text-[10px]">
                            {POSITION_LABELS[emp.position]}
                          </Badge>
                          <Badge variant="outline" className="border-slate-700 text-slate-400 text-[10px]">
                            {DEPARTMENT_LABELS[emp.department]}
                          </Badge>
                        </div>

                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                          <span className="flex items-center gap-1">
                            <Phone className="h-3.5 w-3.5 text-slate-500" /> {emp.phone}
                          </span>
                          {emp.email && (
                            <span className="flex items-center gap-1">
                              <Mail className="h-3.5 w-3.5 text-slate-500" /> {emp.email}
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-500" /> {emp.shiftType} Shift
                          </span>
                          {emp.licenseNumber && (
                            <span
                              className={`flex items-center gap-1 ${
                                isLicenseExpiring ? 'text-amber-400 font-medium' : 'text-emerald-300'
                              }`}
                            >
                              {isLicenseExpiring ? (
                                <AlertTriangle className="h-3.5 w-3.5" />
                              ) : (
                                <ShieldCheck className="h-3.5 w-3.5" />
                              )}
                              License: {emp.licenseNumber}
                              {emp.licenseExpiry &&
                                ` (Exp: ${new Date(emp.licenseExpiry).toLocaleDateString()})`}
                            </span>
                          )}
                        </div>

                        {emp.teamMemberships && emp.teamMemberships.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <Briefcase className="h-3.5 w-3.5 text-slate-500" />
                            {emp.teamMemberships.map((tm) => (
                              <Badge
                                key={tm.id}
                                className="bg-slate-800 text-slate-300 border-slate-700 text-[10px]"
                              >
                                {tm.team.name} ({tm.roleInTeam})
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>

                      {canManage && (
                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            aria-label={`Status for ${emp.firstName}`}
                            value={emp.employmentStatus}
                            onChange={(e) => handleStatusChange(emp, e.target.value as EmploymentStatus)}
                            className="bg-slate-800 border border-slate-700 text-white rounded-md h-8 px-2 text-xs"
                          >
                            <option value="ACTIVE">Active</option>
                            <option value="ON_LEAVE">On Leave</option>
                            <option value="SUSPENDED">Suspended</option>
                            <option value="TERMINATED">Terminated</option>
                          </select>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDeleteEmployee(emp)}
                            className="border-slate-700 text-red-400 hover:bg-red-950/30"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: COLLECTION TEAMS */}
      {activeTab === 'teams' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {teams.map((team) => (
            <Card key={team.id} className="bg-slate-900 border-slate-800 flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                        {team.teamCode}
                      </span>
                      <CardTitle className="text-base text-white">{team.name}</CardTitle>
                    </div>
                    {team.description && (
                      <CardDescription className="text-xs text-slate-400 mt-1">
                        {team.description}
                      </CardDescription>
                    )}
                  </div>
                  <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 text-[10px]">
                    {team.shiftType}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {team.supervisor && (
                  <p className="text-xs text-slate-400">
                    Supervisor:{' '}
                    <strong className="text-slate-200">
                      {team.supervisor.firstName} {team.supervisor.lastName}
                    </strong>
                  </p>
                )}

                <div className="space-y-1.5 pt-2 border-t border-slate-800">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Roster Members ({team.members.length})
                  </div>
                  {team.members.length === 0 ? (
                    <p className="text-xs italic text-slate-600">No crew members assigned yet.</p>
                  ) : (
                    team.members.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between text-xs p-2 rounded bg-slate-950/60 border border-slate-800"
                      >
                        <div>
                          <span className="text-white font-medium">
                            {m.employee.firstName} {m.employee.lastName}
                          </span>
                          <span className="text-slate-500 ml-2 font-mono">{m.roleInTeam}</span>
                        </div>
                        {canManage && (
                          <button
                            aria-label={`Remove ${m.employee.firstName}`}
                            onClick={() => handleRemoveMember(team.id, m.employeeId)}
                            className="text-slate-500 hover:text-red-400"
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {canManage && (
                  <div className="flex justify-between pt-2 border-t border-slate-800">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setManagingTeam(team);
                        setFormError(null);
                      }}
                      className="border-slate-700 text-slate-200 hover:bg-slate-800 text-xs"
                    >
                      <UserPlus className="h-3.5 w-3.5 mr-1 text-emerald-400" /> Add Member
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteTeam(team)}
                      className="text-red-400 hover:bg-red-950/30 text-xs"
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

      {/* REGISTER EMPLOYEE MODAL */}
      {isAddEmpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-emerald-400" /> Register Employee
              </h2>
              <button onClick={() => setIsAddEmpOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-300">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleCreateEmployee} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="empFirst" className="text-slate-200">First Name *</Label>
                  <Input
                    id="empFirst"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="empLast" className="text-slate-200">Last Name *</Label>
                  <Input
                    id="empLast"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="empPhone" className="text-slate-200">Phone *</Label>
                  <Input
                    id="empPhone"
                    required
                    placeholder="+254-700-123456"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="empEmail" className="text-slate-200">Email</Label>
                  <Input
                    id="empEmail"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="empDept" className="text-slate-200">Department</Label>
                  <select
                    id="empDept"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value as EmployeeDepartment)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-2 text-xs"
                  >
                    {(Object.keys(DEPARTMENT_LABELS) as EmployeeDepartment[]).map((d) => (
                      <option key={d} value={d}>
                        {DEPARTMENT_LABELS[d]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="empPos" className="text-slate-200">Position</Label>
                  <select
                    id="empPos"
                    value={position}
                    onChange={(e) => setPosition(e.target.value as EmployeePosition)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-2 text-xs"
                  >
                    {(Object.keys(POSITION_LABELS) as EmployeePosition[]).map((p) => (
                      <option key={p} value={p}>
                        {POSITION_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="empShift" className="text-slate-200">Shift</Label>
                  <select
                    id="empShift"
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
              </div>

              <div className="grid grid-cols-3 gap-3 bg-slate-950/60 p-3 rounded border border-slate-800">
                <div className="space-y-1">
                  <Label htmlFor="empLic" className="text-xs text-slate-300">Driver License #</Label>
                  <Input
                    id="empLic"
                    placeholder="DL-KE-..."
                    value={licenseNumber}
                    onChange={(e) => setLicenseNumber(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="empLicClass" className="text-xs text-slate-300">License Class</Label>
                  <Input
                    id="empLicClass"
                    placeholder="Class CE"
                    value={licenseClass}
                    onChange={(e) => setLicenseClass(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="empLicExp" className="text-xs text-slate-300">Expiry Date</Label>
                  <Input
                    id="empLicExp"
                    type="date"
                    value={licenseExpiry}
                    onChange={(e) => setLicenseExpiry(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button type="button" variant="outline" onClick={() => setIsAddEmpOpen(false)} className="border-slate-700 text-slate-300">
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-500 text-white">
                  {isSubmitting ? 'Saving...' : 'Save Employee'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE TEAM MODAL */}
      {isAddTeamOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white">Create Collection Team</h2>
              <button onClick={() => setIsAddTeamOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateTeam} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="tName" className="text-slate-200">Team Name *</Label>
                <Input
                  id="tName"
                  required
                  placeholder="e.g. Westlands Night Crew"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="tShift" className="text-slate-200">Shift</Label>
                  <select
                    id="tShift"
                    value={teamShift}
                    onChange={(e) => setTeamShift(e.target.value as ShiftType)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-2 text-xs"
                  >
                    <option value="MORNING">Morning</option>
                    <option value="AFTERNOON">Afternoon</option>
                    <option value="NIGHT">Night</option>
                    <option value="ROTATIONAL">Rotational</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tSup" className="text-slate-200">Supervisor</Label>
                  <select
                    id="tSup"
                    value={teamSupervisorId}
                    onChange={(e) => setTeamSupervisorId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-2 text-xs"
                  >
                    <option value="">None</option>
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.firstName} {e.lastName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tDesc" className="text-slate-200">Description</Label>
                <Input
                  id="tDesc"
                  placeholder="Zone coverage or crew mission"
                  value={teamDesc}
                  onChange={(e) => setTeamDesc(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button type="button" variant="outline" onClick={() => setIsAddTeamOpen(false)} className="border-slate-700 text-slate-300">
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-500 text-white">
                  {isSubmitting ? 'Creating...' : 'Create Team'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD TEAM MEMBER MODAL */}
      {managingTeam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white">Add Member to {managingTeam.name}</h2>
              <button onClick={() => setManagingTeam(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            {formError && (
              <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-300">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}
            <form onSubmit={handleAddMember} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="memEmp" className="text-slate-200">Select Employee *</Label>
                <select
                  id="memEmp"
                  required
                  value={selectedMemberId}
                  onChange={(e) => setSelectedMemberId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                >
                  <option value="">Choose an employee...</option>
                  {employees
                    .filter((e) => e.employmentStatus === 'ACTIVE' || e.employmentStatus === 'ON_LEAVE')
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.firstName} {e.lastName} ({POSITION_LABELS[e.position]})
                      </option>
                    ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="memRole" className="text-slate-200">Role in Team</Label>
                <Input
                  id="memRole"
                  value={roleInTeam}
                  onChange={(e) => setRoleInTeam(e.target.value.toUpperCase())}
                  placeholder="DRIVER / LEAD_COLLECTOR / COLLECTOR"
                  className="bg-slate-800 border-slate-700 text-white font-mono"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button type="button" variant="outline" onClick={() => setManagingTeam(null)} className="border-slate-700 text-slate-300">
                  Close
                </Button>
                <Button type="submit" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-500 text-white">
                  Add to Roster
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
