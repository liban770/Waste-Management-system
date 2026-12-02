import { Link } from 'react-router-dom';
import { ArrowLeft, SearchX } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';
import { paths } from './paths';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <EmptyState
        icon={SearchX}
        title="Page not found"
        description="The page you are looking for does not exist or has been moved."
        className="w-full max-w-lg"
        action={
          <Button asChild>
            <Link to={paths.dashboard}>
              <ArrowLeft />
              Go to dashboard
            </Link>
          </Button>
        }
      />
    </div>
  );
}
