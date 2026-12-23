import { afterEach, describe, expect, test, vi } from 'vitest';
import worker from './index';

const ENV = { API_UPSTREAM_URL: 'https://api.test/object-storage' };

const forwardedRequest = async (path: string, headers: Record<string, string> = {}): Promise<Request> => {
  const fetchSpy = vi.fn(async (_request: Request) => new Response());
  vi.stubGlobal('fetch', fetchSpy);
  await worker.fetch(new Request(`https://console.test${path}`, { headers }), ENV);
  return fetchSpy.mock.calls[0][0];
};

describe('management API proxy', () => {
  afterEach(() => vi.unstubAllGlobals());

  test('when a management API path is requested, then it is forwarded with the Access token', async () => {
    const forwarded = await forwardedRequest('/api/management/partners?page=2', {
      'Cf-Access-Jwt-Assertion': 'access-jwt',
      Authorization: 'Bearer session',
      Cookie: 'CF_Authorization=secret',
    });

    expect(forwarded.url).toBe('https://api.test/object-storage/management/partners?page=2');
    expect(forwarded.headers.get('X-Access-Jwt')).toBe('access-jwt');
    expect(forwarded.headers.get('Authorization')).toBe('Bearer session');
    expect(forwarded.headers.get('Cookie')).toBeNull();
  });

  test('when the client sends the forwarded token header itself, then it is dropped', async () => {
    const forwarded = await forwardedRequest('/api/management/me', { 'X-Access-Jwt': 'forged' });

    expect(forwarded.headers.get('X-Access-Jwt')).toBeNull();
  });

  test('when the path is outside the management API, then nothing is forwarded', async () => {
    const response = await worker.fetch(new Request('https://console.test/api/management/../users'), ENV);

    expect(response.status).toBe(404);
  });

  test('when the upstream is not configured, then it fails', async () => {
    const request = new Request('https://console.test/api/management/me');

    await expect(worker.fetch(request, { API_UPSTREAM_URL: '' })).rejects.toThrow('API_UPSTREAM_URL is required');
  });
});
