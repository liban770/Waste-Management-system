import { prisma } from '../src/config/database.js';
import { securityUtils } from '../src/modules/auth/auth.utils.js';

export const SYSTEM_PERMISSIONS = [
  // Organizations
  { code: 'organizations:view', name: 'View Organizations', module: 'organizations', description: 'View organization profiles and details' },
  { code: 'organizations:create', name: 'Register Organizations', module: 'organizations', description: 'Register new organization applications' },
  { code: 'organizations:update', name: 'Update Organization Profile', module: 'organizations', description: 'Edit organization profile details' },
  { code: 'organizations:status', name: 'Approve/Suspend Organizations', module: 'organizations', description: 'Approve, suspend, or reject organizations' },

  // Users
  { code: 'users:view', name: 'View Users', module: 'users', description: 'View users and staff accounts' },
  { code: 'users:manage', name: 'Manage Users', module: 'users', description: 'Create, update, and manage user accounts' },

  // Roles & Permissions
  { code: 'roles:view', name: 'View Roles', module: 'roles', description: 'View system and organization roles' },
  { code: 'roles:manage', name: 'Manage Roles', module: 'roles', description: 'Create and edit organization roles and permissions' },

  // Geography
  { code: 'geography:view', name: 'View Geography', module: 'geography', description: 'View cities, districts, and neighborhoods' },
  { code: 'geography:manage', name: 'Manage Geography', module: 'geography', description: 'Create and manage service areas and locations' },

  // Customers
  { code: 'customers:view', name: 'View Customers', module: 'customers', description: 'View customer accounts and addresses' },
  { code: 'customers:manage', name: 'Manage Customers', module: 'customers', description: 'Register and manage customer profiles' },

  // Waste Management
  { code: 'waste:view', name: 'View Waste Classification', module: 'waste', description: 'View waste categories and recorded quantities' },
  { code: 'waste:manage', name: 'Manage Waste Classification', module: 'waste', description: 'Manage waste types and disposal records' },

  // Collections
  { code: 'collections:view', name: 'View Collections', module: 'collections', description: 'View collection requests and history' },
  { code: 'collections:create', name: 'Create Collections', module: 'collections', description: 'Submit collection requests' },
  { code: 'collections:update', name: 'Update Collections', module: 'collections', description: 'Update collection status and records' },
  { code: 'collections:approve', name: 'Approve Collections', module: 'collections', description: 'Approve and schedule collection requests' },

  // Schedules
  { code: 'schedules:view', name: 'View Schedules', module: 'schedules', description: 'View collection calendar and schedules' },
  { code: 'schedules:manage', name: 'Manage Schedules', module: 'schedules', description: 'Create and assign recurring schedules' },

  // Routes
  { code: 'routes:view', name: 'View Routes', module: 'routes', description: 'View collection routes and stops' },
  { code: 'routes:manage', name: 'Manage Routes', module: 'routes', description: 'Create and assign collection routes' },

  // Vehicles & Fleet
  { code: 'vehicles:view', name: 'View Vehicles', module: 'vehicles', description: 'View fleet inventory and availability' },
  { code: 'vehicles:manage', name: 'Manage Vehicles', module: 'vehicles', description: 'Register vehicles, maintenance, and fuel records' },

  // Employees
  { code: 'employees:view', name: 'View Employees', module: 'employees', description: 'View workforce directory and departments' },
  { code: 'employees:manage', name: 'Manage Employees', module: 'employees', description: 'Manage employee profiles and assignments' },

  // Operational Assignments
  { code: 'assignments:view', name: 'View Assignments', module: 'assignments', description: 'View team, driver, and vehicle assignments' },
  { code: 'assignments:manage', name: 'Manage Assignments', module: 'assignments', description: 'Create and dispatch operational assignments' },

  // Complaints & Illegal Dumping
  { code: 'complaints:view', name: 'View Complaints', module: 'complaints', description: 'View complaints and illegal dumping reports' },
  { code: 'complaints:create', name: 'Submit Complaints', module: 'complaints', description: 'Submit sanitation complaints and dumping reports' },
  { code: 'complaints:manage', name: 'Manage Complaints', module: 'complaints', description: 'Assign, investigate, and resolve complaints' },

  // Contracts & Subscriptions
  { code: 'contracts:view', name: 'View Contracts', module: 'contracts', description: 'View service plans, subscriptions, and contracts' },
  { code: 'contracts:manage', name: 'Manage Contracts', module: 'contracts', description: 'Create service plans and manage subscriptions' },

  // Billing & Payments
  { code: 'billing:view', name: 'View Billing', module: 'billing', description: 'View invoices and payment receipts' },
  { code: 'billing:manage', name: 'Manage Billing', module: 'billing', description: 'Generate invoices and record payments' },

  // Reports & Analytics
  { code: 'reports:view', name: 'View Reports', module: 'reports', description: 'View operational, financial, and collection reports' },
  { code: 'reports:export', name: 'Export Reports', module: 'reports', description: 'Export reports as PDF, Excel, and CSV' },

  // Settings & System
  { code: 'settings:view', name: 'View Settings', module: 'settings', description: 'View organization profile and system preferences' },
  { code: 'settings:manage', name: 'Manage Settings', module: 'settings', description: 'Configure system settings and organization preferences' },
  { code: 'audit-logs:view', name: 'View Audit Logs', module: 'settings', description: 'View system audit trails and security logs' },
];

export const SYSTEM_ROLES: Array<{
  code: string;
  name: string;
  description: string;
  permissionCodes: string[];
}> = [
  {
    code: 'SUPER_ADMIN',
    name: 'Super Administrator',
    description: 'Full platform-wide access and authority across all organizations',
    permissionCodes: SYSTEM_PERMISSIONS.map((p) => p.code),
  },
  {
    code: 'MUNICIPAL_ADMIN',
    name: 'Municipal Administrator',
    description: 'Full municipal waste management and sanitation authority',
    permissionCodes: [
      'organizations:view',
      'organizations:update',
      'users:view',
      'users:manage',
      'roles:view',
      'roles:manage',
      'geography:view',
      'geography:manage',
      'customers:view',
      'customers:manage',
      'waste:view',
      'waste:manage',
      'collections:view',
      'collections:create',
      'collections:update',
      'collections:approve',
      'schedules:view',
      'schedules:manage',
      'routes:view',
      'routes:manage',
      'vehicles:view',
      'vehicles:manage',
      'employees:view',
      'employees:manage',
      'assignments:view',
      'assignments:manage',
      'complaints:view',
      'complaints:create',
      'complaints:manage',
      'contracts:view',
      'contracts:manage',
      'billing:view',
      'billing:manage',
      'reports:view',
      'reports:export',
      'settings:view',
      'settings:manage',
      'audit-logs:view',
    ],
  },
  {
    code: 'COMPANY_ADMIN',
    name: 'Company Administrator',
    description: 'Full private waste management company authority',
    permissionCodes: [
      'organizations:view',
      'organizations:update',
      'users:view',
      'users:manage',
      'roles:view',
      'roles:manage',
      'geography:view',
      'geography:manage',
      'customers:view',
      'customers:manage',
      'waste:view',
      'waste:manage',
      'collections:view',
      'collections:create',
      'collections:update',
      'collections:approve',
      'schedules:view',
      'schedules:manage',
      'routes:view',
      'routes:manage',
      'vehicles:view',
      'vehicles:manage',
      'employees:view',
      'employees:manage',
      'assignments:view',
      'assignments:manage',
      'complaints:view',
      'complaints:create',
      'complaints:manage',
      'contracts:view',
      'contracts:manage',
      'billing:view',
      'billing:manage',
      'reports:view',
      'reports:export',
      'settings:view',
      'settings:manage',
      'audit-logs:view',
    ],
  },
  {
    code: 'OPERATIONS_MANAGER',
    name: 'Operations Manager',
    description: 'Manage collection operations, schedules, routes, vehicles, and assignments',
    permissionCodes: [
      'waste:view',
      'waste:manage',
      'collections:view',
      'collections:create',
      'collections:update',
      'collections:approve',
      'schedules:view',
      'schedules:manage',
      'routes:view',
      'routes:manage',
      'vehicles:view',
      'vehicles:manage',
      'employees:view',
      'assignments:view',
      'assignments:manage',
      'reports:view',
    ],
  },
  {
    code: 'SUPERVISOR',
    name: 'Supervisor',
    description: 'Monitor teams and verify completed collections',
    permissionCodes: [
      'waste:view',
      'waste:manage',
      'collections:view',
      'collections:update',
      'schedules:view',
      'routes:view',
      'assignments:view',
      'complaints:view',
      'complaints:manage',
      'reports:view',
    ],
  },
  {
    code: 'FINANCE_OFFICER',
    name: 'Finance Officer',
    description: 'Manage contracts, invoices, payments, and financial reports',
    permissionCodes: [
      'customers:view',
      'contracts:view',
      'contracts:manage',
      'billing:view',
      'billing:manage',
      'reports:view',
      'reports:export',
    ],
  },
  {
    code: 'DRIVER',
    name: 'Driver',
    description: 'View assigned vehicles, routes, and collection schedules',
    permissionCodes: ['schedules:view', 'routes:view', 'vehicles:view', 'assignments:view'],
  },
  {
    code: 'WASTE_COLLECTOR',
    name: 'Waste Collector',
    description: 'View assigned collection tasks and submit collection quantity records',
    permissionCodes: ['collections:view', 'collections:update', 'assignments:view'],
  },
  {
    code: 'CUSTOMER',
    name: 'Customer',
    description: 'Manage personal profile, collection requests, invoices, and complaints',
    permissionCodes: ['collections:view', 'collections:create', 'complaints:view', 'complaints:create', 'billing:view'],
  },
];

