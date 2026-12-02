import { type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { paths } from '@/routes/paths';

interface ProtectedRouteProps {
  children: ReactNode;
  requiredPermission?: string;
}

export function ProtectedRoute({ children, requiredPermission }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading, hasPermission } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={paths.login} state={{ from: location }} replace />;
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center">
        <div className="flex size-14 items-center justify-center rounded-full bg-destructive/10 text-destructive mb-4">
          <ShieldAlert className="size-7" />
        </div>
        <h2 className="text-xl font-bold">Access Denied</h2>
        <p className="mt-2 text-sm text-muted-foreground max-w-md">
          You do not have the required permissions ({requiredPermission}) to view this resource. Contact your organization administrator if you need access.
        </p>
        <Button asChild className="mt-6" variant="outline">
          <a href={paths.dashboard}>Return to Dashboard</a>
        </Button>
      </div>
    );
  }

  return <>{children}</>;
}
