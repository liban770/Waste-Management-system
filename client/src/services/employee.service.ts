import { apiClient } from './apiClient';

export type EmployeeDepartment =
  | 'SANITATION_OPERATIONS'
  | 'FLEET_LOGISTICS'
  | 'CUSTOMER_SERVICE'
  | 'FINANCE_BILLING'
  | 'COMPLIANCE_SAFETY'
  | 'ADMINISTRATION'
  | 'MAINTENANCE';

export type EmployeePosition =
  | 'DRIVER'
  | 'WASTE_COLLECTOR'
  | 'SUPERVISOR'
  | 'OPERATIONS_MANAGER'
  | 'DISPATCHER'
  | 'MECHANIC'
  | 'FINANCE_OFFICER'
  | 'CUSTOMER_SUPPORT'
  | 'SAFETY_INSPECTOR'
  | 'ADMINISTRATOR';

export type EmploymentStatus = 'ACTIVE' | 'ON_LEAVE' | 'SUSPENDED' | 'TERMINATED';
export type ShiftType = 'MORNING' | 'AFTERNOON' | 'NIGHT' | 'ROTATIONAL';

export interface Employee {
  id: string;
  organizationId: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  phone: string;
  nationalId?: string | null;
  department: EmployeeDepartment;
  position: EmployeePosition;
  employmentStatus: EmploymentStatus;
  shiftType: ShiftType;
  hireDate: string;
  licenseNumber?: string | null;
  licenseClass?: string | null;
  licenseExpiry?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  notes?: string | null;
  teamMemberships?: Array<{
    id: string;
    roleInTeam: string;
    team: { id: string; teamCode: string; name: string; shiftType: ShiftType };
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionTeam {
  id: string;
  organizationId: string;
  teamCode: string;
  name: string;
  description?: string | null;
  shiftType: ShiftType;
  isActive: boolean;
  supervisorId?: string | null;
  supervisor?: {
    id: string;
    employeeNumber: string;
    firstName: string;
    lastName: string;
    position: EmployeePosition;
  } | null;
  members: Array<{
    id: string;
    employeeId: string;
    roleInTeam: string;
    employee: {
      id: string;
      employeeNumber: string;
      firstName: string;
      lastName: string;
      position: EmployeePosition;
      employmentStatus: EmploymentStatus;
      phone: string;
    };
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface WorkforceSummary {
  totalEmployees: number;
  activeCount: number;
  onLeaveCount: number;
  driversCount: number;
  collectorsCount: number;
  activeTeamsCount: number;
  expiringLicensesCount: number;
}

export const employeeService = {
  async getEmployees(query?: { search?: string; department?: string; position?: string; employmentStatus?: string }) {
    return apiClient.get<Employee[]>('/employees', {
      query: query as Record<string, string | number>,
    });
  },

  async getSummary() {
    return apiClient.get<WorkforceSummary>('/employees/summary');
  },

  async createEmployee(payload: {
    employeeNumber?: string;
    firstName: string;
    lastName: string;
    email?: string;
    phone: string;
    department: EmployeeDepartment;
    position: EmployeePosition;
    employmentStatus?: EmploymentStatus;
    shiftType: ShiftType;
    licenseNumber?: string | null;
    licenseClass?: string | null;
    licenseExpiry?: string | null;
  }) {
    const res = await apiClient.post<Employee>('/employees', payload);
    return res.data;
  },

  async updateEmployee(
    id: string,
    payload: {
      employmentStatus?: EmploymentStatus;
      shiftType?: ShiftType;
      department?: EmployeeDepartment;
      position?: EmployeePosition;
    }
  ) {
    const res = await apiClient.patch<Employee>(`/employees/${id}`, payload);
    return res.data;
  },

  async deleteEmployee(id: string) {
    const res = await apiClient.delete<{ message: string }>(`/employees/${id}`);
    return res.data;
  },

  async getTeams() {
    return apiClient.get<CollectionTeam[]>('/employees/teams');
  },

  async createTeam(payload: {
    teamCode?: string;
    name: string;
    description?: string;
    shiftType: ShiftType;
    supervisorId?: string | null;
  }) {
    const res = await apiClient.post<CollectionTeam>('/employees/teams', payload);
    return res.data;
  },

  async addTeamMember(teamId: string, payload: { employeeId: string; roleInTeam: string }) {
    const res = await apiClient.post(`/employees/teams/${teamId}/members`, payload);
    return res.data;
  },

  async removeTeamMember(teamId: string, employeeId: string) {
    const res = await apiClient.delete(`/employees/teams/${teamId}/members/${employeeId}`);
    return res.data;
  },

  async deleteTeam(teamId: string) {
    const res = await apiClient.delete(`/employees/teams/${teamId}`);
    return res.data;
  },
};