async function seed() {
  const defaultPassword = await securityUtils.hashPassword('Admin@EcoTrack2026!');

  // 1. Seed Permissions
  for (const perm of SYSTEM_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: { name: perm.name, module: perm.module, description: perm.description },
      create: perm,
    });
  }

  // 2. Seed System Roles & RolePermissions
  const permissionMap = new Map((await prisma.permission.findMany()).map((p) => [p.code, p.id]));

  for (const roleData of SYSTEM_ROLES) {
    let role = await prisma.role.findFirst({
      where: { code: roleData.code, organizationId: null },
    });

    if (!role) {
      role = await prisma.role.create({
        data: {
          name: roleData.name,
          code: roleData.code,
          description: roleData.description,
          isSystem: true,
        },
      });
    } else {
      role = await prisma.role.update({
        where: { id: role.id },
        data: {
          name: roleData.name,
          description: roleData.description,
          isSystem: true,
        },
      });
    }

    // Seed role permissions
    for (const pCode of roleData.permissionCodes) {
      const pId = permissionMap.get(pCode);
      if (pId) {
        await prisma.rolePermission.upsert({
          where: {
            roleId_permissionId: {
              roleId: role.id,
              permissionId: pId,
            },
          },
          update: {},
          create: {
            roleId: role.id,
            permissionId: pId,
          },
        });
      }
    }
  }

  // 3. Super Administrator
  const superAdmin = await prisma.user.upsert({
    where: { email: 'superadmin@ecotrack.gov' },
    update: { isSuperAdmin: true },
    create: {
      email: 'superadmin@ecotrack.gov',
      passwordHash: defaultPassword,
      firstName: 'System',
      lastName: 'Administrator',
      isSuperAdmin: true,
      status: 'ACTIVE',
    },
  });

  // 4. Sample Municipality
  const municipalRole = await prisma.role.findFirstOrThrow({ where: { code: 'MUNICIPAL_ADMIN', organizationId: null } });

  let municipality = await prisma.organization.findFirst({
    where: { registrationNumber: 'MUN-METRO-001' },
  });
  if (!municipality) {
    municipality = await prisma.organization.create({
      data: {
        name: 'Metro City Sanitation Board',
        type: 'MUNICIPALITY',
        status: 'ACTIVE',
        registrationNumber: 'MUN-METRO-001',
        taxNumber: 'TAX-MUN-9988',
        email: 'contact@metrocity.gov',
        phone: '+1-555-0100',
        address: '100 Civic Center Plaza',
        city: 'Metro City',
        country: 'United States',
      },
    });
  }

  const municipalAdmin = await prisma.user.upsert({
    where: { email: 'municipal.admin@metrocity.gov' },
    update: {},
    create: {
      email: 'municipal.admin@metrocity.gov',
      passwordHash: defaultPassword,
      firstName: 'Sarah',
      lastName: 'Jenkins',
      status: 'ACTIVE',
      isSuperAdmin: false,
    },
  });

  const municipalMembership = await prisma.organizationMembership.upsert({
    where: {
      userId_organizationId: {
        userId: municipalAdmin.id,
        organizationId: municipality.id,
      },
    },
    update: {},
    create: {
      userId: municipalAdmin.id,
      organizationId: municipality.id,
      roleTitle: 'Municipal Administrator',
      isDefault: true,
      status: 'ACTIVE',
    },
  });

  await prisma.membershipRole.upsert({
    where: {
      membershipId_roleId: {
        membershipId: municipalMembership.id,
        roleId: municipalRole.id,
      },
    },
    update: {},
    create: {
      membershipId: municipalMembership.id,
      roleId: municipalRole.id,
    },
  });

  // 5. Sample Private Company
  const companyRole = await prisma.role.findFirstOrThrow({ where: { code: 'COMPANY_ADMIN', organizationId: null } });

  let company = await prisma.organization.findFirst({
    where: { registrationNumber: 'PVT-CLEAN-002' },
  });
  if (!company) {
    company = await prisma.organization.create({
      data: {
        name: 'CleanFuture Waste Solutions',
        type: 'PRIVATE_COMPANY',
        status: 'ACTIVE',
        registrationNumber: 'PVT-CLEAN-002',
        taxNumber: 'TAX-PVT-4433',
        email: 'info@cleanfuture.com',
        phone: '+1-555-0200',
        address: '450 Industrial Parkway',
        city: 'Metro City',
        country: 'United States',
      },
    });
  }

  const companyAdmin = await prisma.user.upsert({
    where: { email: 'company.admin@cleanfuture.com' },
    update: {},
    create: {
      email: 'company.admin@cleanfuture.com',
      passwordHash: defaultPassword,
      firstName: 'Marcus',
      lastName: 'Vance',
      status: 'ACTIVE',
      isSuperAdmin: false,
    },
  });

  const companyMembership = await prisma.organizationMembership.upsert({
    where: {
      userId_organizationId: {
        userId: companyAdmin.id,
        organizationId: company.id,
      },
    },
    update: {},
    create: {
      userId: companyAdmin.id,
      organizationId: company.id,
      roleTitle: 'Company Administrator',
      isDefault: true,
      status: 'ACTIVE',
    },
  });

  await prisma.membershipRole.upsert({
    where: {
      membershipId_roleId: {
        membershipId: companyMembership.id,
        roleId: companyRole.id,
      },
    },
    update: {},
    create: {
      membershipId: companyMembership.id,
      roleId: companyRole.id,
    },
  });

  // 6. Sample Pending Organization
  const existingPending = await prisma.organization.findFirst({
    where: { registrationNumber: 'PVT-GREEN-003' },
  });
  if (!existingPending) {
    await prisma.organization.create({
      data: {
        name: 'GreenValley Recycling Ltd',
        type: 'PRIVATE_COMPANY',
        status: 'PENDING',
        registrationNumber: 'PVT-GREEN-003',
        email: 'ops@greenvalley.com',
        phone: '+1-555-0300',
        address: '12 Valley Road',
        city: 'GreenValley',
        country: 'United States',
      },
    });
  }

  // 7. Geographic Hierarchy & Location Management (Phase 05)
  const nairobi = await prisma.city.upsert({
    where: { code: 'NBI' },
    update: { name: 'Metro City / Nairobi', state: 'Nairobi County' },
    create: {
      name: 'Metro City / Nairobi',
      code: 'NBI',
      state: 'Nairobi County',
      country: 'Kenya',
    },
  });

  const centralDistrict = await prisma.district.upsert({
    where: { cityId_code: { cityId: nairobi.id, code: 'CEN' } },
    update: { name: 'Central District' },
    create: {
      cityId: nairobi.id,
      name: 'Central District',
      code: 'CEN',
    },
  });

  const westlandsDistrict = await prisma.district.upsert({
    where: { cityId_code: { cityId: nairobi.id, code: 'WST' } },
    update: { name: 'Westlands District' },
    create: {
      cityId: nairobi.id,
      name: 'Westlands District',
      code: 'WST',
    },
  });

  const cbdNeighborhood = await prisma.neighborhood.upsert({
    where: { districtId_code: { districtId: centralDistrict.id, code: 'CBD' } },
    update: { name: 'Commercial Central Business District', postalCode: '00100' },
    create: {
      districtId: centralDistrict.id,
      name: 'Commercial Central Business District',
      code: 'CBD',
      postalCode: '00100',
    },
  });

  const parklandsNeighborhood = await prisma.neighborhood.upsert({
    where: { districtId_code: { districtId: westlandsDistrict.id, code: 'PKL' } },
    update: { name: 'Parklands Residential Area', postalCode: '00102' },
    create: {
      districtId: westlandsDistrict.id,
      name: 'Parklands Residential Area',
      code: 'PKL',
      postalCode: '00102',
    },
  });

  // Service Areas for Municipality
  const municipalServiceArea = await prisma.serviceArea.upsert({
    where: {
      organizationId_code: {
        organizationId: municipality.id,
        code: 'SA-MUN-CBD01',
      },
    },
    update: {
      name: 'Central CBD Sanitation Zone A',
      neighborhoodId: cbdNeighborhood.id,
      status: 'ACTIVE',
    },
    create: {
      name: 'Central CBD Sanitation Zone A',
      code: 'SA-MUN-CBD01',
      organizationId: municipality.id,
      neighborhoodId: cbdNeighborhood.id,
      status: 'ACTIVE',
    },
  });

  // Service Area for Private Company
  const companyServiceArea = await prisma.serviceArea.upsert({
    where: {
      organizationId_code: {
        organizationId: company.id,
        code: 'SA-PVT-WST01',
      },
    },
    update: {
      name: 'Westlands Commercial Waste Zone',
      neighborhoodId: parklandsNeighborhood.id,
      status: 'ACTIVE',
    },
    create: {
      name: 'Westlands Commercial Waste Zone',
      code: 'SA-PVT-WST01',
      organizationId: company.id,
      neighborhoodId: parklandsNeighborhood.id,
      status: 'ACTIVE',
    },
  });

  // Collection Locations
  const munLocation = await prisma.collectionLocation.upsert({
    where: {
      organizationId_code: {
        organizationId: municipality.id,
        code: 'LOC-CBD-001',
      },
    },
    update: {
      name: 'Kenyatta Avenue Public Waste Station',
      address: 'Kenyatta Ave & Kimathi St Junction',
      latitude: -1.28333,
      longitude: 36.81667,
      locationType: 'PUBLIC_DUMPSTER',
      status: 'ACTIVE',
      serviceAreaId: municipalServiceArea.id,
    },
    create: {
      name: 'Kenyatta Avenue Public Waste Station',
      code: 'LOC-CBD-001',
      address: 'Kenyatta Ave & Kimathi St Junction',
      latitude: -1.28333,
      longitude: 36.81667,
      locationType: 'PUBLIC_DUMPSTER',
      status: 'ACTIVE',
      serviceAreaId: municipalServiceArea.id,
      organizationId: municipality.id,
    },
  });

  const pvtLocation = await prisma.collectionLocation.upsert({
    where: {
      organizationId_code: {
        organizationId: company.id,
        code: 'LOC-PVT-001',
      },
    },
    update: {
      name: 'Parklands Plaza Commercial Collection Point',
      address: 'Parklands 4th Avenue, Suite 100',
      latitude: -1.26120,
      longitude: 36.81890,
      locationType: 'COMMERCIAL_BIN',
      status: 'ACTIVE',
      serviceAreaId: companyServiceArea.id,
    },
    create: {
      name: 'Parklands Plaza Commercial Collection Point',
      code: 'LOC-PVT-001',
      address: 'Parklands 4th Avenue, Suite 100',
      latitude: -1.26120,
      longitude: 36.81890,
      locationType: 'COMMERCIAL_BIN',
      status: 'ACTIVE',
      serviceAreaId: companyServiceArea.id,
      organizationId: company.id,
    },
  });

  // 8. Customer Management (Phase 06)
  const custPvt1 = await prisma.customer.upsert({
    where: {
      organizationId_customerNumber: {
        organizationId: company.id,
        customerNumber: 'CUST-PVT-001',
      },
    },
    update: {
      name: 'Grand View Towers Commercial Center',
      contactPerson: 'Sarah Jenkins (Facilities Director)',
      phone: '+254-722-100200',
      email: 'facilities@grandviewtowers.com',
      type: 'COMMERCIAL',
      status: 'ACTIVE',
    },
    create: {
      organizationId: company.id,
      customerNumber: 'CUST-PVT-001',
      name: 'Grand View Towers Commercial Center',
      contactPerson: 'Sarah Jenkins (Facilities Director)',
      phone: '+254-722-100200',
      email: 'facilities@grandviewtowers.com',
      type: 'COMMERCIAL',
      status: 'ACTIVE',
      notes: 'High-volume commercial cardboard and general office waste.',
    },
  });

  await prisma.customerAddress.deleteMany({ where: { customerId: custPvt1.id } });
  await prisma.customerAddress.create({
    data: {
      customerId: custPvt1.id,
      label: 'Main Loading Dock B1',
      addressLine1: 'Grand View Towers, Parklands Road',
      serviceAreaId: companyServiceArea.id,
      neighborhoodId: parklandsNeighborhood.id,
      latitude: -1.26200,
      longitude: 36.81900,
      isPrimary: true,
    },
  });

  const custMun1 = await prisma.customer.upsert({
    where: {
      organizationId_customerNumber: {
        organizationId: municipality.id,
        customerNumber: 'CUST-MUN-001',
      },
    },
    update: {
      name: 'City Market Traders Association',
      contactPerson: 'John Kamau (Chairman)',
      phone: '+254-711-200300',
      email: 'chairman@citymarket.or.ke',
      type: 'COMMERCIAL',
      status: 'ACTIVE',
    },
    create: {
      organizationId: municipality.id,
      customerNumber: 'CUST-MUN-001',
      name: 'City Market Traders Association',
      contactPerson: 'John Kamau (Chairman)',
      phone: '+254-711-200300',
      email: 'chairman@citymarket.or.ke',
      type: 'COMMERCIAL',
      status: 'ACTIVE',
      notes: 'Daily organic food waste collection.',
    },
  });

  await prisma.customerAddress.deleteMany({ where: { customerId: custMun1.id } });
  await prisma.customerAddress.create({
    data: {
      customerId: custMun1.id,
      label: 'Market Stalls Section A',
      addressLine1: 'Muindi Mbingu St, City Market',
      serviceAreaId: municipalServiceArea.id,
      neighborhoodId: cbdNeighborhood.id,
      latitude: -1.28250,
      longitude: 36.81750,
      isPrimary: true,
    },
  });

  // 9. Waste Management (Phase 07)
  const SYSTEM_WASTE_CATEGORIES = [
    {
      code: 'ORGANIC',
      name: 'Organic Waste',
      description: 'Biodegradable food scraps, market produce waste, and yard trimmings.',
      colorHex: '#10b981',
      isHazardous: false,
      isRecyclable: true,
    },
    {
      code: 'PLASTIC',
      name: 'Plastic Waste',
      description: 'PET bottles, HDPE containers, packaging films, and polymer waste.',
      colorHex: '#3b82f6',
      isHazardous: false,
      isRecyclable: true,
    },
    {
      code: 'PAPER',
      name: 'Paper and Cardboard',
      description: 'Office paper, newspapers, corrugated cardboard boxes, and cartons.',
      colorHex: '#f59e0b',
      isHazardous: false,
      isRecyclable: true,
    },
    {
      code: 'GLASS',
      name: 'Glass',
      description: 'Clear, green, and amber glass bottles and jars.',
      colorHex: '#06b6d4',
      isHazardous: false,
      isRecyclable: true,
    },
    {
      code: 'METAL',
      name: 'Metal',
      description: 'Aluminum cans, steel scrap, ferrous and non-ferrous metals.',
      colorHex: '#64748b',
      isHazardous: false,
      isRecyclable: true,
    },
    {
      code: 'EWASTE',
      name: 'Electronic Waste',
      description: 'Discarded electronics, batteries, circuit boards, and appliances.',
      colorHex: '#8b5cf6',
      isHazardous: true,
      isRecyclable: true,
    },
    {
      code: 'CONSTRUCTION',
      name: 'Construction Waste',
      description: 'Concrete rubble, masonry, timber, drywall, and demolition debris.',
      colorHex: '#d97706',
      isHazardous: false,
      isRecyclable: false,
    },
    {
      code: 'GENERAL',
      name: 'General Waste',
      description: 'Non-recyclable mixed municipal and commercial residual waste.',
      colorHex: '#475569',
      isHazardous: false,
      isRecyclable: false,
    },
    {
      code: 'HAZARDOUS',
      name: 'Hazardous Waste',
      description: 'Chemical solvents, medical waste, toxic sludges, and contaminated materials.',
      colorHex: '#ef4444',
      isHazardous: true,
      isRecyclable: false,
    },
  ];

  const categoryMap = new Map<string, string>();
  for (const cat of SYSTEM_WASTE_CATEGORIES) {
    let existing = await prisma.wasteCategory.findFirst({
      where: { code: cat.code, organizationId: null },
    });
    if (!existing) {
      existing = await prisma.wasteCategory.create({
        data: {
          ...cat,
          isSystem: true,
          organizationId: null,
        },
      });
    } else {
      existing = await prisma.wasteCategory.update({
        where: { id: existing.id },
        data: {
          name: cat.name,
          description: cat.description,
          colorHex: cat.colorHex,
          isHazardous: cat.isHazardous,
          isRecyclable: cat.isRecyclable,
          isSystem: true,
        },
      });
    }
    categoryMap.set(cat.code, existing.id);
  }

  const SYSTEM_WASTE_TYPES: Array<{
    categoryCode: string;
    code: string;
    name: string;
    description: string;
    hazardLevel: 'NON_HAZARDOUS' | 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
    handlingInstructions: string;
    defaultUnit: 'KG' | 'TONNE';
  }> = [
    {
      categoryCode: 'ORGANIC',
      code: 'ORG-FOOD',
      name: 'Food & Market Produce Scraps',
      description: 'Commercial kitchen and fresh produce market biodegradable waste.',
      hazardLevel: 'NON_HAZARDOUS',
      handlingInstructions: 'Collect in sealed leak-proof bins; transport to composting facility within 24h.',
      defaultUnit: 'KG',
    },
    {
      categoryCode: 'PLASTIC',
      code: 'PLS-PET',
      name: 'PET Beverage Bottles',
      description: 'Clear and tinted polyethylene terephthalate containers.',
      hazardLevel: 'NON_HAZARDOUS',
      handlingInstructions: 'Keep dry and segregated from organic streams for baling.',
      defaultUnit: 'KG',
    },
    {
      categoryCode: 'PAPER',
      code: 'PAP-OCC',
      name: 'Corrugated Cardboard (OCC)',
      description: 'Flattened commercial shipping boxes and cartons.',
      hazardLevel: 'NON_HAZARDOUS',
      handlingInstructions: 'Flatten and keep dry prior to compaction.',
      defaultUnit: 'KG',
    },
    {
      categoryCode: 'EWASTE',
      code: 'EW-BATT',
      name: 'Lithium & Lead-Acid Batteries',
      description: 'Spent industrial and consumer rechargeable cells.',
      hazardLevel: 'HIGH',
      handlingInstructions: 'Store in fire-resistant insulated drums; tape terminals.',
      defaultUnit: 'KG',
    },
    {
      categoryCode: 'GENERAL',
      code: 'GEN-MSW',
      name: 'Mixed Municipal Solid Waste',
      description: 'Unsorted general refuse from public bins and households.',
      hazardLevel: 'NON_HAZARDOUS',
      handlingInstructions: 'Standard compactor truck collection.',
      defaultUnit: 'TONNE',
    },
    {
      categoryCode: 'HAZARDOUS',
      code: 'HAZ-MED',
      name: 'Clinical & Biomedical Waste',
      description: 'Infectious healthcare materials and sharps containers.',
      hazardLevel: 'CRITICAL',
      handlingInstructions: 'Strict PPE required; sealed biohazard containers for licensed autoclaving/incineration.',
      defaultUnit: 'KG',
    },
  ];

  const typeMap = new Map<string, string>();
  for (const wt of SYSTEM_WASTE_TYPES) {
    const categoryId = categoryMap.get(wt.categoryCode);
    if (!categoryId) continue;

    const record = await prisma.wasteType.upsert({
      where: {
        categoryId_code: {
          categoryId,
          code: wt.code,
        },
      },
      update: {
        name: wt.name,
        description: wt.description,
        hazardLevel: wt.hazardLevel,
        handlingInstructions: wt.handlingInstructions,
        defaultUnit: wt.defaultUnit,
        isSystem: true,
      },
      create: {
        categoryId,
        code: wt.code,
        name: wt.name,
        description: wt.description,
        hazardLevel: wt.hazardLevel,
        handlingInstructions: wt.handlingInstructions,
        defaultUnit: wt.defaultUnit,
        isSystem: true,
        organizationId: null,
      },
    });
    typeMap.set(wt.code, record.id);
  }

  // Sample Waste Records for Municipality & Private Company
  const orgCatId = categoryMap.get('ORGANIC')!;
  const genCatId = categoryMap.get('GENERAL')!;
  const paperCatId = categoryMap.get('PAPER')!;
  const plasticCatId = categoryMap.get('PLASTIC')!;

  await prisma.wasteRecord.upsert({
    where: {
      organizationId_recordNumber: {
        organizationId: municipality.id,
        recordNumber: 'WR-MUN-001',
      },
    },
    update: {},
    create: {
      organizationId: municipality.id,
      recordNumber: 'WR-MUN-001',
      wasteCategoryId: orgCatId,
      wasteTypeId: typeMap.get('ORG-FOOD'),
      collectionLocationId: munLocation.id,
      serviceAreaId: municipalServiceArea.id,
      recordedById: municipalAdmin.id,
      quantity: 2.4,
      unit: 'TONNE',
      quantityKg: 2400,
      collectionDate: new Date('2026-11-28T09:30:00.000Z'),
      locationName: 'City Market & Kenyatta Ave Station',
      disposalMethod: 'COMPOSTING',
      disposalFacility: 'Metro City Municipal Composting Plant',
      disposedAt: new Date('2026-11-28T13:15:00.000Z'),
      disposalNotes: 'Processed into municipal agricultural compost.',
      notes: 'High organic purity load from morning market sweep.',
    },
  });

  await prisma.wasteRecord.upsert({
    where: {
      organizationId_recordNumber: {
        organizationId: municipality.id,
        recordNumber: 'WR-MUN-002',
      },
    },
    update: {},
    create: {
      organizationId: municipality.id,
      recordNumber: 'WR-MUN-002',
      wasteCategoryId: genCatId,
      wasteTypeId: typeMap.get('GEN-MSW'),
      collectionLocationId: munLocation.id,
      serviceAreaId: municipalServiceArea.id,
      recordedById: municipalAdmin.id,
      quantity: 4.8,
      unit: 'TONNE',
      quantityKg: 4800,
      collectionDate: new Date('2026-11-29T11:00:00.000Z'),
      locationName: 'Kenyatta Avenue Public Waste Station',
      disposalMethod: 'LANDFILL',
      disposalFacility: 'Dandora Sanitary Landfill Cell 4',
      disposedAt: new Date('2026-11-29T15:00:00.000Z'),
      notes: 'Routine CBD public compactor collection.',
    },
  });

  await prisma.wasteRecord.upsert({
    where: {
      organizationId_recordNumber: {
        organizationId: company.id,
        recordNumber: 'WR-PVT-001',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      recordNumber: 'WR-PVT-001',
      wasteCategoryId: paperCatId,
      wasteTypeId: typeMap.get('PAP-OCC'),
      collectionLocationId: pvtLocation.id,
      serviceAreaId: companyServiceArea.id,
      recordedById: companyAdmin.id,
      quantity: 850,
      unit: 'KG',
      quantityKg: 850,
      collectionDate: new Date('2026-11-28T14:20:00.000Z'),
      locationName: 'Grand View Towers Loading Dock B1',
      disposalMethod: 'RECYCLING',
      disposalFacility: 'East Africa Paper Mills Recovery Center',
      disposedAt: new Date('2026-11-28T17:45:00.000Z'),
      disposalNotes: 'Baled and certified 100% recycled.',
      notes: 'Clean commercial corrugated cardboard pickup.',
    },
  });

  await prisma.wasteRecord.upsert({
    where: {
      organizationId_recordNumber: {
        organizationId: company.id,
        recordNumber: 'WR-PVT-002',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      recordNumber: 'WR-PVT-002',
      wasteCategoryId: plasticCatId,
      wasteTypeId: typeMap.get('PLS-PET'),
      collectionLocationId: pvtLocation.id,
      serviceAreaId: companyServiceArea.id,
      recordedById: companyAdmin.id,
      quantity: 420,
      unit: 'KG',
      quantityKg: 420,
      collectionDate: new Date('2026-11-30T10:00:00.000Z'),
      locationName: 'Parklands Plaza Commercial Collection Point',
      disposalMethod: 'PENDING',
      notes: 'Awaiting transfer to PET sorting facility.',
    },
  });

  // 10. Collection Management (Phase 08)
  const colMun1 = await prisma.collectionRequest.upsert({
    where: {
      organizationId_requestNumber: {
        organizationId: municipality.id,
        requestNumber: 'COL-MUN-001',
      },
    },
    update: {},
    create: {
      organizationId: municipality.id,
      requestNumber: 'COL-MUN-001',
      requestType: 'MUNICIPAL_SCHEDULED',
      status: 'SCHEDULED',
      priority: 'HIGH',
      customerId: custMun1.id,
      serviceAreaId: municipalServiceArea.id,
      collectionLocationId: munLocation.id,
      wasteCategoryId: orgCatId,
      wasteTypeId: typeMap.get('ORG-FOOD'),
      locationSummary: 'City Market Stalls Section A, Muindi Mbingu St',
      estimatedQuantity: 2.5,
      estimatedUnit: 'TONNE',
      requestedDate: new Date('2026-12-01T07:00:00.000Z'),
      scheduledDate: new Date('2026-12-02T06:30:00.000Z'),
      scheduledTimeSlot: '06:30 - 09:00',
      requestedById: municipalAdmin.id,
      approvedById: municipalAdmin.id,
      approvedAt: new Date('2026-12-01T08:00:00.000Z'),
      notes: 'Early morning market organic sweep prior to peak traffic.',
    },
  });

  const colMun1HistCount = await prisma.collectionStatusHistory.count({
    where: { collectionRequestId: colMun1.id },
  });
  if (colMun1HistCount === 0) {
    await prisma.collectionStatusHistory.createMany({
      data: [
        {
          collectionRequestId: colMun1.id,
          fromStatus: null,
          toStatus: 'PENDING',
          changedById: municipalAdmin.id,
          reason: 'Municipal collection request created',
        },
        {
          collectionRequestId: colMun1.id,
          fromStatus: 'PENDING',
          toStatus: 'APPROVED',
          changedById: municipalAdmin.id,
          reason: 'Approved by sanitation dispatch',
        },
        {
          collectionRequestId: colMun1.id,
          fromStatus: 'APPROVED',
          toStatus: 'SCHEDULED',
          changedById: municipalAdmin.id,
          reason: 'Scheduled for 06:30 - 09:00 window',
        },
      ],
    });
  }

  const colMun2 = await prisma.collectionRequest.upsert({
    where: {
      organizationId_requestNumber: {
        organizationId: municipality.id,
        requestNumber: 'COL-MUN-002',
      },
    },
    update: {},
    create: {
      organizationId: municipality.id,
      requestNumber: 'COL-MUN-002',
      requestType: 'PUBLIC_ON_DEMAND',
      status: 'PENDING',
      priority: 'URGENT',
      serviceAreaId: municipalServiceArea.id,
      collectionLocationId: munLocation.id,
      wasteCategoryId: genCatId,
      wasteTypeId: typeMap.get('GEN-MSW'),
      locationSummary: 'Kenyatta Avenue Public Waste Station (Overflow)',
      estimatedQuantity: 1.8,
      estimatedUnit: 'TONNE',
      requestedDate: new Date('2026-12-01T10:15:00.000Z'),
      requestedById: municipalAdmin.id,
      notes: 'Public dumpster at 95% capacity after civic event.',
    },
  });

  if ((await prisma.collectionStatusHistory.count({ where: { collectionRequestId: colMun2.id } })) === 0) {
    await prisma.collectionStatusHistory.create({
      data: {
        collectionRequestId: colMun2.id,
        fromStatus: null,
        toStatus: 'PENDING',
        changedById: municipalAdmin.id,
        reason: 'Overflow alert submitted by CBD supervisor',
      },
    });
  }

  const colPvt1 = await prisma.collectionRequest.upsert({
    where: {
      organizationId_requestNumber: {
        organizationId: company.id,
        requestNumber: 'COL-PVT-001',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      requestNumber: 'COL-PVT-001',
      requestType: 'CUSTOMER_REQUEST',
      status: 'IN_PROGRESS',
      priority: 'NORMAL',
      customerId: custPvt1.id,
      serviceAreaId: companyServiceArea.id,
      collectionLocationId: pvtLocation.id,
      wasteCategoryId: paperCatId,
      wasteTypeId: typeMap.get('PAP-OCC'),
      locationSummary: 'Grand View Towers, Main Loading Dock B1',
      estimatedQuantity: 900,
      estimatedUnit: 'KG',
      requestedDate: new Date('2026-11-30T09:00:00.000Z'),
      scheduledDate: new Date('2026-12-01T10:00:00.000Z'),
      scheduledTimeSlot: '10:00 - 12:00',
      assignedTeamName: 'Commercial Crew Alpha',
      assignedDriverName: 'Daniel Ochieng',
      assignedVehiclePlate: 'KDD 412T',
      startedAt: new Date('2026-12-01T10:12:00.000Z'),
      requestedById: companyAdmin.id,
      approvedById: companyAdmin.id,
      approvedAt: new Date('2026-11-30T10:00:00.000Z'),
      notes: 'Baled cardboard pickup at basement dock.',
    },
  });

  if ((await prisma.collectionStatusHistory.count({ where: { collectionRequestId: colPvt1.id } })) === 0) {
    await prisma.collectionStatusHistory.createMany({
      data: [
        {
          collectionRequestId: colPvt1.id,
          fromStatus: null,
          toStatus: 'PENDING',
          changedById: companyAdmin.id,
          reason: 'Customer requested cardboard collection',
        },
        {
          collectionRequestId: colPvt1.id,
          fromStatus: 'PENDING',
          toStatus: 'APPROVED',
          changedById: companyAdmin.id,
          reason: 'Approved under commercial contract',
        },
        {
          collectionRequestId: colPvt1.id,
          fromStatus: 'APPROVED',
          toStatus: 'SCHEDULED',
          changedById: companyAdmin.id,
          reason: 'Scheduled for 10:00 - 12:00',
        },
        {
          collectionRequestId: colPvt1.id,
          fromStatus: 'SCHEDULED',
          toStatus: 'ASSIGNED',
          changedById: companyAdmin.id,
          reason: 'Assigned to Commercial Crew Alpha (KDD 412T)',
        },
        {
          collectionRequestId: colPvt1.id,
          fromStatus: 'ASSIGNED',
          toStatus: 'IN_PROGRESS',
          changedById: companyAdmin.id,
          reason: 'Crew arrived at loading dock B1',
        },
      ],
    });
  }

  const colPvt2 = await prisma.collectionRequest.upsert({
    where: {
      organizationId_requestNumber: {
        organizationId: company.id,
        requestNumber: 'COL-PVT-002',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      requestNumber: 'COL-PVT-002',
      requestType: 'CUSTOMER_REQUEST',
      status: 'COMPLETED',
      priority: 'NORMAL',
      customerId: custPvt1.id,
      serviceAreaId: companyServiceArea.id,
      collectionLocationId: pvtLocation.id,
      wasteCategoryId: plasticCatId,
      wasteTypeId: typeMap.get('PLS-PET'),
      locationSummary: 'Parklands Plaza Commercial Collection Point',
      estimatedQuantity: 400,
      estimatedUnit: 'KG',
      actualQuantity: 420,
      actualUnit: 'KG',
      actualQuantityKg: 420,
      requestedDate: new Date('2026-11-29T08:00:00.000Z'),
      scheduledDate: new Date('2026-11-30T09:00:00.000Z'),
      scheduledTimeSlot: '09:00 - 11:00',
      assignedTeamName: 'Recycling Crew Beta',
      assignedDriverName: 'Grace Muthoni',
      assignedVehiclePlate: 'KDJ 889Q',
      startedAt: new Date('2026-11-30T09:15:00.000Z'),
      completedAt: new Date('2026-11-30T10:00:00.000Z'),
      requestedById: companyAdmin.id,
      approvedById: companyAdmin.id,
      approvedAt: new Date('2026-11-29T09:30:00.000Z'),
      completionNotes: 'Collected 420 kg sorted PET bottles cleanly.',
    },
  });

  if ((await prisma.collectionStatusHistory.count({ where: { collectionRequestId: colPvt2.id } })) === 0) {
    await prisma.collectionStatusHistory.create({
      data: {
        collectionRequestId: colPvt2.id,
        fromStatus: 'IN_PROGRESS',
        toStatus: 'COMPLETED',
        changedById: companyAdmin.id,
        reason: 'Completed collection with verified weighbridge mass of 420 kg',
      },
    });
  }

  // 11. Schedule & Route Management (Phase 09)
  const munRoute = await prisma.collectionRoute.upsert({
    where: {
      organizationId_code: {
        organizationId: municipality.id,
        code: 'RT-MUN-CBD01',
      },
    },
    update: {},
    create: {
      organizationId: municipality.id,
      code: 'RT-MUN-CBD01',
      name: 'Central CBD Morning Compactor Loop',
      description: 'Public sanitation loop covering City Market, Kenyatta Ave, and Central District.',
      startLocation: 'Metro Municipal Depot Gate A',
      endLocation: 'Dandora Transfer & Composting Hub',
      serviceAreaId: municipalServiceArea.id,
      neighborhoodId: cbdNeighborhood.id,
      assignedTeamName: 'CBD Sanitation Squad 1',
      assignedDriverName: 'Joseph Mwangi',
      assignedVehiclePlate: 'GK-A 204M',
      estimatedDistanceKm: 18.5,
      estimatedDurationMin: 150,
      status: 'ACTIVE',
    },
  });

  if ((await prisma.routeStop.count({ where: { routeId: munRoute.id } })) === 0) {
    await prisma.routeStop.createMany({
      data: [
        {
          routeId: munRoute.id,
          stopOrder: 1,
          name: 'City Market Traders Organic Bay',
          address: 'Muindi Mbingu St, City Market Section A',
          customerId: custMun1.id,
          latitude: -1.2825,
          longitude: 36.8175,
          estimatedArrivalMin: 20,
          notes: 'Collect segregated organic market waste first.',
        },
        {
          routeId: munRoute.id,
          stopOrder: 2,
          name: 'Kenyatta Avenue Public Waste Station',
          address: 'Kenyatta Ave & Kimathi St Junction',
          collectionLocationId: munLocation.id,
          latitude: -1.28333,
          longitude: 36.81667,
          estimatedArrivalMin: 55,
          notes: 'Empty dual public compactor dumpsters.',
        },
      ],
    });
  }

  if ((await prisma.routeRun.count({ where: { routeId: munRoute.id } })) === 0) {
    await prisma.routeRun.create({
      data: {
        organizationId: municipality.id,
        routeId: munRoute.id,
        runDate: new Date('2026-12-01T06:00:00.000Z'),
        status: 'COMPLETED',
        teamName: 'CBD Sanitation Squad 1',
        driverName: 'Joseph Mwangi',
        vehiclePlate: 'GK-A 204M',
        stopsCompleted: 2,
        totalStops: 2,
        actualDistanceKm: 19.1,
        actualDurationMin: 142,
        startedAt: new Date('2026-12-01T06:05:00.000Z'),
        completedAt: new Date('2026-12-01T08:27:00.000Z'),
        notes: 'Completed ahead of schedule with zero missed bins.',
      },
    });
  }

  const pvtRoute = await prisma.collectionRoute.upsert({
    where: {
      organizationId_code: {
        organizationId: company.id,
        code: 'RT-PVT-WST01',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      code: 'RT-PVT-WST01',
      name: 'Westlands & Parklands Commercial Recycling Route',
      description: 'Dedicated commercial recyclables pickup for corporate towers and plazas.',
      startLocation: 'CleanFuture Industrial Parkway Yard',
      endLocation: 'East Africa Paper & PET Recovery Center',
      serviceAreaId: companyServiceArea.id,
      neighborhoodId: parklandsNeighborhood.id,
      assignedTeamName: 'Commercial Crew Alpha',
      assignedDriverName: 'Daniel Ochieng',
      assignedVehiclePlate: 'KDD 412T',
      estimatedDistanceKm: 24.0,
      estimatedDurationMin: 180,
      status: 'ACTIVE',
    },
  });

  if ((await prisma.routeStop.count({ where: { routeId: pvtRoute.id } })) === 0) {
    await prisma.routeStop.createMany({
      data: [
        {
          routeId: pvtRoute.id,
          stopOrder: 1,
          name: 'Grand View Towers Loading Dock B1',
          address: 'Grand View Towers, Parklands Road',
          customerId: custPvt1.id,
          latitude: -1.262,
          longitude: 36.819,
          estimatedArrivalMin: 30,
          notes: 'Baled cardboard & office paper pickup.',
        },
        {
          routeId: pvtRoute.id,
          stopOrder: 2,
          name: 'Parklands Plaza Commercial Collection Point',
          address: 'Parklands 4th Avenue, Suite 100',
          collectionLocationId: pvtLocation.id,
          latitude: -1.2612,
          longitude: 36.8189,
          estimatedArrivalMin: 75,
          notes: 'Sorted PET bottles and mixed recyclables.',
        },
      ],
    });
  }

  if ((await prisma.routeRun.count({ where: { routeId: pvtRoute.id } })) === 0) {
    await prisma.routeRun.create({
      data: {
        organizationId: company.id,
        routeId: pvtRoute.id,
        runDate: new Date('2026-12-01T08:30:00.000Z'),
        status: 'COMPLETED',
        teamName: 'Commercial Crew Alpha',
        driverName: 'Daniel Ochieng',
        vehiclePlate: 'KDD 412T',
        stopsCompleted: 2,
        totalStops: 2,
        actualDistanceKm: 23.4,
        actualDurationMin: 165,
        startedAt: new Date('2026-12-01T08:35:00.000Z'),
        completedAt: new Date('2026-12-01T11:20:00.000Z'),
        notes: 'All commercial clients serviced on time.',
      },
    });
  }

  await prisma.collectionSchedule.upsert({
    where: {
      organizationId_scheduleCode: {
        organizationId: municipality.id,
        scheduleCode: 'SCH-MUN-001',
      },
    },
    update: {},
    create: {
      organizationId: municipality.id,
      scheduleCode: 'SCH-MUN-001',
      title: 'CBD Daily Morning Public Collection',
      description: 'Recurring daily municipal sanitation run for CBD and City Market.',
      frequency: 'DAILY',
      targetType: 'ROUTE',
      status: 'ACTIVE',
      daysOfWeek: [1, 2, 3, 4, 5, 6],
      startTime: '06:00',
      endTime: '09:00',
      effectiveFrom: new Date('2026-11-01T00:00:00.000Z'),
      routeId: munRoute.id,
      serviceAreaId: municipalServiceArea.id,
      neighborhoodId: cbdNeighborhood.id,
      wasteCategoryId: orgCatId,
      assignedTeamName: 'CBD Sanitation Squad 1',
      assignedDriverName: 'Joseph Mwangi',
      assignedVehiclePlate: 'GK-A 204M',
    },
  });

  await prisma.collectionSchedule.upsert({
    where: {
      organizationId_scheduleCode: {
        organizationId: company.id,
        scheduleCode: 'SCH-PVT-001',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      scheduleCode: 'SCH-PVT-001',
      title: 'Parklands Commercial Recyclables (Mon/Wed/Fri)',
      description: 'Scheduled three-times-weekly commercial recyclables collection.',
      frequency: 'WEEKLY',
      targetType: 'ROUTE',
      status: 'ACTIVE',
      daysOfWeek: [1, 3, 5],
      startTime: '08:30',
      endTime: '11:30',
      effectiveFrom: new Date('2026-11-01T00:00:00.000Z'),
      routeId: pvtRoute.id,
      customerId: custPvt1.id,
      serviceAreaId: companyServiceArea.id,
      neighborhoodId: parklandsNeighborhood.id,
      wasteCategoryId: paperCatId,
      assignedTeamName: 'Commercial Crew Alpha',
      assignedDriverName: 'Daniel Ochieng',
      assignedVehiclePlate: 'KDD 412T',
    },
  });

  // 12. Vehicle & Fleet Management (Phase 10)
  const munVeh1 = await prisma.vehicle.upsert({
    where: {
      organizationId_registrationNumber: {
        organizationId: municipality.id,
        registrationNumber: 'GK-A 204M',
      },
    },
    update: {},
    create: {
      organizationId: municipality.id,
      registrationNumber: 'GK-A 204M',
      fleetCode: 'MUN-COMP-01',
      vehicleType: 'COMPACTOR_TRUCK',
      make: 'Isuzu',
      model: 'FVR 900 Compactor',
      year: 2023,
      capacityTonnes: 14.0,
      fuelType: 'DIESEL',
      odometerKm: 42850,
      status: 'ASSIGNED',
      assignedDriverName: 'Joseph Mwangi',
      assignedTeamName: 'CBD Sanitation Squad 1',
      insuranceExpiry: new Date('2027-06-30T00:00:00.000Z'),
      inspectionExpiry: new Date('2027-03-15T00:00:00.000Z'),
      notes: 'Primary CBD high-density hydraulic rear-loader.',
    },
  });

  const munVeh2 = await prisma.vehicle.upsert({
    where: {
      organizationId_registrationNumber: {
        organizationId: municipality.id,
        registrationNumber: 'GK-B 311M',
      },
    },
    update: {},
    create: {
      organizationId: municipality.id,
      registrationNumber: 'GK-B 311M',
      fleetCode: 'MUN-TIP-02',
      vehicleType: 'TIPPER_TRUCK',
      make: 'Hino',
      model: '500 Series Tipper',
      year: 2021,
      capacityTonnes: 10.5,
      fuelType: 'DIESEL',
      odometerKm: 78210,
      status: 'UNDER_MAINTENANCE',
      notes: 'Hydraulic lift cylinder overhaul in progress.',
    },
  });

  if ((await prisma.vehicleMaintenanceRecord.count({ where: { vehicleId: munVeh2.id } })) === 0) {
    await prisma.vehicleMaintenanceRecord.create({
      data: {
        vehicleId: munVeh2.id,
        maintenanceType: 'HYDRAULIC_REPAIR',
        status: 'IN_PROGRESS',
        description: 'Replace rear tipper hydraulic seals and flush reservoir.',
        serviceProvider: 'Metro Fleet Central Workshop',
        costUsd: 640,
        odometerKm: 78210,
        scheduledDate: new Date('2026-12-01T08:00:00.000Z'),
        nextServiceDate: new Date('2027-03-01T00:00:00.000Z'),
      },
    });
  }

  if ((await prisma.vehicleFuelRecord.count({ where: { vehicleId: munVeh1.id } })) === 0) {
    await prisma.vehicleFuelRecord.create({
      data: {
        vehicleId: munVeh1.id,
        fuelDate: new Date('2026-12-01T05:45:00.000Z'),
        liters: 145,
        costPerLiter: 1.38,
        totalCost: 200.1,
        odometerKm: 42850,
        fuelStation: 'TotalEnergies Industrial Area Depot',
        receiptNumber: 'FUEL-MUN-8821',
      },
    });
  }

  const pvtVeh1 = await prisma.vehicle.upsert({
    where: {
      organizationId_registrationNumber: {
        organizationId: company.id,
        registrationNumber: 'KDD 412T',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      registrationNumber: 'KDD 412T',
      fleetCode: 'CF-COMP-01',
      vehicleType: 'COMPACTOR_TRUCK',
      make: 'Mercedes-Benz',
      model: 'Atego 1624 Rear Loader',
      year: 2024,
      capacityTonnes: 12.5,
      fuelType: 'DIESEL',
      odometerKm: 28900,
      status: 'ASSIGNED',
      assignedDriverName: 'Daniel Ochieng',
      assignedTeamName: 'Commercial Crew Alpha',
      insuranceExpiry: new Date('2027-08-31T00:00:00.000Z'),
      inspectionExpiry: new Date('2027-05-01T00:00:00.000Z'),
      notes: 'Dedicated Westlands & Parklands commercial recycling compactor.',
    },
  });

  await prisma.vehicle.upsert({
    where: {
      organizationId_registrationNumber: {
        organizationId: company.id,
        registrationNumber: 'KDJ 889Q',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      registrationNumber: 'KDJ 889Q',
      fleetCode: 'CF-SKIP-02',
      vehicleType: 'SKIP_LOADER',
      make: 'Isuzu',
      model: 'FRR 600 Skip Loader',
      year: 2023,
      capacityTonnes: 8.5,
      fuelType: 'DIESEL',
      odometerKm: 19450,
      status: 'AVAILABLE',
      insuranceExpiry: new Date('2027-09-15T00:00:00.000Z'),
      notes: 'Ready for commercial skip container swaps.',
    },
  });

  if ((await prisma.vehicleMaintenanceRecord.count({ where: { vehicleId: pvtVeh1.id } })) === 0) {
    await prisma.vehicleMaintenanceRecord.create({
      data: {
        vehicleId: pvtVeh1.id,
        maintenanceType: 'PREVENTIVE',
        status: 'COMPLETED',
        description: '25,000 km scheduled oil, filter, and brake lining service.',
        serviceProvider: 'DT Dobie Commercial Service Center',
        costUsd: 420,
        odometerKm: 25100,
        scheduledDate: new Date('2026-11-15T09:00:00.000Z'),
        completedDate: new Date('2026-11-15T16:30:00.000Z'),
        nextServiceDate: new Date('2027-02-15T00:00:00.000Z'),
      },
    });
  }

  if ((await prisma.vehicleFuelRecord.count({ where: { vehicleId: pvtVeh1.id } })) === 0) {
    await prisma.vehicleFuelRecord.create({
      data: {
        vehicleId: pvtVeh1.id,
        fuelDate: new Date('2026-12-01T07:50:00.000Z'),
        liters: 120,
        costPerLiter: 1.4,
        totalCost: 168.0,
        odometerKm: 28900,
        fuelStation: 'Shell Westlands Service Station',
        receiptNumber: 'FUEL-CF-4410',
      },
    });
  }

  // 13. Employee & Collection Team Management (Phase 11)
  const munEmp1 = await prisma.employee.upsert({
    where: {
      organizationId_employeeNumber: {
        organizationId: municipality.id,
        employeeNumber: 'EMP-MUN-001',
      },
    },
    update: {},
    create: {
      organizationId: municipality.id,
      employeeNumber: 'EMP-MUN-001',
      firstName: 'Joseph',
      lastName: 'Mwangi',
      email: 'j.mwangi@metrocity.gov',
      phone: '+254-701-110220',
      department: 'FLEET_LOGISTICS',
      position: 'DRIVER',
      employmentStatus: 'ACTIVE',
      shiftType: 'MORNING',
      hireDate: new Date('2022-03-10T00:00:00.000Z'),
      licenseNumber: 'DL-KE-884120',
      licenseClass: 'Class CE Heavy Commercial',
      licenseExpiry: new Date('2028-04-30T00:00:00.000Z'),
      emergencyContactName: 'Mary Mwangi',
      emergencyContactPhone: '+254-701-110221',
    },
  });

  const munEmp2 = await prisma.employee.upsert({
    where: {
      organizationId_employeeNumber: {
        organizationId: municipality.id,
        employeeNumber: 'EMP-MUN-002',
      },
    },
    update: {},
    create: {
      organizationId: municipality.id,
      employeeNumber: 'EMP-MUN-002',
      firstName: 'Beatrice',
      lastName: 'Atieno',
      email: 'b.atieno@metrocity.gov',
      phone: '+254-702-330440',
      department: 'SANITATION_OPERATIONS',
      position: 'SUPERVISOR',
      employmentStatus: 'ACTIVE',
      shiftType: 'MORNING',
      hireDate: new Date('2021-07-01T00:00:00.000Z'),
    },
  });

  const munTeam = await prisma.collectionTeam.upsert({
    where: {
      organizationId_teamCode: {
        organizationId: municipality.id,
        teamCode: 'TEAM-MUN-CBD1',
      },
    },
    update: {},
    create: {
      organizationId: municipality.id,
      teamCode: 'TEAM-MUN-CBD1',
      name: 'CBD Sanitation Squad 1',
      description: 'Primary morning sanitation and market sweep crew for Central District.',
      shiftType: 'MORNING',
      isActive: true,
      supervisorId: munEmp2.id,
    },
  });

  await prisma.teamMember.upsert({
    where: { teamId_employeeId: { teamId: munTeam.id, employeeId: munEmp1.id } },
    update: {},
    create: { teamId: munTeam.id, employeeId: munEmp1.id, roleInTeam: 'DRIVER' },
  });
  await prisma.teamMember.upsert({
    where: { teamId_employeeId: { teamId: munTeam.id, employeeId: munEmp2.id } },
    update: {},
    create: { teamId: munTeam.id, employeeId: munEmp2.id, roleInTeam: 'SUPERVISOR' },
  });

  const pvtEmp1 = await prisma.employee.upsert({
    where: {
      organizationId_employeeNumber: {
        organizationId: company.id,
        employeeNumber: 'EMP-CF-001',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      employeeNumber: 'EMP-CF-001',
      firstName: 'Daniel',
      lastName: 'Ochieng',
      email: 'd.ochieng@cleanfuture.com',
      phone: '+254-722-550660',
      department: 'FLEET_LOGISTICS',
      position: 'DRIVER',
      employmentStatus: 'ACTIVE',
      shiftType: 'MORNING',
      hireDate: new Date('2023-01-15T00:00:00.000Z'),
      licenseNumber: 'DL-KE-992341',
      licenseClass: 'Class CE Heavy Commercial',
      licenseExpiry: new Date('2027-11-30T00:00:00.000Z'),
    },
  });

  const pvtEmp2 = await prisma.employee.upsert({
    where: {
      organizationId_employeeNumber: {
        organizationId: company.id,
        employeeNumber: 'EMP-CF-002',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      employeeNumber: 'EMP-CF-002',
      firstName: 'Grace',
      lastName: 'Muthoni',
      email: 'g.muthoni@cleanfuture.com',
      phone: '+254-733-770880',
      department: 'SANITATION_OPERATIONS',
      position: 'WASTE_COLLECTOR',
      employmentStatus: 'ACTIVE',
      shiftType: 'MORNING',
      hireDate: new Date('2023-05-20T00:00:00.000Z'),
    },
  });

  const pvtTeam = await prisma.collectionTeam.upsert({
    where: {
      organizationId_teamCode: {
        organizationId: company.id,
        teamCode: 'TEAM-CF-ALPHA',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      teamCode: 'TEAM-CF-ALPHA',
      name: 'Commercial Crew Alpha',
      description: 'Dedicated Westlands & Parklands commercial recycling collection crew.',
      shiftType: 'MORNING',
      isActive: true,
    },
  });

  await prisma.teamMember.upsert({
    where: { teamId_employeeId: { teamId: pvtTeam.id, employeeId: pvtEmp1.id } },
    update: {},
    create: { teamId: pvtTeam.id, employeeId: pvtEmp1.id, roleInTeam: 'DRIVER' },
  });
  await prisma.teamMember.upsert({
    where: { teamId_employeeId: { teamId: pvtTeam.id, employeeId: pvtEmp2.id } },
    update: {},
    create: { teamId: pvtTeam.id, employeeId: pvtEmp2.id, roleInTeam: 'LEAD_COLLECTOR' },
  });

  // 14. Operational Assignments & Dispatch (Phase 12)
  await prisma.operationalAssignment.upsert({
    where: {
      organizationId_assignmentCode: {
        organizationId: municipality.id,
        assignmentCode: 'ASN-MUN-001',
      },
    },
    update: {},
    create: {
      organizationId: municipality.id,
      assignmentCode: 'ASN-MUN-001',
      title: 'CBD Morning Compactor Dispatch',
      assignmentDate: new Date('2026-12-02T00:00:00.000Z'),
      shiftType: 'MORNING',
      startTime: '06:00',
      endTime: '09:30',
      status: 'DISPATCHED',
      teamId: munTeam.id,
      driverId: munEmp1.id,
      vehicleId: munVeh1.id,
      routeId: munRoute.id,
      collectionRequestId: colMun1.id,
      dispatchedAt: new Date('2026-12-02T05:50:00.000Z'),
      notes: 'Dispatched with hydraulic rear loader GK-A 204M.',
    },
  });

  await prisma.operationalAssignment.upsert({
    where: {
      organizationId_assignmentCode: {
        organizationId: company.id,
        assignmentCode: 'ASN-PVT-001',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      assignmentCode: 'ASN-PVT-001',
      title: 'Parklands Commercial Recyclables Dispatch',
      assignmentDate: new Date('2026-12-02T00:00:00.000Z'),
      shiftType: 'MORNING',
      startTime: '08:30',
      endTime: '11:30',
      status: 'IN_PROGRESS',
      teamId: pvtTeam.id,
      driverId: pvtEmp1.id,
      vehicleId: pvtVeh1.id,
      routeId: pvtRoute.id,
      collectionRequestId: colPvt1.id,
      dispatchedAt: new Date('2026-12-02T08:15:00.000Z'),
      startedAt: new Date('2026-12-02T08:35:00.000Z'),
      notes: 'Servicing Grand View Towers & Parklands Plaza.',
    },
  });

  // 15. Complaints & Illegal Dumping (Phase 13)
  const munDumping = await prisma.complaint.upsert({
    where: {
      organizationId_ticketNumber: {
        organizationId: municipality.id,
        ticketNumber: 'DMP-MUN-001',
      },
    },
    update: {},
    create: {
      organizationId: municipality.id,
      ticketNumber: 'DMP-MUN-001',
      category: 'ILLEGAL_DUMPING',
      severity: 'CRITICAL',
      status: 'ASSIGNED',
      isIllegalDumping: true,
      title: 'Unlicensed construction debris & plastic dumping near storm drain',
      description: 'Two truckloads of demolition rubble and mixed plastics dumped overnight blocking stormwater culvert.',
      reporterName: 'David Njoroge (Ward Resident)',
      reporterPhone: '+254-712-400500',
      locationAddress: 'River Road Drainage Reserve, Central CBD',
      latitude: -1.2841,
      longitude: 36.8285,
      serviceAreaId: municipalServiceArea.id,
      assignedEmployeeId: munEmp2.id,
      assignedTeamId: munTeam.id,
    },
  });

  if ((await prisma.complaintComment.count({ where: { complaintId: munDumping.id } })) === 0) {
    await prisma.complaintComment.create({
      data: {
        complaintId: munDumping.id,
        authorId: municipalAdmin.id,
        comment: 'Assigned CBD Sanitation Squad 1 and Supervisor Beatrice Atieno for urgent site clearance.',
        isInternal: true,
      },
    });
  }

  await prisma.complaint.upsert({
    where: {
      organizationId_ticketNumber: {
        organizationId: company.id,
        ticketNumber: 'CMP-PVT-001',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      ticketNumber: 'CMP-PVT-001',
      category: 'MISSED_COLLECTION',
      severity: 'HIGH',
      status: 'OPEN',
      isIllegalDumping: false,
      title: 'Delayed afternoon cardboard bin exchange at Dock B1',
      description: 'Scheduled 14:00 empty bin swap was delayed due to loading dock congestion; requesting priority pickup.',
      reporterName: 'Sarah Jenkins',
      reporterPhone: '+254-722-100200',
      reporterEmail: 'facilities@grandviewtowers.com',
      locationAddress: 'Grand View Towers, Parklands Road',
      customerId: custPvt1.id,
      serviceAreaId: companyServiceArea.id,
    },
  });

  // 16. Contracts & Subscriptions (Phase 14)
  const pvtPlanPro = await prisma.servicePlan.upsert({
    where: {
      organizationId_planCode: {
        organizationId: company.id,
        planCode: 'PLAN-CF-COM-PRO',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      planCode: 'PLAN-CF-COM-PRO',
      name: 'Commercial Recycling Pro',
      description: 'Twice-weekly commercial sorted recyclables & cardboard pickup with 2,500 kg monthly allowance.',
      targetCustomerType: 'COMMERCIAL',
      wasteCategoryId: plasticCatId,
      pickupFrequency: 'TWICE_WEEKLY',
      pickupsPerPeriod: 8,
      includedWeightKg: 2500,
      billingCycle: 'MONTHLY',
      priceUsd: 450,
      overageRatePerKg: 0.12,
      currency: 'USD',
      isActive: true,
    },
  });

  await prisma.servicePlan.upsert({
    where: {
      organizationId_planCode: {
        organizationId: company.id,
        planCode: 'PLAN-CF-RES-STD',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      planCode: 'PLAN-CF-RES-STD',
      name: 'Residential Weekly Eco',
      description: 'Weekly curbside household waste and sorted recyclables collection.',
      targetCustomerType: 'RESIDENTIAL',
      wasteCategoryId: categoryMap.get('GENERAL') ?? null,
      pickupFrequency: 'WEEKLY',
      pickupsPerPeriod: 4,
      includedWeightKg: 350,
      billingCycle: 'MONTHLY',
      priceUsd: 45,
      overageRatePerKg: 0.15,
      currency: 'USD',
      isActive: true,
    },
  });

  const munPlanMkt = await prisma.servicePlan.upsert({
    where: {
      organizationId_planCode: {
        organizationId: municipality.id,
        planCode: 'PLAN-MUN-MKT-01',
      },
    },
    update: {},
    create: {
      organizationId: municipality.id,
      planCode: 'PLAN-MUN-MKT-01',
      name: 'Municipal Market Sanitation Agreement',
      description: 'Daily organic and general waste haulage for municipal market associations and public hubs.',
      targetCustomerType: 'INSTITUTIONAL',
      wasteCategoryId: categoryMap.get('ORGANIC') ?? null,
      pickupFrequency: 'DAILY',
      pickupsPerPeriod: 90,
      includedWeightKg: 25000,
      billingCycle: 'QUARTERLY',
      priceUsd: 600,
      overageRatePerKg: 0.05,
      currency: 'USD',
      isActive: true,
    },
  });

  const pvtContract = await prisma.customerContract.upsert({
    where: {
      organizationId_contractNumber: {
        organizationId: company.id,
        contractNumber: 'CTR-CF-2026-001',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      contractNumber: 'CTR-CF-2026-001',
      customerId: custPvt1.id,
      servicePlanId: pvtPlanPro.id,
      serviceAreaId: companyServiceArea.id,
      title: 'Grand View Towers — Commercial Recycling Annual Subscription',
      status: 'ACTIVE',
      billingCycle: 'MONTHLY',
      pickupFrequency: 'TWICE_WEEKLY',
      cyclePriceUsd: 450,
      monthlyEquivalentUsd: 450,
      currency: 'USD',
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      endDate: new Date('2027-01-01T00:00:00.000Z'),
      nextBillingDate: new Date('2027-01-01T00:00:00.000Z'),
      autoRenew: true,
      renewalCount: 0,
      slaResponseHours: 12,
      termsAndConditions: 'Standard 12-month commercial waste haulage SLA with 12-hour missed-pickup recovery.',
      notes: 'Primary dock B1 access card issued to crew lead.',
    },
  });

  if ((await prisma.contractEvent.count({ where: { contractId: pvtContract.id } })) === 0) {
    await prisma.contractEvent.create({
      data: {
        contractId: pvtContract.id,
        eventType: 'ACTIVATED',
        actorId: companyAdmin.id,
        previousStatus: 'DRAFT',
        newStatus: 'ACTIVE',
        notes: 'Initial subscription signed and activated for Grand View Towers.',
      },
    });
  }

  const munContract = await prisma.customerContract.upsert({
    where: {
      organizationId_contractNumber: {
        organizationId: municipality.id,
        contractNumber: 'CTR-MUN-2026-001',
      },
    },
    update: {},
    create: {
      organizationId: municipality.id,
      contractNumber: 'CTR-MUN-2026-001',
      customerId: custMun1.id,
      servicePlanId: munPlanMkt.id,
      serviceAreaId: municipalServiceArea.id,
      title: 'City Market Traders Association — Municipal Sanitation SLA',
      status: 'ACTIVE',
      billingCycle: 'QUARTERLY',
      pickupFrequency: 'DAILY',
      cyclePriceUsd: 600,
      monthlyEquivalentUsd: 200,
      currency: 'USD',
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      endDate: new Date('2026-12-20T00:00:00.000Z'),
      nextBillingDate: new Date('2026-12-20T00:00:00.000Z'),
      autoRenew: true,
      renewalCount: 1,
      slaResponseHours: 24,
      termsAndConditions: 'Municipal daily market sanitation service with quarterly fee settlement.',
      notes: 'Renewal review scheduled before year-end.',
    },
  });

  if ((await prisma.contractEvent.count({ where: { contractId: munContract.id } })) === 0) {
    await prisma.contractEvent.create({
      data: {
        contractId: munContract.id,
        eventType: 'ACTIVATED',
        actorId: municipalAdmin.id,
        previousStatus: 'DRAFT',
        newStatus: 'ACTIVE',
        notes: 'Municipal sanitation service agreement activated for Central CBD Market.',
      },
    });
  }

  // 17. Billing & Payments (Phase 15)
  const pvtInv1 = await prisma.invoice.upsert({
    where: {
      organizationId_invoiceNumber: {
        organizationId: company.id,
        invoiceNumber: 'INV-CF-2026-001',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      invoiceNumber: 'INV-CF-2026-001',
      customerId: custPvt1.id,
      contractId: pvtContract.id,
      status: 'PAID',
      billingPeriodStart: new Date('2026-10-01T00:00:00.000Z'),
      billingPeriodEnd: new Date('2026-10-31T00:00:00.000Z'),
      issueDate: new Date('2026-11-01T00:00:00.000Z'),
      dueDate: new Date('2026-11-15T00:00:00.000Z'),
      subtotalUsd: 450,
      taxRatePercent: 16,
      taxAmountUsd: 72,
      discountUsd: 0,
      totalAmountUsd: 522,
      amountPaidUsd: 522,
      balanceDueUsd: 0,
      currency: 'USD',
      paidAt: new Date('2026-11-08T10:30:00.000Z'),
      issuedById: companyAdmin.id,
      notes: 'October 2026 Commercial Recycling Pro monthly billing.',
    },
  });

  if ((await prisma.invoiceItem.count({ where: { invoiceId: pvtInv1.id } })) === 0) {
    await prisma.invoiceItem.create({
      data: {
        invoiceId: pvtInv1.id,
        description: 'Commercial Recycling Pro — October 2026 Subscription',
        quantity: 1,
        unit: 'MONTH',
        unitPriceUsd: 450,
        lineTotalUsd: 450,
      },
    });
  }

  await prisma.payment.upsert({
    where: {
      organizationId_receiptNumber: {
        organizationId: company.id,
        receiptNumber: 'RCP-CF-2026-001',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      receiptNumber: 'RCP-CF-2026-001',
      invoiceId: pvtInv1.id,
      customerId: custPvt1.id,
      amountUsd: 522,
      currency: 'USD',
      paymentMethod: 'BANK_TRANSFER',
      status: 'COMPLETED',
      referenceNumber: 'EFT-9948120',
      paidAt: new Date('2026-11-08T10:30:00.000Z'),
      recordedById: companyAdmin.id,
      notes: 'Full wire transfer settlement for INV-CF-2026-001.',
    },
  });

  const pvtInv2 = await prisma.invoice.upsert({
    where: {
      organizationId_invoiceNumber: {
        organizationId: company.id,
        invoiceNumber: 'INV-CF-2026-002',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      invoiceNumber: 'INV-CF-2026-002',
      customerId: custPvt1.id,
      contractId: pvtContract.id,
      status: 'PARTIALLY_PAID',
      billingPeriodStart: new Date('2026-11-01T00:00:00.000Z'),
      billingPeriodEnd: new Date('2026-11-30T00:00:00.000Z'),
      issueDate: new Date('2026-12-01T00:00:00.000Z'),
      dueDate: new Date('2026-12-20T00:00:00.000Z'),
      subtotalUsd: 486,
      taxRatePercent: 16,
      taxAmountUsd: 77.76,
      discountUsd: 0,
      totalAmountUsd: 563.76,
      amountPaidUsd: 250,
      balanceDueUsd: 313.76,
      currency: 'USD',
      issuedById: companyAdmin.id,
      notes: 'November 2026 subscription plus 300 kg cardboard overage.',
    },
  });

  if ((await prisma.invoiceItem.count({ where: { invoiceId: pvtInv2.id } })) === 0) {
    await prisma.invoiceItem.createMany({
      data: [
        {
          invoiceId: pvtInv2.id,
          description: 'Commercial Recycling Pro — November 2026 Subscription',
          quantity: 1,
          unit: 'MONTH',
          unitPriceUsd: 450,
          lineTotalUsd: 450,
        },
        {
          invoiceId: pvtInv2.id,
          description: 'Cardboard & Plastics Overage Haulage (300 kg @ $0.12/kg)',
          quantity: 300,
          unit: 'KG',
          unitPriceUsd: 0.12,
          lineTotalUsd: 36,
        },
      ],
    });
  }

  await prisma.payment.upsert({
    where: {
      organizationId_receiptNumber: {
        organizationId: company.id,
        receiptNumber: 'RCP-CF-2026-002',
      },
    },
    update: {},
    create: {
      organizationId: company.id,
      receiptNumber: 'RCP-CF-2026-002',
      invoiceId: pvtInv2.id,
      customerId: custPvt1.id,
      amountUsd: 250,
      currency: 'USD',
      paymentMethod: 'MOBILE_MONEY',
      status: 'COMPLETED',
      referenceNumber: 'MPESA-QK8421XZ',
      paidAt: new Date('2026-12-02T14:15:00.000Z'),
      recordedById: companyAdmin.id,
      notes: 'Partial installment received via M-Pesa business paybill.',
    },
  });

  const munInv1 = await prisma.invoice.upsert({
    where: {
      organizationId_invoiceNumber: {
        organizationId: municipality.id,
        invoiceNumber: 'INV-MUN-2026-001',
      },
    },
    update: {},
    create: {
      organizationId: municipality.id,
      invoiceNumber: 'INV-MUN-2026-001',
      customerId: custMun1.id,
      contractId: munContract.id,
      status: 'OVERDUE',
      billingPeriodStart: new Date('2026-10-01T00:00:00.000Z'),
      billingPeriodEnd: new Date('2026-12-31T00:00:00.000Z'),
      issueDate: new Date('2026-10-05T00:00:00.000Z'),
      dueDate: new Date('2026-11-05T00:00:00.000Z'),
      subtotalUsd: 600,
      taxRatePercent: 0,
      taxAmountUsd: 0,
      discountUsd: 0,
      totalAmountUsd: 600,
      amountPaidUsd: 0,
      balanceDueUsd: 600,
      currency: 'USD',
      issuedById: municipalAdmin.id,
      notes: 'Q4 2026 Municipal Market Sanitation Levy.',
    },
  });

  if ((await prisma.invoiceItem.count({ where: { invoiceId: munInv1.id } })) === 0) {
    await prisma.invoiceItem.create({
      data: {
        invoiceId: munInv1.id,
        description: 'Municipal Market Sanitation Agreement — Q4 2026 Fee',
        quantity: 1,
        unit: 'QUARTER',
        unitPriceUsd: 600,
        lineTotalUsd: 600,
      },
    });
  }

  // 18. Notifications, Announcements & Preferences (Phase 16)
  for (const userId of [superAdmin.id, municipalAdmin.id, companyAdmin.id]) {
    await prisma.notificationPreference.upsert({
      where: { userId },
      update: {},
      create: {
        userId,
        inAppEnabled: true,
        emailEnabled: true,
        smsEnabled: false,
        billingAlerts: true,
        collectionAlerts: true,
        complaintAlerts: true,
        contractAlerts: true,
        fleetAlerts: true,
        announcementsEnabled: true,
      },
    });
  }

  if ((await prisma.notification.count({ where: { recipientId: municipalAdmin.id } })) === 0) {
    await prisma.notification.createMany({
      data: [
        {
          organizationId: municipality.id,
          recipientId: municipalAdmin.id,
          type: 'COMPLAINT_ALERT',
          priority: 'URGENT',
          channel: 'IN_APP',
          title: 'Critical Illegal Dumping Hotspot Assigned (DMP-MUN-001)',
          message:
            'Unlicensed construction debris & plastic dumping near River Road storm drain has been assigned to CBD Sanitation Squad 1.',
          entityType: 'Complaint',
          entityId: munDumping.id,
          actionUrl: '/complaints',
          isRead: false,
        },
        {
          organizationId: municipality.id,
          recipientId: municipalAdmin.id,
          type: 'CONTRACT_RENEWAL',
          priority: 'HIGH',
          channel: 'IN_APP',
          title: 'Contract Expiring Soon: CTR-MUN-2026-001',
          message:
            'City Market Traders Association Municipal Sanitation SLA expires on 2026-12-20. Review renewal terms.',
          entityType: 'CustomerContract',
          entityId: munContract.id,
          actionUrl: '/contracts',
          isRead: false,
        },
        {
          organizationId: municipality.id,
          recipientId: municipalAdmin.id,
          type: 'INVOICE_ISSUED',
          priority: 'HIGH',
          channel: 'IN_APP',
          title: 'Overdue Municipal Invoice: INV-MUN-2026-001',
          message: 'Invoice INV-MUN-2026-001 ($600.00) for City Market Traders Association is past due.',
          entityType: 'Invoice',
          entityId: munInv1.id,
          actionUrl: '/billing',
          isRead: true,
          readAt: new Date('2026-12-02T09:00:00.000Z'),
        },
      ],
    });
  }

  if ((await prisma.notification.count({ where: { recipientId: companyAdmin.id } })) === 0) {
    await prisma.notification.createMany({
      data: [
        {
          organizationId: company.id,
          recipientId: companyAdmin.id,
          type: 'PAYMENT_RECEIVED',
          priority: 'NORMAL',
          channel: 'IN_APP',
          title: 'Partial Payment Received (RCP-CF-2026-002)',
          message:
            'Grand View Towers remitted $250.00 via Mobile Money (MPESA-QK8421XZ) toward INV-CF-2026-002. Remaining balance: $313.76.',
          entityType: 'Invoice',
          entityId: pvtInv2.id,
          actionUrl: '/billing',
          isRead: false,
        },
        {
          organizationId: company.id,
          recipientId: companyAdmin.id,
          type: 'COLLECTION_UPDATE',
          priority: 'NORMAL',
          channel: 'IN_APP',
          title: 'Commercial Recyclables Dispatch In Progress',
          message: 'Commercial Crew Alpha is actively servicing Grand View Towers & Parklands Plaza on RT-PVT-WST01.',
          entityType: 'CollectionRequest',
          entityId: colPvt1.id,
          actionUrl: '/collections',
          isRead: false,
        },
      ],
    });
  }

  if ((await prisma.notification.count({ where: { recipientId: superAdmin.id } })) === 0) {
    await prisma.notification.create({
      data: {
        organizationId: null,
        recipientId: superAdmin.id,
        type: 'SYSTEM',
        priority: 'NORMAL',
        channel: 'IN_APP',
        title: 'EcoTrack Platform Monitoring Active',
        message: 'All municipal and private waste management tenants are healthy and reporting live operational telemetry.',
        actionUrl: '/',
        isRead: false,
      },
    });
  }

  if ((await prisma.announcement.count({ where: { organizationId: municipality.id } })) === 0) {
    await prisma.announcement.create({
      data: {
        organizationId: municipality.id,
        authorId: municipalAdmin.id,
        title: 'December Holiday Municipal Collection Schedule Notice',
        body: 'All CBD market and residential collection shifts will begin 30 minutes earlier (05:30 AM) during December holiday weeks to manage increased seasonal volume.',
        priority: 'HIGH',
        recipientCount: 1,
      },
    });
  }

  if ((await prisma.announcement.count({ where: { organizationId: company.id } })) === 0) {
    await prisma.announcement.create({
      data: {
        organizationId: company.id,
        authorId: companyAdmin.id,
        title: 'Commercial Cardboard & Plastic Segregation SOP Update',
        body: 'Crews must verify baled cardboard contamination levels before loading onto compactor KDD 412T and log exact weighbridge tonnage upon completion.',
        priority: 'NORMAL',
        recipientCount: 1,
      },
    });
  }
}

seed()
  .catch((e) => {
    process.stderr.write(`Seeding failed: ${e}\n`);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
