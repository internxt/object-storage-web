import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { useSubAccountS3Client } from './useSubAccountS3Client';
import { subAccountS3CredentialsService } from '../services/sub-account-s3-credentials.service';

const credentials = {
  accessKeyId: 'AKIA',
  secretAccessKey: 'secret',
  endpoint: 'https://s3.example.com',
  region: 'us-east-1',
};

describe('useSubAccountS3Client', () => {
  afterEach(() => {
    vi.restoreAllMocks();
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
    expect(result.current.client).not.toBeNull();
  });
});
