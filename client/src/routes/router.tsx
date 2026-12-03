import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { ModulePlaceholderPage } from '@/components/common/ModulePlaceholderPage';
import { allNavItems } from '@/components/layout/navigation';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterOrganizationPage } from '@/features/auth/pages/RegisterOrganizationPage';
import { OrganizationsPage } from '@/features/organizations/pages/OrganizationsPage';
import { RolesPage } from '@/features/roles/pages/RolesPage';
import { GeographyPage } from '@/features/geography/pages/GeographyPage';
import { CustomersPage } from '@/features/customers/pages/CustomersPage';
import { WastePage } from '@/features/waste/pages/WastePage';
import { CollectionsPage } from '@/features/collections/pages/CollectionsPage';
import { SchedulesPage } from '@/features/schedules/pages/SchedulesPage';
import { RoutesPage } from '@/features/routes/pages/RoutesPage';
import { VehiclesPage } from '@/features/vehicles/pages/VehiclesPage';
import { EmployeesPage } from '@/features/employees/pages/EmployeesPage';
import { AssignmentsPage } from '@/features/assignments/pages/AssignmentsPage';
import { ComplaintsPage } from '@/features/complaints/pages/ComplaintsPage';
import { ContractsPage } from '@/features/contracts/pages/ContractsPage';
import { BillingPage } from '@/features/billing/pages/BillingPage';
import { NotificationsPage } from '@/features/notifications/pages/NotificationsPage';
import { ReportsPage } from '@/features/reports/pages/ReportsPage';
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage';
import { ProtectedRoute } from '@/components/common/ProtectedRoute';
import { NotFoundPage } from './NotFoundPage';
import { paths } from './paths';

export const routes: RouteObject[] = [
  { path: paths.login, element: <LoginPage /> },
  { path: '/register', element: <RegisterOrganizationPage /> },
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      // Phase 02 live feature
      {
        path: 'organizations',
        element: (
          <ProtectedRoute requiredPermission="organizations:view">
            <OrganizationsPage />
          </ProtectedRoute>
        ),
      },
      // Phase 03 live feature
      {
        path: 'roles',
        element: (
          <ProtectedRoute requiredPermission="roles:view">
            <RolesPage />
          </ProtectedRoute>
        ),
      },
      // Phase 05 live feature
      {
        path: 'geography',
        element: (
          <ProtectedRoute requiredPermission="geography:view">
            <GeographyPage />
          </ProtectedRoute>
        ),
      },
      // Phase 06 live feature
      {
        path: 'customers',
        element: (
          <ProtectedRoute requiredPermission="customers:view">
            <CustomersPage />
          </ProtectedRoute>
        ),
      },
      // Phase 07 live feature
      {
        path: 'waste',
        element: (
          <ProtectedRoute requiredPermission="waste:view">
            <WastePage />
          </ProtectedRoute>
        ),
      },
      // Phase 08 live feature
      {
        path: 'collections',
        element: (
          <ProtectedRoute requiredPermission="collections:view">
            <CollectionsPage />
          </ProtectedRoute>
        ),
      },
      // Phase 09 live features
      {
        path: 'schedules',
        element: (
          <ProtectedRoute requiredPermission="schedules:view">
            <SchedulesPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'routes',
        element: (
          <ProtectedRoute requiredPermission="routes:view">
            <RoutesPage />
          </ProtectedRoute>
        ),
      },
      // Phase 10 live feature
      {
        path: 'vehicles',
        element: (
          <ProtectedRoute requiredPermission="vehicles:view">
            <VehiclesPage />
          </ProtectedRoute>
        ),
      },
      // Phase 11 live feature
      {
        path: 'employees',
        element: (
          <ProtectedRoute requiredPermission="employees:view">
            <EmployeesPage />
          </ProtectedRoute>
        ),
      },
      // Phase 12 live feature
      {
        path: 'assignments',
        element: (
          <ProtectedRoute requiredPermission="assignments:view">
            <AssignmentsPage />
          </ProtectedRoute>
        ),
      },
      // Phase 13 live feature
      {
        path: 'complaints',
        element: (
          <ProtectedRoute requiredPermission="complaints:view">
            <ComplaintsPage />
          </ProtectedRoute>
        ),
      },
      // Phase 14 live feature
      {
        path: 'contracts',
        element: (
          <ProtectedRoute requiredPermission="contracts:view">
            <ContractsPage />
          </ProtectedRoute>
        ),
      },
      // Phase 15 live feature
      {
        path: 'billing',
        element: (
          <ProtectedRoute requiredPermission="billing:view">
            <BillingPage />
          </ProtectedRoute>
        ),
      },
      // Phase 16 live feature
      {
        path: 'notifications',
        element: (
          <ProtectedRoute>
            <NotificationsPage />
          </ProtectedRoute>
        ),
      },
      // Phase 17 live feature
      {
        path: 'reports',
        element: (
          <ProtectedRoute requiredPermission="reports:view">
            <ReportsPage />
          </ProtectedRoute>
        ),
      },
      // Modules scheduled for later phases render an informative placeholder
      ...allNavItems
        .filter(
          (item) =>
            item.path !== paths.dashboard &&
            item.path !== paths.organizations &&
            item.path !== paths.roles &&
            item.path !== paths.geography &&
            item.path !== paths.customers &&
            item.path !== paths.waste &&
            item.path !== paths.collections &&
            item.path !== paths.schedules &&
            item.path !== paths.routes &&
            item.path !== paths.vehicles &&
            item.path !== paths.employees &&
            item.path !== paths.assignments &&
            item.path !== paths.complaints &&
            item.path !== paths.contracts &&
            item.path !== paths.billing &&
            item.path !== paths.notifications &&
            item.path !== paths.reports
        )
        .map((item) => ({ path: item.path.slice(1), element: <ModulePlaceholderPage moduleKey={item.key} /> })),
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export const router = createBrowserRouter(routes);
