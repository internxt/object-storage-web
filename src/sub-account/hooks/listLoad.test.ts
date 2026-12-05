import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { useS3ListLoad, toListStatus } from './listLoad';
import { renderHook, unmountHooks } from '../../testing/render-hook';

const render = async (state: ReturnType<typeof input>) => (await renderHook(() => useS3ListLoad(state))).current;

const apiError = (data: unknown) =>
  new AxiosError('Request failed with status code 403', 'ERR_BAD_REQUEST', undefined, undefined, {
    data,
    status: 403,
    statusText: '',
    headers: new AxiosHeaders(),
    config: { headers: new AxiosHeaders() },
  });

const input = (overrides: Partial<Parameters<typeof useS3ListLoad>[0]> = {}) => ({
  credentialsError: null,
  retryCredentials: vi.fn(),
  isLoading: false,
  listError: null,
  reload: vi.fn(),
  fallbackMessage: 'fallback',
  ...overrides,
});

describe('toListStatus', () => {
  test('when a load failed, then it reports the error even while another load is running', () => {
    expect(toListStatus(true, new Error('boom'))).toBe('error');
  });

  test('when nothing failed, then it is loading until the load finishes', () => {
    expect(toListStatus(true, null)).toBe('loading');
    expect(toListStatus(false, null)).toBe('ready');
  });
});

describe('useS3ListLoad', () => {
  afterEach(unmountHooks);

  test('when the credentials failed, then it reports that error and retry fetches the credentials again', async () => {
    const credentialsError = apiError({ message: 'Member does not have S3 credentials yet' });
    const state = input({ credentialsError, isLoading: true });

    const result = await render(state);
    result.retry();

    expect(result).toMatchObject({
      status: 'error',
      error: credentialsError,
      message: 'Member does not have S3 credentials yet',
    });
    expect(state.retryCredentials).toHaveBeenCalledOnce();
    expect(state.reload).not.toHaveBeenCalled();
  });

  test('when only the listing failed, then retry reloads the list without refetching the credentials', async () => {
    const listError = new Error('Access Denied');
    const state = input({ listError });

    const result = await render(state);
    result.retry();

    expect(result).toMatchObject({ status: 'error', error: listError, message: 'Access Denied' });
    expect(state.reload).toHaveBeenCalledOnce();
    expect(state.retryCredentials).not.toHaveBeenCalled();
  });

  test('when the API sent no message, then it shows the fallback instead of the generic axios text', async () => {
    expect((await render(input({ credentialsError: apiError({}) }))).message).toBe('fallback');
  });

  test('when the provider error has no message, then it shows the fallback', async () => {
    expect((await render(input({ listError: {} }))).message).toBe('fallback');
  });

  test('when nothing failed, then it follows the listing load', async () => {
    expect((await render(input({ isLoading: true }))).status).toBe('loading');
    expect((await render(input())).status).toBe('ready');
  });
});
