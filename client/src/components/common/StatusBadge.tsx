import { Badge, type BadgeProps } from '@/components/ui/badge';
import { formatStatus } from './statusUtils';

type Tone = NonNullable<BadgeProps['variant']>;

/**
 * Maps domain status values (organization, collection, invoice, vehicle, complaint...)
 * to consistent badge colors across the application.
 */
const statusTone: Record<string, Tone> = {
  // Positive / completed
  ACTIVE: 'success',
  APPROVED: 'success',
  COMPLETED: 'success',
  PAID: 'success',
  RESOLVED: 'success',
  AVAILABLE: 'success',
  UP: 'success',
  OK: 'success',
  // In flight
  SCHEDULED: 'default',
  ASSIGNED: 'default',
  IN_PROGRESS: 'default',
  IN_SERVICE: 'default',
  ISSUED: 'default',
  UNDER_REVIEW: 'default',
  // Attention
  PENDING: 'warning',
  SUBMITTED: 'warning',
  PARTIALLY_PAID: 'warning',
  UNDER_MAINTENANCE: 'warning',
  DEGRADED: 'warning',
  DRAFT: 'secondary',
  CLOSED: 'secondary',
  // Negative
  SUSPENDED: 'destructive',
  REJECTED: 'destructive',
  CANCELLED: 'destructive',
  FAILED: 'destructive',
  OVERDUE: 'destructive',
  OUT_OF_SERVICE: 'destructive',
  DOWN: 'destructive',
};

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const tone = statusTone[status.toUpperCase()] ?? 'secondary';
  return (
    <Badge variant={tone} className={className}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {formatStatus(status)}
    </Badge>
  );
}
