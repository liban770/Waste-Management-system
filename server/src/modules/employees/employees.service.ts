import { prisma } from '../../config/database.js';
import { AppError } from '../../common/errors/AppError.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuthenticatedUser } from '../../common/middleware/authenticate.js';
import type {
  CreateEmployeeInput,
  UpdateEmployeeInput,
  EmployeeQuery,
  CreateTeamInput,
  UpdateTeamInput,
  AddTeamMemberInput,
} from './employees.schemas.js';

export interface ClientContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

const EMPLOYEE_INCLUDE = {
  organization: { select: { id: true, name: true, type: true } },
  teamMemberships: {
    include: {
      team: { select: { id: true, teamCode: true, name: true, shiftType: true } },
    },
  },
};

const TEAM_INCLUDE = {
  supervisor: {
    select: { id: true, employeeNumber: true, firstName: true, lastName: true, position: true },
  },
  members: {
    include: {
      employee: {
        select: {
          id: true,
          employeeNumber: true,
          firstName: true,
          lastName: true,
          position: true,
          employmentStatus: true,
          phone: true,
        },
      },
    },
  },
};

async function findScopedEmployee(id: string, caller: AuthenticatedUser) {
  const emp = await prisma.employee.findUnique({ where: { id } });
  if (!emp) throw AppError.notFound('Employee not found');
  if (!caller.isSuperAdmin && emp.organizationId !== caller.organizationId) {
    throw AppError.notFound('Employee not found');
  }
  return emp;
}

async function findScopedTeam(teamId: string, caller: AuthenticatedUser) {
  const team = await prisma.collectionTeam.findUnique({ where: { id: teamId } });
  if (!team) throw AppError.notFound('Collection team not found');
  if (!caller.isSuperAdmin && team.organizationId !== caller.organizationId) {
    throw AppError.notFound('Collection team not found');
  }
  return team;
}

