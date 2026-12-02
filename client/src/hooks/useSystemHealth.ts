import { useQuery } from '@tanstack/react-query';
import { healthService } from '@/services/health.service';

export const systemHealthKeys = {
  all: ['system-health'] as const,
  liveness: () => [...systemHealthKeys.all, 'liveness'] as const,
  readiness: () => [...systemHealthKeys.all, 'readiness'] as const,
};

const REFRESH_INTERVAL_MS = 30_000;

export function useApiLiveness() {
  return useQuery({
    queryKey: systemHealthKeys.liveness(),
    queryFn: healthService.getLiveness,
    refetchInterval: REFRESH_INTERVAL_MS,
  });
}

export function useApiReadiness() {
  return useQuery({
    queryKey: systemHealthKeys.readiness(),
    queryFn: healthService.getReadiness,
    refetchInterval: REFRESH_INTERVAL_MS,
  });
}
