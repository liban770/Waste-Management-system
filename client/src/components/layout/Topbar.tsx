import { Link, useNavigate } from 'react-router-dom';
import { LogIn, LogOut, Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ApiStatusIndicator } from '@/components/common/ApiStatusIndicator';
import { Badge } from '@/components/ui/badge';
import { Breadcrumbs } from './Breadcrumbs';
import { paths } from '@/routes/paths';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { NotificationBell } from '@/features/notifications/components/NotificationBell';

interface TopbarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapsed: () => void;
  onOpenMobile: () => void;
}

export function Topbar({ collapsed, mobileOpen, onToggleCollapsed, onOpenMobile }: TopbarProps) {
  const { user, isAuthenticated, isSuperAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate(paths.login);
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onOpenMobile}
        aria-label="Open navigation"
        aria-controls="app-sidebar"
        aria-expanded={mobileOpen}
      >
        <Menu />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="hidden lg:inline-flex"
        onClick={onToggleCollapsed}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-controls="app-sidebar"
      >
        {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
      </Button>

      <Breadcrumbs />

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <ApiStatusIndicator />

        {isAuthenticated && user ? (
          <div className="flex items-center gap-2 sm:gap-3">
            <NotificationBell />

            <div className="hidden text-right text-xs md:block">
              <p className="font-semibold text-foreground">
                {user.firstName} {user.lastName}
              </p>
              <p className="text-muted-foreground">
                {isSuperAdmin ? 'Super Administrator' : user.activeOrganization?.name || 'User'}
              </p>
            </div>

            {isSuperAdmin && (
              <Badge variant="default" className="hidden sm:inline-flex text-[10px]">
                Platform Admin
              </Badge>
            )}

            <Button variant="ghost" size="sm" onClick={handleLogout} title="Sign out" aria-label="Sign out">
              <LogOut className="size-4" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        ) : (
          <Button asChild variant="outline" size="sm">
            <Link to={paths.login}>
              <LogIn className="size-4" />
              <span className="hidden sm:inline">Sign in</span>
            </Link>
          </Button>
        )}
      </div>
    </header>
  );
}
