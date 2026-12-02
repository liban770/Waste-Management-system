export interface HealthStatus {
  status: 'ok';
  service: string;
  version: string;
  environment: string;
  startedAt: string;
  uptimeSeconds: number;
  timestamp: string;
}

export interface DependencyCheck {
  status: 'up' | 'down';
  latencyMs: number;
}

export interface ReadinessStatus {
  status: 'ok' | 'degraded';
  timestamp: string;
  checks: {
    database: DependencyCheck;
  };
}
