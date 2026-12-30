import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { loadWholesalerPartner, useWholesalerPartner } from './useWholesalerPartner';
import wholesalersAxios from '../core/wholesalers-axios';
import { mockAdapter, MockResult } from '../../testing/mock-axios-adapter';
import {
  wholesalersService,
  WholesalerPartnerDetail,
  WholesalerPartnerUsageSummary,
} from '../services/wholesalers.service';
import notificationsService from '../../services/notifications.service';

const partner: WholesalerPartnerDetail = {
  id: 'p1',
  name: 'Acme',
  email: 'a@acme.com',
  status: 'ACTIVE',
  createdAt: '2026-01-01',
};
const usage = { totalSubAccounts: 2, activeStorageTb: 1, deletedStorageTb: 0 };

function respond(routes: { partner?: MockResult; usage?: MockResult }): string[] {
  const seen: string[] = [];
  wholesalersAxios.defaults.adapter = mockAdapter((config) => {
    seen.push(config.url ?? '');
    if (config.url?.endsWith('/usages/summary')) return routes.usage ?? { status: 200, data: usage };
    return routes.partner ?? { status: 200, data: partner };
  });
  return seen;
}

describe('loadWholesalerPartner', () => {
  test('when a partner is loaded, then it fetches the partner and its usage', async () => {
    const seen = respond({});

    const result = await loadWholesalerPartner('p1');

    expect(seen).toEqual(['/wholesalers/partners/p1', '/wholesalers/partners/p1/usages/summary']);
    expect(result).toEqual({ kind: 'loaded', partner, usage });
  });

  test('when the partner is deleted, then it is loaded with its deleted status', async () => {
    const deleted = { ...partner, status: 'DELETED' };
    respond({ partner: { status: 200, data: deleted } });

    const result = await loadWholesalerPartner('p1');

    expect(result).toEqual({ kind: 'loaded', partner: deleted, usage });
  });

  test.each([
    [400, 'a malformed id'],
    [403, 'a partner of another wholesaler'],
    [404, 'a missing partner'],
  ])('when the partner request answers %i (%s), then it is not found', async (status) => {
    respond({ partner: { status }, usage: { status: 500 } });

    const result = await loadWholesalerPartner('p1');

    expect(result).toEqual({ kind: 'notFound' });
  });

  test('when the partner request fails otherwise, then it returns the server message', async () => {
    respond({ partner: { status: 500, data: { message: 'Database unavailable' } } });

    const result = await loadWholesalerPartner('p1');

    expect(result).toEqual({ kind: 'error', message: 'Database unavailable' });
  });

  test('when only the usage request fails, then the partner is loaded with a usage error', async () => {
    respond({ usage: { status: 500, data: { message: 'Provider error' } } });

    const result = await loadWholesalerPartner('p1');

    expect(result).toEqual({ kind: 'loaded', partner, usage: null, usageError: 'Provider error' });
  });
});

describe('useWholesalerPartner', () => {
  beforeEach(() => {
    vi.spyOn(wholesalersService, 'getPartnerUsageSummary').mockResolvedValue(usage);
    vi.spyOn(notificationsService, 'success').mockImplementation(() => '');
    vi.spyOn(notificationsService, 'error').mockImplementation(() => '');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('when a rename finishes after a suspension, then the partner stays Suspended with its new name', async () => {
    let finishRename!: () => void;
    const saved = { ...partner };
    vi.spyOn(wholesalersService, 'getPartner').mockImplementation(async () => ({ ...saved }));
    vi.spyOn(wholesalersService, 'suspendPartner').mockImplementation(async () => {
      saved.status = 'SUSPENDED';
    });
    vi.spyOn(wholesalersService, 'updatePartnerName').mockReturnValue(
      new Promise<void>((resolve) => {
        finishRename = () => {
          saved.name = 'Renamed';
          resolve();
        };
      }),
    );
    const { result } = renderHook(() => useWholesalerPartner('p1'));
    await waitFor(() => expect(result.current.partner?.status).toBe('ACTIVE'));

    let renaming!: Promise<void>;
    act(() => {
      renaming = result.current.rename('Renamed');
    });
    await act(() => result.current.suspend('p1'));
    const statuses: (string | undefined)[] = [];
    await act(async () => {
      finishRename();
      await renaming;
      statuses.push(result.current.partner?.status);
    });

    expect(statuses).toEqual(['SUSPENDED']);
    expect(result.current.partner).toMatchObject({ status: 'SUSPENDED', name: 'Renamed' });
  });

  test('when the reload after a failed suspension answers after a successful retry, then the partner stays Suspended', async () => {
    let finishStaleReload!: (value: WholesalerPartnerUsageSummary) => void;
    vi.spyOn(wholesalersService, 'getPartner')
      .mockResolvedValueOnce(partner)
      .mockResolvedValueOnce(partner)
      .mockResolvedValue({ ...partner, status: 'SUSPENDED' });
    vi.spyOn(wholesalersService, 'getPartnerUsageSummary')
      .mockResolvedValueOnce(usage)
      .mockReturnValueOnce(
        new Promise((resolve) => {
          finishStaleReload = resolve;
        }),
      )
      .mockResolvedValue(usage);
    vi.spyOn(wholesalersService, 'suspendPartner')
      .mockRejectedValueOnce(new Error('Temporary failure'))
      .mockResolvedValueOnce(undefined);
    const { result } = renderHook(() => useWholesalerPartner('p1'));
    await waitFor(() => expect(result.current.partner?.status).toBe('ACTIVE'));

    await act(() => result.current.suspend('p1'));
    await act(() => result.current.suspend('p1'));
    await act(async () => finishStaleReload(usage));

    expect(result.current.partner?.status).toBe('SUSPENDED');
  });
});
