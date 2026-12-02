export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string | null;
  isSuperAdmin: boolean;
  status: 'ACTIVE' | 'PENDING' | 'SUSPENDED';
  permissions?: string[];
  lastLoginAt?: string | null;
  activeOrganization?: {
    id: string;
    name: string;
    type: 'MUNICIPALITY' | 'PRIVATE_COMPANY';
    status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'REJECTED';
    roleTitle: string;
  } | null;
  memberships?: Array<{
    id: string;
    roleTitle: string;
    organization: {
      id: string;
      name: string;
      type: 'MUNICIPALITY' | 'PRIVATE_COMPANY';
      status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'REJECTED';
    };
  }>;
}

export interface Permission {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  module: string;
  createdAt: string;
}

export interface Role {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  isSystem: boolean;
  organizationId?: string | null;
  rolePermissions: Array<{
    permission: {
      code: string;
      name: string;
      module: string;
    };
  }>;
  _count?: {
    membershipRoles: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface Organization {
  id: string;
  name: string;
  type: 'MUNICIPALITY' | 'PRIVATE_COMPANY';
  status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'REJECTED';
  registrationNumber: string;
  taxNumber?: string | null;
  email: string;
  phone: string;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
  updatedAt: string;
  memberships?: Array<{
    id: string;
    roleTitle: string;
    user: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
    };
  }>;
}
