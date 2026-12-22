import { act, renderHook, waitFor } from '@testing-library/react';
import { AxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useMemberAccessKeys } from './useMemberAccessKeys';
import subAccountAxios from '../core/sub-account-axios';
import { MemberAccessKey } from '../services/sub-account-s3-credentials.service';
import notificationsService from '../../services/notifications.service';
import { MockResult, mockAdapter } from '../../testing/mock-axios-adapter';

const KEYS_URL = '/sub-accounts/e1/members/m1/access-keys';

const accessKey = (accessKeyId: string, primary = false): MemberAccessKey => ({
  accessKeyId,
  secretAccessKey: `${accessKeyId}-secret`,
  createdAt: '2026-12-01T00:00:00.000Z',
  primary,
});

function serve(respond: (config: AxiosRequestConfig) => MockResult | undefined, keys: MemberAccessKey[]) {
  const requests: AxiosRequestConfig[] = [];
  subAccountAxios.defaults.adapter = mockAdapter((config) => {
    requests.push(config);
    return respond(config) ?? { status: 200, data: keys };
  });
  return requests;
}

const listRequests = (requests: AxiosRequestConfig[]) =>
  requests.filter((config) => config.method === 'get' && config.url === KEYS_URL);

async function renderLoaded() {
  const hook = renderHook(() => useMemberAccessKeys('e1', 'm1'));
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  return hook;
}

describe('useMemberAccessKeys', () => {
  beforeEach(() => {
    vi.spyOn(notificationsService, 'success').mockImplementation(() => {});
    vi.spyOn(notificationsService, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('when rendered, then the member keys are loaded', async () => {
    serve(() => undefined, [accessKey('AK1', true)]);

    const { result } = await renderLoaded();

    expect(result.current.accessKeys).toEqual([accessKey('AK1', true)]);
    expect(result.current.canGenerate).toBe(true);
  });

  test('when the member already has two keys, then another one cannot be generated', async () => {
    serve(() => undefined, [accessKey('AK1', true), accessKey('AK2')]);

    const { result } = await renderLoaded();

    expect(result.current.canGenerate).toBe(false);
  });

  test('when loading the keys fails, then an error is shown', async () => {
    serve(() => ({ status: 500 }), []);

    await renderLoaded();

    expect(notificationsService.error).toHaveBeenCalledWith({ text: 'settings.accessKeys.loadFailed' });
  });

  test('when generating hits the key limit, then the limit message is shown', async () => {
    serve((config) => (config.method === 'post' ? { status: 409 } : undefined), [accessKey('AK1', true)]);
    const { result } = await renderLoaded();

    await act(() => result.current.generate());

    expect(notificationsService.error).toHaveBeenCalledWith({ text: 'settings.accessKeys.generateLimitReached' });
  });

  test('when the keys are regenerated, then it succeeds and the keys are loaded again', async () => {
    const requests = serve(() => undefined, [accessKey('AK1', true)]);
    const { result } = await renderLoaded();

    let succeeded = false;
    await act(async () => {
      succeeded = await result.current.regenerate();
    });

    expect(succeeded).toBe(true);
    expect(requests.some((config) => config.url === '/sub-accounts/e1/members/m1/regenerate-keys')).toBe(true);
    expect(listRequests(requests)).toHaveLength(2);
  });

  test('when deleting a key fails, then it reports the failure and keeps the keys', async () => {
    const keys = [accessKey('AK1', true), accessKey('AK2')];
    serve((config) => (config.method === 'delete' ? { status: 500 } : undefined), keys);
    const { result } = await renderLoaded();

    let succeeded = true;
    await act(async () => {
      succeeded = await result.current.remove('AK2');
    });

    expect(succeeded).toBe(false);
    expect(notificationsService.error).toHaveBeenCalledWith({ text: 'settings.accessKeys.deleteFailed' });
    expect(result.current.accessKeys).toEqual(keys);
  });
});
