import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import { allNavItems } from './navigation';

/** Derives breadcrumbs from the current URL and the navigation config. */
export function Breadcrumbs() {
  const { pathname } = useLocation();
  const current = allNavItems.find((item) => item.path !== '/' && pathname.startsWith(item.path));

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <li>
          <Link to="/" className="flex items-center gap-1.5 rounded-sm hover:text-foreground">
            <Home className="size-4" aria-hidden="true" />
            <span className={current ? 'hidden sm:inline' : 'font-medium text-foreground'}>Dashboard</span>
          </Link>
        </li>
        {current && (
          <>
            <li aria-hidden="true">
              <ChevronRight className="size-4" />
            </li>
            <li className="truncate font-medium text-foreground" aria-current="page">
              {current.label}
            </li>
          </>
        )}
      </ol>
    </nav>
  );
}
