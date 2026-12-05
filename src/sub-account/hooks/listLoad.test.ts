import { renderHook } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { useS3ListLoad, toListStatus } from './listLoad';
import { apiError } from '../../testing/api-error';

const render = (state: ReturnType<typeof input>) => renderHook(() => useS3ListLoad(state)).result.current;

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
  test('when the credentials failed, then it reports that error and retry fetches the credentials again', () => {
    const credentialsError = apiError(403, { message: 'Member does not have S3 credentials yet' });
    const state = input({ credentialsError, isLoading: true });

    const result = render(state);
    result.retry();

    expect(result).toMatchObject({
      status: 'error',
      error: credentialsError,
      message: 'Member does not have S3 credentials yet',
    });
    expect(state.retryCredentials).toHaveBeenCalledOnce();
    expect(state.reload).not.toHaveBeenCalled();
  });

  test('when only the listing failed, then retry reloads the list without refetching the credentials', () => {
    const listError = new Error('Access Denied');
    const state = input({ listError });

    const result = render(state);
    result.retry();

    expect(result).toMatchObject({ status: 'error', error: listError, message: 'Access Denied' });
    expect(state.reload).toHaveBeenCalledOnce();
    expect(state.retryCredentials).not.toHaveBeenCalled();
  });

  test('when the API sent no message, then it shows the fallback instead of the generic axios text', () => {
    expect(render(input({ credentialsError: apiError(403) })).message).toBe('fallback');
  });

  test('when the provider error has no message, then it shows the fallback', () => {
    expect(render(input({ listError: {} })).message).toBe('fallback');
  });

  test('when nothing failed, then it follows the listing load', () => {
    expect(render(input({ isLoading: true })).status).toBe('loading');
    expect(render(input()).status).toBe('ready');
  });
});
