import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import { Logo } from '@/components/common/Logo';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { navigation } from './navigation';

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export function Sidebar({ collapsed, mobileOpen, onMobileClose }: SidebarProps) {
  const { hasPermission } = useAuth();
  return (
    <>
      {/* Mobile backdrop */}
      <div
        className={cn(
          'fixed inset-0 z-40 bg-foreground/40 transition-opacity lg:hidden',
          mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={onMobileClose}
        aria-hidden="true"
      />

      <aside
        id="app-sidebar"
        aria-label="Main navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r bg-sidebar transition-[transform,width] duration-200',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          'lg:translate-x-0',
          collapsed ? 'lg:w-[72px]' : 'lg:w-64',
        )}
      >
        <div className={cn('flex h-16 shrink-0 items-center border-b px-4', collapsed && 'lg:justify-center lg:px-0')}>
          <NavLink to="/" onClick={onMobileClose} className="rounded-md" aria-label="EcoTrack home">
            <Logo wordmarkClassName={cn(collapsed && 'lg:hidden')} />
          </NavLink>
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto lg:hidden"
            onClick={onMobileClose}
            aria-label="Close navigation"
          >
            <X />
          </Button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          {navigation.map((section) => {
            const visibleItems = section.items.filter((item) => hasPermission(item.permission));
            if (visibleItems.length === 0) return null;

            return (
              <div key={section.title} className="mb-5 last:mb-0">
                <p
                  className={cn(
                    'mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground',
                    collapsed && 'lg:sr-only',
                  )}
                >
                  {section.title}
                </p>
                <ul className="space-y-0.5">
                  {visibleItems.map((item) => (
                    <li key={item.key}>
                      <NavLink
                        to={item.path}
                        end={item.path === '/'}
                        onClick={onMobileClose}
                        title={collapsed ? item.label : undefined}
                        className={({ isActive }) =>
                          cn(
                            'group flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                            isActive
                              ? 'bg-sidebar-active text-sidebar-active-foreground'
                              : 'text-sidebar-foreground hover:bg-muted hover:text-foreground',
                            collapsed && 'lg:justify-center lg:px-0',
                          )
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <item.icon
                              className={cn(
                                'size-[18px] shrink-0',
                                isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground',
                              )}
                              aria-hidden="true"
                            />
                            <span className={cn('truncate', collapsed && 'lg:sr-only')}>{item.label}</span>
                          </>
                        )}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>

        <div className={cn('border-t px-4 py-3 text-xs text-muted-foreground', collapsed && 'lg:hidden')}>
          EcoTrack v0.1.0 · Phase 01
        </div>
      </aside>
    </>
  );
}
