import { ApiError, apiClient } from './apiClient';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('apiClient', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the success envelope and builds query strings without empty values', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ success: true, data: [{ id: 'a' }] }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await apiClient.get<{ id: string }[]>('/customers', {
      query: { page: 2, search: '', status: undefined, active: true },
    });

    expect(res.data).toEqual([{ id: 'a' }]);
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/customers?page=2&active=true', expect.any(Object));
  });

  it('sends JSON bodies with credentials', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ success: true, data: { ok: true } }, 201));
    vi.stubGlobal('fetch', fetchMock);

    await apiClient.post('/items', { name: 'Glass' });

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
    expect(init.body).toBe(JSON.stringify({ name: 'Glass' }));
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('throws ApiError with server code, message and request id', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(
          { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid', details: [], requestId: 'r1' } },
          422,
        ),
      ),
    );

    await expect(apiClient.get('/x')).rejects.toMatchObject({
      name: 'ApiError',
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Invalid',
      requestId: 'r1',
    });
  });

  it('throws a NETWORK_ERROR when the server is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    const error = await apiClient.get('/x').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe('NETWORK_ERROR');
  });

  it('accepts explicitly allowed non-2xx success envelopes', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ success: true, data: { status: 'degraded' } }, 503)));
    const res = await apiClient.get<{ status: string }>('/health/ready', { acceptStatuses: [503] });
    expect(res.data.status).toBe('degraded');
  });

  it('throws UNEXPECTED_RESPONSE for non-JSON responses', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>Bad gateway</html>', { status: 502 })));
    await expect(apiClient.get('/x')).rejects.toMatchObject({ code: 'UNEXPECTED_RESPONSE', status: 502 });
  });
});
