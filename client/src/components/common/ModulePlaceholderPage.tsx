import { Link } from 'react-router-dom';
import { ArrowLeft, Construction } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { EmptyState } from './EmptyState';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { findNavItem } from '@/components/layout/navigation';
import { paths } from '@/routes/paths';

interface ModulePlaceholderPageProps {
  moduleKey: string;
}

/**
 * Shown for sidebar modules that are scheduled for a later roadmap phase.
 * Keeps navigation functional without presenting fake data or dead buttons.
 */
export function ModulePlaceholderPage({ moduleKey }: ModulePlaceholderPageProps) {
  const item = findNavItem(moduleKey);
  if (!item) return null;

  return (
    <>
      <PageHeader
        title={item.label}
        description={item.description}
        actions={<Badge variant="secondary">Planned · Phase {String(item.phase).padStart(2, '0')}</Badge>}
      />
      <EmptyState
        icon={Construction}
        title={`${item.label} is not available yet`}
        description={`This module is scheduled for Phase ${String(item.phase).padStart(2, '0')} of the EcoTrack roadmap. Its screens and API endpoints will appear here once that phase is implemented and verified.`}
        action={
          <Button asChild variant="outline">
            <Link to={paths.dashboard}>
              <ArrowLeft />
              Back to dashboard
            </Link>
          </Button>
        }
      />
    </>
  );
}
