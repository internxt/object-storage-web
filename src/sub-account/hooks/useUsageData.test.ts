import { act } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { useUsageData } from './useUsageData';
import subAccountAxios from '../core/sub-account-axios';
import { renderHook, settle, unmountHooks } from '../../testing/render-hook';

const usageItem = {
  startTime: '2026-12-03T00:00:00Z',
  endTime: '2026-12-04T00:00:00Z',
  activeStorage: 2,
  deletedStorage: 0,
  activeObjects: 910,
};

describe('useUsageData', () => {
  afterEach(() => {
    unmountHooks();
    vi.restoreAllMocks();
  });

  test('when the request is still pending, then it reports loading rather than an empty range', async () => {
    vi.spyOn(subAccountAxios, 'get').mockReturnValue(new Promise(() => {}));

    const result = await renderHook(() => useUsageData('sa1'));

    expect(result.current).toMatchObject({ isLoading: true, error: null, sorted: [] });
  });

  test('when the request fails, then it exposes the error and retry loads the data', async () => {
    const failure = new Error('provider down');
    const get = vi
      .spyOn(subAccountAxios, 'get')
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce({ data: [usageItem] });

    const result = await renderHook(() => useUsageData('sa1'));

    expect(result.current).toMatchObject({ isLoading: false, error: failure, sorted: [] });

    await act(async () => result.current.retry());
    await settle();

    expect(get).toHaveBeenCalledTimes(2);
    expect(result.current.error).toBeNull();
    expect(result.current.totals.objects).toBe(910);
  });
});
