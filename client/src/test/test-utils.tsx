import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router-dom';
import { routes } from '@/routes/router';
import { AuthProvider } from '@/features/auth/context/AuthContext';

export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, refetchInterval: false }, mutations: { retry: false } },
  });
}

/** Renders the real application route tree at the given URL. */
export function renderApp(initialPath = '/', routeTree: RouteObject[] = routes) {
  const router = createMemoryRouter(routeTree, { initialEntries: [initialPath] });
  const queryClient = createTestQueryClient();
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return { ...utils, router, queryClient };
}

export function renderWithProviders(ui: ReactElement) {
  return renderApp('/', [{ path: '/', element: ui }]);
}

/** Builds a fetch mock that answers EcoTrack endpoints. */
export function mockHealthFetch({ dbUp = true, apiUp = true } = {}) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (!apiUp) throw new TypeError('Failed to fetch');
    if (url.endsWith('/health/ready')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            status: dbUp ? 'ok' : 'degraded',
            timestamp: '2026-01-01T10:00:00.000Z',
            checks: { database: { status: dbUp ? 'up' : 'down', latencyMs: 3 } },
          },
        }),
        { status: dbUp ? 200 : 503, headers: { 'Content-Type': 'application/json' } },
      );
    }
    if (url.endsWith('/health')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            status: 'ok',
            service: 'ecotrack-api',
            version: '0.1.0',
            environment: 'test',
            startedAt: '2026-01-01T09:00:00.000Z',
            uptimeSeconds: 3725,
            timestamp: '2026-01-01T10:00:00.000Z',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    if (url.endsWith('/auth/me')) {
      return new Response(
        JSON.stringify({
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response(
      JSON.stringify({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }),
      { status: 404, headers: { 'Content-Type': 'application/json' } },
    );
  });
}
