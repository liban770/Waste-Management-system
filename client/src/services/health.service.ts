import { apiClient } from './apiClient';
import type { HealthStatus, ReadinessStatus } from '@/types/api';

export const healthService = {
  async getLiveness() {
    const res = await apiClient.get<HealthStatus>('/health');
    return res.data;
  },

  /** 503 is a valid readiness answer ("degraded"), so it is accepted rather than thrown. */
  async getReadiness() {
    const res = await apiClient.get<ReadinessStatus>('/health/ready', { acceptStatuses: [503] });
    return res.data;
  },
};
