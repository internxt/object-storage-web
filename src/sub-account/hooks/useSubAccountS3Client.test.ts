import { act } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { useSubAccountS3Client } from './useSubAccountS3Client';
import { subAccountS3CredentialsService } from '../services/sub-account-s3-credentials.service';
import { renderHook, settle, unmountHooks } from '../../testing/render-hook';

const credentials = {
  accessKeyId: 'AKIA',
  secretAccessKey: 'secret',
  endpoint: 'https://s3.example.com',
  region: 'us-east-1',
};

describe('useSubAccountS3Client', () => {
  afterEach(() => {
    unmountHooks();
    vi.restoreAllMocks();
  });

  test('when fetching the credentials fails, then retry fetches them again and builds the client', async () => {
    const failure = new Error('forbidden');
    const getCredentials = vi
      .spyOn(subAccountS3CredentialsService, 'getCredentials')
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce(credentials as Awaited<ReturnType<typeof subAccountS3CredentialsService.getCredentials>>);

    const result = await renderHook(() => useSubAccountS3Client('sa1', 'm1'));

    expect(result.current).toMatchObject({ client: null, isLoading: false, error: failure });

    await act(async () => result.current.retry());
    await settle();

    expect(getCredentials).toHaveBeenCalledTimes(2);
    expect(result.current.error).toBeNull();
    expect(result.current.client).not.toBeNull();
  });
});
