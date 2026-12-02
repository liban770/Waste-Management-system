import { useApiReadiness } from '@/hooks/useSystemHealth';
import { cn } from '@/lib/utils';

/** Compact live indicator of API + database availability, shown in the top bar. */
export function ApiStatusIndicator() {
  const { data, isPending, isError } = useApiReadiness();

  let label = 'Checking system';
  let tone = 'bg-muted-foreground';
  if (!isPending) {
    if (isError) {
      label = 'API offline';
      tone = 'bg-destructive';
    } else if (data?.status === 'ok') {
      label = 'All systems operational';
      tone = 'bg-success';
    } else {
      label = 'Database unavailable';
      tone = 'bg-warning';
    }
  }

  return (
    <div
      className="flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs font-medium text-muted-foreground"
      role="status"
    >
      <span className={cn('size-2 rounded-full', tone, isPending && 'animate-pulse')} aria-hidden="true" />
      <span className="max-md:sr-only">{label}</span>
    </div>
  );
}
