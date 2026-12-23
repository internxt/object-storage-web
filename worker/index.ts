interface Env {
  API_UPSTREAM_URL: string;
}

const PROXIED_PATH_PREFIX = '/api/management/';
const ACCESS_JWT_HEADER = 'Cf-Access-Jwt-Assertion';
const FORWARDED_ACCESS_JWT_HEADER = 'X-Access-Jwt';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname, search } = new URL(request.url);
    if (!pathname.startsWith(PROXIED_PATH_PREFIX)) {
      return new Response('Not found', { status: 404 });
    }
    if (!env.API_UPSTREAM_URL) {
      throw new Error('API_UPSTREAM_URL is required');
    }

    const upstream = new Request(`${env.API_UPSTREAM_URL}${pathname.slice('/api'.length)}${search}`, request);
    upstream.headers.delete('Cookie');
    upstream.headers.delete(FORWARDED_ACCESS_JWT_HEADER);
    const accessJwt = request.headers.get(ACCESS_JWT_HEADER);
    if (accessJwt) {
      upstream.headers.set(FORWARDED_ACCESS_JWT_HEADER, accessJwt);
    }

    return fetch(upstream);
  },
};
