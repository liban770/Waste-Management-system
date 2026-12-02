import { cn } from '@/lib/utils';

interface LogoProps {
  className?: string;
  /** Extra classes for the "EcoTrack" wordmark (e.g. hide it in a collapsed sidebar). */
  wordmarkClassName?: string;
}

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-8 shrink-0', className)} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#2563EB" />
      <path
        d="M10 21.5c0-6 4.5-10.5 12-11-0.5 7.5-5 12-11 12"
        fill="none"
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M10 22l5.5-5.5" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, wordmarkClassName }: LogoProps) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <LogoMark />
      <span className={cn('text-lg font-bold tracking-tight text-foreground', wordmarkClassName)} aria-hidden="true">
        EcoTrack
      </span>
      <span className="sr-only">EcoTrack</span>
    </span>
  );
}
