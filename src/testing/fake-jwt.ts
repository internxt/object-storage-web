export function fakeJwt(payload: Record<string, unknown>): string {
  return `header.${btoa(JSON.stringify(payload))}.signature`;
}

export function fakeJwtExpiringIn(secondsFromNow: number, payload: Record<string, unknown> = {}): string {
  return fakeJwt({ ...payload, exp: Math.floor(Date.now() / 1000) + secondsFromNow });
}
