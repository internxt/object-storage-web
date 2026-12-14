import { AxiosError, AxiosHeaders, InternalAxiosRequestConfig } from 'axios';

export function apiError(status: number, data: unknown = {}): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError(`Request failed with status code ${status}`, undefined, config, undefined, {
    status,
    statusText: '',
    data,
    headers: {},
    config,
  });
}
