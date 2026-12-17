import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useSubAccountS3Client } from './useSubAccountS3Client';
import { subAccountS3CredentialsService } from '../services/sub-account-s3-credentials.service';
import { subAccountS3Session } from '../services/sub-account-s3-session';
import { subAccountAuthService } from '../services/sub-account-auth.service';
import { fakeJwtExpiringIn } from '../../testing/fake-jwt';

const credentials = {
  accessKeyId: 'AKIA',
  secretAccessKey: 'secret',
  endpoint: 'https://s3.example.com',
  region: 'us-east-1',
};

describe('useSubAccountS3Client', () => {
  beforeEach(() => {
    subAccountAuthService.setToken(fakeJwtExpiringIn(3600));
  });

  afterEach(() => {
    subAccountS3Session.clear();
    vi.restoreAllMocks();
  });

  test('when the credentials are already cached, then the client is ready on the first render without a refetch', async () => {
    const getCredentials = vi
      .spyOn(subAccountS3CredentialsService, 'getCredentials')
      .mockResolvedValue(credentials as Awaited<ReturnType<typeof subAccountS3CredentialsService.getCredentials>>);
    await subAccountS3Session.loadCredentials('sa1', 'm1');

    const renders: boolean[] = [];
    const { result } = renderHook(() => {
      const state = useSubAccountS3Client('sa1', 'm1');
      renders.push(state.isLoading);
      return state;
    });

    expect(renders[0]).toBe(false);
    expect(getCredentials).toHaveBeenCalledTimes(1);
    expect(result.current.client).not.toBeNull();
  });

  test('when two pages mount in turn, then they share the same client', async () => {
    vi.spyOn(subAccountS3CredentialsService, 'getCredentials').mockResolvedValue(
      credentials as Awaited<ReturnType<typeof subAccountS3CredentialsService.getCredentials>>,
    );

    const first = renderHook(() => useSubAccountS3Client('sa1', 'm1'));
    await waitFor(() => expect(first.result.current.client).not.toBeNull());
    const firstClient = first.result.current.client;
    first.unmount();
    const second = renderHook(() => useSubAccountS3Client('sa1', 'm1'));

    await waitFor(() => expect(second.result.current.client).toBe(firstClient));
  });

  test('when fetching the credentials fails, then retry fetches them again and builds the client', async () => {
    const failure = new Error('forbidden');
    const getCredentials = vi
      .spyOn(subAccountS3CredentialsService, 'getCredentials')
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce(credentials as Awaited<ReturnType<typeof subAccountS3CredentialsService.getCredentials>>);

    const { result } = renderHook(() => useSubAccountS3Client('sa1', 'm1'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current).toMatchObject({ client: null, error: failure });

    act(() => result.current.retry());
    await waitFor(() => expect(result.current.client).not.toBeNull());

    expect(getCredentials).toHaveBeenCalledTimes(2);
    expect(result.current.error).toBeNull();
  });
});
