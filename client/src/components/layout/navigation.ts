import {
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  ClipboardList,
  FileSignature,
  LayoutDashboard,
  Map,
  MessageSquareWarning,
  Receipt,
  Recycle,
  Route,
  Settings,
  ShieldCheck,
  Truck,
  UserCog,
  Users,
  UsersRound,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import { paths } from '@/routes/paths';

export interface NavItem {
  key: string;
  label: string;
  path: string;
  icon: LucideIcon;
  /** Roadmap phase in which the module becomes functional. */
  phase: number;
  description: string;
  /**
   * Permission required to see the item. Enforcement (and backend checks) arrives in Phase 03;
   * the sidebar will filter on this key using the authenticated user's permission set.
   */
  permission?: string;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const navigation: NavSection[] = [
  {
    title: 'Overview',
    items: [
      {
        key: 'dashboard',
        label: 'Dashboard',
        path: paths.dashboard,
        icon: LayoutDashboard,
        phase: 4,
        description: 'Role-specific operational and platform analytics.',
      },
    ],
  },
  {
    title: 'Administration',
    items: [
      {
        key: 'organizations',
        label: 'Organizations',
        path: paths.organizations,
        icon: Building2,
        phase: 2,
        description: 'Register, approve, suspend and manage municipalities and private companies.',
        permission: 'organizations:view',
      },
      {
        key: 'roles',
        label: 'Roles & Permissions',
        path: paths.roles,
        icon: ShieldCheck,
        phase: 3,
        description: 'Role-based access control, system roles, custom roles and permissions.',
        permission: 'roles:view',
      },
      {
        key: 'users',
        label: 'Users',
        path: paths.users,
        icon: UserCog,
        phase: 2,
        description: 'Platform and organization user accounts, roles and memberships.',
        permission: 'users:view',
      },
    ],
  },
  {
    title: 'Operations',
    items: [
      {
        key: 'geography',
        label: 'Geography',
        path: paths.geography,
        icon: Map,
        phase: 5,
        description: 'Cities, districts, neighborhoods, service areas and collection locations.',
        permission: 'geography:view',
      },
      {
        key: 'waste',
        label: 'Waste Management',
        path: paths.waste,
        icon: Recycle,
        phase: 7,
        description: 'Waste categories, types, measurement units and collected quantities.',
        permission: 'waste:view',
      },
      {
        key: 'collections',
        label: 'Collections',
        path: paths.collections,
        icon: ClipboardList,
        phase: 8,
        description: 'Collection requests, approvals, records and history.',
        permission: 'collections:view',
      },
      {
        key: 'schedules',
        label: 'Schedules',
        path: paths.schedules,
        icon: CalendarDays,
        phase: 9,
        description: 'Daily, weekly, monthly and recurring collection schedules.',
        permission: 'schedules:view',
      },
      {
        key: 'routes',
        label: 'Routes',
        path: paths.routes,
        icon: Route,
        phase: 9,
        description: 'Collection routes, stops and route completion tracking.',
        permission: 'routes:view',
      },
      {
        key: 'assignments',
        label: 'Assignments',
        path: paths.assignments,
        icon: Workflow,
        phase: 12,
        description: 'Team, driver, vehicle and route assignments with conflict validation.',
        permission: 'assignments:view',
      },
    ],
  },
  {
    title: 'Resources',
    items: [
      {
        key: 'customers',
        label: 'Customers',
        path: paths.customers,
        icon: Users,
        phase: 6,
        description: 'Residential, commercial, industrial and institutional customers.',
        permission: 'customers:view',
      },
      {
        key: 'vehicles',
        label: 'Vehicles',
        path: paths.vehicles,
        icon: Truck,
        phase: 10,
        description: 'Fleet registration, availability, maintenance and fuel records.',
        permission: 'vehicles:view',
      },
      {
        key: 'employees',
        label: 'Employees',
        path: paths.employees,
        icon: UsersRound,
        phase: 11,
        description: 'Employee profiles, departments and availability.',
        permission: 'employees:view',
      },
    ],
  },
  {
    title: 'Services & Finance',
    items: [
      {
        key: 'complaints',
        label: 'Complaints',
        path: paths.complaints,
        icon: MessageSquareWarning,
        phase: 13,
        description: 'Complaints and illegal dumping reports with resolution workflow.',
        permission: 'complaints:view',
      },
      {
        key: 'contracts',
        label: 'Contracts',
        path: paths.contracts,
        icon: FileSignature,
        phase: 14,
        description: 'Service plans, subscriptions, contracts and renewals.',
        permission: 'contracts:view',
      },
      {
        key: 'billing',
        label: 'Billing',
        path: paths.billing,
        icon: Receipt,
        phase: 15,
        description: 'Invoices, payments, outstanding balances and statements.',
        permission: 'billing:view',
      },
      {
        key: 'notifications',
        label: 'Notifications',
        path: paths.notifications,
        icon: Bell,
        phase: 16,
        description: 'Operational alerts, organization broadcasts, and notification preferences.',
      },
    ],
  },
  {
    title: 'Insights & System',
    items: [
      {
        key: 'reports',
        label: 'Reports',
        path: paths.reports,
        icon: BarChart3,
        phase: 17,
        description: 'Operational, collection and financial reports with PDF/Excel/CSV export.',
        permission: 'reports:view',
      },
      {
        key: 'settings',
        label: 'Settings',
        path: paths.settings,
        icon: Settings,
        phase: 18,
        description: 'Organization profile, configuration, preferences and audit logs.',
        permission: 'settings:view',
      },
    ],
  },
];

export const allNavItems: NavItem[] = navigation.flatMap((section) => section.items);

export function findNavItem(key: string): NavItem | undefined {
  return allNavItems.find((item) => item.key === key);
}