export const employeesService = {
  // ---------------------------------------------------------------
  // Employees
  // ---------------------------------------------------------------
  async listEmployees(query: EmployeeQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    if (query.department) where.department = query.department;
    if (query.position) where.position = query.position;
    if (query.employmentStatus) where.employmentStatus = query.employmentStatus;
    if (query.shiftType) where.shiftType = query.shiftType;

    if (query.search) {
      where.OR = [
        { employeeNumber: { contains: query.search, mode: 'insensitive' } },
        { firstName: { contains: query.search, mode: 'insensitive' } },
        { lastName: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { phone: { contains: query.search, mode: 'insensitive' } },
        { licenseNumber: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    return prisma.employee.findMany({
      where,
      orderBy: [{ employmentStatus: 'asc' }, { firstName: 'asc' }],
      include: EMPLOYEE_INCLUDE,
    });
  },

  async getWorkforceSummary(caller: AuthenticatedUser, organizationId?: string) {
    const where: Record<string, unknown> = {};
    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (organizationId) {
      where.organizationId = organizationId;
    }

    const [employees, activeTeamsCount] = await Promise.all([
      prisma.employee.findMany({
        where,
        select: {
          employmentStatus: true,
          position: true,
          licenseExpiry: true,
        },
      }),
      prisma.collectionTeam.count({
        where: { ...where, isActive: true },
      }),
    ]);

    const now = new Date();
    const soonThreshold = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000); // 60 days

    let activeCount = 0;
    let onLeaveCount = 0;
    let driversCount = 0;
    let collectorsCount = 0;
    let expiringLicensesCount = 0;

    for (const e of employees) {
      if (e.employmentStatus === 'ACTIVE') activeCount += 1;
      if (e.employmentStatus === 'ON_LEAVE') onLeaveCount += 1;
      if (e.position === 'DRIVER' && e.employmentStatus !== 'TERMINATED') driversCount += 1;
      if (e.position === 'WASTE_COLLECTOR' && e.employmentStatus !== 'TERMINATED') collectorsCount += 1;
      if (e.licenseExpiry && e.licenseExpiry <= soonThreshold && e.employmentStatus === 'ACTIVE') {
        expiringLicensesCount += 1;
      }
    }

    return {
      totalEmployees: employees.length,
      activeCount,
      onLeaveCount,
      driversCount,
      collectorsCount,
      activeTeamsCount,
      expiringLicensesCount,
    };
  },

  async getEmployeeById(id: string, caller: AuthenticatedUser) {
    const employee = await prisma.employee.findUnique({
      where: { id },
      include: EMPLOYEE_INCLUDE,
    });
    if (!employee) throw AppError.notFound('Employee not found');
    if (!caller.isSuperAdmin && employee.organizationId !== caller.organizationId) {
      throw AppError.notFound('Employee not found');
    }
    return employee;
  },

  async createEmployee(input: CreateEmployeeInput, caller: AuthenticatedUser, context?: ClientContext) {
    const targetOrgId = caller.isSuperAdmin
      ? input.organizationId ?? caller.organizationId
      : caller.organizationId;

    if (!targetOrgId) {
      throw AppError.badRequest('An organizationId is required to register an employee');
    }

    const employeeNumber =
      input.employeeNumber ?? `EMP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const duplicate = await prisma.employee.findUnique({
      where: { organizationId_employeeNumber: { organizationId: targetOrgId, employeeNumber } },
    });
    if (duplicate) {
      throw AppError.conflict(`Employee number ${employeeNumber} already exists`);
    }

    const created = await prisma.employee.create({
      data: {
        organizationId: targetOrgId,
        employeeNumber,
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email ? input.email.toLowerCase() : null,
        phone: input.phone,
        nationalId: input.nationalId,
        department: input.department,
        position: input.position,
        employmentStatus: input.employmentStatus,
        shiftType: input.shiftType,
        hireDate: input.hireDate ? new Date(input.hireDate) : new Date(),
        licenseNumber: input.licenseNumber ?? null,
        licenseClass: input.licenseClass ?? null,
        licenseExpiry: input.licenseExpiry ? new Date(input.licenseExpiry) : null,
        emergencyContactName: input.emergencyContactName ?? null,
        emergencyContactPhone: input.emergencyContactPhone ?? null,
        notes: input.notes,
      },
      include: EMPLOYEE_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: 'EMPLOYEE_CREATED',
      entity: 'Employee',
      entityId: created.id,
      details: {
        employeeNumber: created.employeeNumber,
        name: `${created.firstName} ${created.lastName}`,
        position: created.position,
      },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return created;
  },

  async updateEmployee(id: string, input: UpdateEmployeeInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedEmployee(id, caller);

    const updated = await prisma.employee.update({
      where: { id },
      data: {
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email === '' ? null : input.email ? input.email.toLowerCase() : input.email,
        phone: input.phone,
        nationalId: input.nationalId,
        department: input.department,
        position: input.position,
        employmentStatus: input.employmentStatus,
        shiftType: input.shiftType,
        licenseNumber: input.licenseNumber,
        licenseClass: input.licenseClass,
        licenseExpiry:
          input.licenseExpiry !== undefined ? (input.licenseExpiry ? new Date(input.licenseExpiry) : null) : undefined,
        emergencyContactName: input.emergencyContactName,
        emergencyContactPhone: input.emergencyContactPhone,
        notes: input.notes,
      },
      include: EMPLOYEE_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'EMPLOYEE_UPDATED',
      entity: 'Employee',
      entityId: id,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async deleteEmployee(id: string, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await findScopedEmployee(id, caller);
    await prisma.employee.delete({ where: { id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'EMPLOYEE_DELETED',
      entity: 'Employee',
      entityId: id,
      details: { employeeNumber: existing.employeeNumber },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },

  // ---------------------------------------------------------------
  // Collection Teams
  // ---------------------------------------------------------------
  async listTeams(caller: AuthenticatedUser, organizationId?: string) {
    const where: Record<string, unknown> = {};
    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (organizationId) {
      where.organizationId = organizationId;
    }

    return prisma.collectionTeam.findMany({
      where,
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      include: TEAM_INCLUDE,
    });
  },

  async createTeam(input: CreateTeamInput, caller: AuthenticatedUser, context?: ClientContext) {
    const targetOrgId = caller.isSuperAdmin
      ? input.organizationId ?? caller.organizationId
      : caller.organizationId;

    if (!targetOrgId) {
      throw AppError.badRequest('An organizationId is required to create a collection team');
    }

    if (input.supervisorId) {
      const sup = await prisma.employee.findUnique({ where: { id: input.supervisorId } });
      if (!sup || sup.organizationId !== targetOrgId) {
        throw AppError.notFound('Supervisor employee not found');
      }
    }

    const teamCode = input.teamCode ?? `TEAM-${Math.floor(1000 + Math.random() * 9000)}`;
    const duplicate = await prisma.collectionTeam.findUnique({
      where: { organizationId_teamCode: { organizationId: targetOrgId, teamCode } },
    });
    if (duplicate) {
      throw AppError.conflict(`Team code ${teamCode} already exists`);
    }

    const created = await prisma.collectionTeam.create({
      data: {
        organizationId: targetOrgId,
        teamCode,
        name: input.name,
        description: input.description,
        shiftType: input.shiftType,
        isActive: input.isActive,
        supervisorId: input.supervisorId ?? null,
      },
      include: TEAM_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: 'TEAM_CREATED',
      entity: 'CollectionTeam',
      entityId: created.id,
      details: { teamCode: created.teamCode, name: created.name },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return created;
  },

  async updateTeam(teamId: string, input: UpdateTeamInput, caller: AuthenticatedUser, context?: ClientContext) {
    const team = await findScopedTeam(teamId, caller);

    const updated = await prisma.collectionTeam.update({
      where: { id: teamId },
      data: {
        name: input.name,
        description: input.description,
        shiftType: input.shiftType,
        isActive: input.isActive,
        supervisorId: input.supervisorId,
      },
      include: TEAM_INCLUDE,
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: team.organizationId,
      action: 'TEAM_UPDATED',
      entity: 'CollectionTeam',
      entityId: teamId,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async deleteTeam(teamId: string, caller: AuthenticatedUser, context?: ClientContext) {
    const team = await findScopedTeam(teamId, caller);
    await prisma.collectionTeam.delete({ where: { id: teamId } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: team.organizationId,
      action: 'TEAM_DELETED',
      entity: 'CollectionTeam',
      entityId: teamId,
      details: { teamCode: team.teamCode, name: team.name },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },

  async addTeamMember(teamId: string, input: AddTeamMemberInput, caller: AuthenticatedUser, context?: ClientContext) {
    const team = await findScopedTeam(teamId, caller);
    const emp = await prisma.employee.findUnique({ where: { id: input.employeeId } });
    if (!emp || emp.organizationId !== team.organizationId) {
      throw AppError.notFound('Employee not found in this organization');
    }

    if (emp.employmentStatus === 'SUSPENDED' || emp.employmentStatus === 'TERMINATED') {
      throw AppError.conflict(
        `Employee ${emp.firstName} ${emp.lastName} is ${emp.employmentStatus} and cannot be assigned to a collection team`
      );
    }

    const member = await prisma.teamMember.upsert({
      where: { teamId_employeeId: { teamId, employeeId: input.employeeId } },
      update: { roleInTeam: input.roleInTeam },
      create: { teamId, employeeId: input.employeeId, roleInTeam: input.roleInTeam },
      include: {
        employee: {
          select: { id: true, employeeNumber: true, firstName: true, lastName: true, position: true },
        },
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: team.organizationId,
      action: 'TEAM_MEMBER_ADDED',
      entity: 'TeamMember',
      entityId: member.id,
      details: { teamId, employeeId: input.employeeId, roleInTeam: input.roleInTeam },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return member;
  },

  async removeTeamMember(teamId: string, employeeId: string, caller: AuthenticatedUser, context?: ClientContext) {
    const team = await findScopedTeam(teamId, caller);
    const existing = await prisma.teamMember.findUnique({
      where: { teamId_employeeId: { teamId, employeeId } },
    });
    if (!existing) throw AppError.notFound('Team membership not found');

    await prisma.teamMember.delete({ where: { id: existing.id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: team.organizationId,
      action: 'TEAM_MEMBER_REMOVED',
      entity: 'TeamMember',
      entityId: existing.id,
      details: { teamId, employeeId },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },
};
