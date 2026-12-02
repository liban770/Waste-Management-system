/** Response envelopes returned by the EcoTrack API (see docs/API_DOCUMENTATION.md). */

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: { pagination?: PaginationMeta } & Record<string, unknown>;
}

export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}

export type ApiEnvelope<T> = ApiSuccess<T> | ApiErrorBody;

export interface HealthStatus {
  status: 'ok';
  service: string;
  version: string;
  environment: string;
  startedAt: string;
  uptimeSeconds: number;
  timestamp: string;
}

export interface ReadinessStatus {
  status: 'ok' | 'degraded';
  timestamp: string;
  checks: {
    database: { status: 'up' | 'down'; latencyMs: number };
  };
}
