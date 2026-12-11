import { act, renderHook, waitFor } from '@testing-library/react';
import { AxiosRequestConfig } from 'axios';
import dayjs from 'dayjs';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useUsageData } from './useUsageData';
import subAccountAxios from '../core/sub-account-axios';
import { mockAdapter } from '../../testing/mock-axios-adapter';

const TODAY = '2026-06-15';

interface UsageRow {
  startTime: string;
  endTime: string;
  activeStorage: number;
  deletedStorage: number;
  activeObjects: number;
}

const row = (date: string, activeStorage = 1, deletedStorage = 0, activeObjects = 1): UsageRow => ({
  startTime: `${date}T00:00:00.000Z`,
  endTime: `${date}T23:59:59.999Z`,
  activeStorage,
  deletedStorage,
  activeObjects,
});

const daysOfRows = (count: number, lastDay = TODAY): UsageRow[] =>
  Array.from({ length: count }, (_, i) =>
    row(
      dayjs(lastDay)
        .subtract(count - 1 - i, 'day')
        .format('YYYY-MM-DD'),
      i + 1,
    ),
  );

function serveUsage(rows: UsageRow[] = []) {
  const requests: AxiosRequestConfig[] = [];
  subAccountAxios.defaults.adapter = mockAdapter((config) => {
    requests.push(config);
    return { status: 200, data: rows };
  });
  return requests;
}

function renderUsage(entityId: string | null = 'e1') {
  return renderHook((props: { entityId: string | null }) => useUsageData(props.entityId), {
    initialProps: { entityId },
  });
}

async function renderWithDays(count: number) {
  serveUsage(daysOfRows(count));
  const hook = renderUsage('e1');
  await waitFor(() => expect(hook.result.current.sorted).toHaveLength(count));
  return hook;
}

describe('useUsageData', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 5, 15, 12));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('when first rendered, then the range is the last 30 days', () => {
    serveUsage();

    const { result } = renderUsage(null);

    expect(result.current).toMatchObject({ fromDate: '2026-05-16', toDate: TODAY });
  });

  test('when there is no entity, then it does not request anything', () => {
    const requests = serveUsage();

    const { result } = renderUsage(null);

    expect(requests).toHaveLength(0);
    expect(result.current).toMatchObject({ isLoading: false, sorted: [], paged: [] });
  });

  test('when there is an entity, then it requests the whole range in one page sized to the days in it', async () => {
    const requests = serveUsage();

    const { result } = renderUsage('e1');
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(requests).toHaveLength(1);
    expect(requests[0].url).toBe('/sub-accounts/e1/usages');
    expect(requests[0].params).toEqual({ from: '2026-05-16', to: TODAY, page: 0, perPage: 31 });
  });

  test('when the range changes, then it requests again with the matching number of days', async () => {
    const requests = serveUsage();
    const { result } = renderUsage('e1');
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.handleFromChange('2026-06-10'));
    await waitFor(() => expect(requests).toHaveLength(2));

    expect(requests[1].params).toEqual({ from: '2026-06-10', to: TODAY, page: 0, perPage: 6 });
  });

  test('when the data arrives, then TB becomes bytes, rows are newest first and totals come from the newest row', async () => {
    serveUsage([row('2026-06-13', 1.5, 0.25, 10), row('2026-06-15', 2, 0.5, 30), row('2026-06-14', 1, 0, 20)]);

    const { result } = renderUsage('e1');
    await waitFor(() => expect(result.current.sorted).toHaveLength(3));

    expect(result.current.sorted).toEqual([
      { date: '2026-06-15', active: 2e12, deleted: 0.5e12, objects: 30 },
      { date: '2026-06-14', active: 1e12, deleted: 0, objects: 20 },
      { date: '2026-06-13', active: 1.5e12, deleted: 0.25e12, objects: 10 },
    ]);
    expect(result.current.totals).toEqual({ active: 2e12, deleted: 0.5e12, objects: 30 });
  });

  test('when there are no rows, then the totals are zero', async () => {
    serveUsage([]);

    const { result } = renderUsage('e1');
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.totals).toEqual({ active: 0, deleted: 0, objects: 0 });
  });

  test('when there are more rows than a page, then it pages 25 at a time, newest first', async () => {
    const { result } = await renderWithDays(31);

    expect(result.current).toMatchObject({ pageNumber: 1, pageSize: 25 });
    expect(result.current.paged).toHaveLength(25);
    expect(result.current.paged[0].date).toBe(TODAY);

    act(() => result.current.goToNextPage());

    expect(result.current.pageNumber).toBe(2);
    expect(result.current.paged.map((r) => r.date)).toEqual([
      '2026-05-21',
      '2026-05-20',
      '2026-05-19',
      '2026-05-18',
      '2026-05-17',
      '2026-05-16',
    ]);
  });

  test('when going back from page 1, then it stays on page 1', async () => {
    const { result } = await renderWithDays(31);

    act(() => result.current.goToPrevPage());

    expect(result.current.pageNumber).toBe(1);
  });

  test('when the page size changes, then it goes back to page 1', async () => {
    const { result } = await renderWithDays(31);
    act(() => result.current.goToNextPage());

    act(() => result.current.setPageSize(50));

    expect(result.current).toMatchObject({ pageNumber: 1, pageSize: 50 });
    expect(result.current.paged).toHaveLength(31);
  });

  test('when the date range changes, then it goes back to page 1', async () => {
    const { result } = await renderWithDays(31);
    act(() => result.current.goToNextPage());

    act(() => result.current.handleToChange('2026-06-14'));

    expect(result.current.pageNumber).toBe(1);
  });

  describe('keeping the range within 3 months', () => {
    test.each([
      {
        when: '"from" moves more than 3 months before "to"',
        then: '"to" is pulled back to 3 months after it',
        field: 'from' as const,
        value: '2026-01-10',
        expected: { fromDate: '2026-01-10', toDate: '2026-04-10' },
      },
      {
        when: '"from" moves after "to"',
        then: '"to" moves to the same day',
        field: 'from' as const,
        value: '2026-06-20',
        expected: { fromDate: '2026-06-20', toDate: '2026-06-20' },
      },
      {
        when: '"from" moves within 3 months of "to"',
        then: '"to" is left alone',
        field: 'from' as const,
        value: '2026-04-01',
        expected: { fromDate: '2026-04-01', toDate: TODAY },
      },
      {
        when: '"to" moves more than 3 months after "from"',
        then: '"from" is pulled forward to 3 months before it',
        field: 'to' as const,
        value: '2026-10-01',
        expected: { fromDate: '2026-07-01', toDate: '2026-10-01' },
      },
      {
        when: '"to" moves before "from"',
        then: '"from" moves to the same day',
        field: 'to' as const,
        value: '2026-05-01',
        expected: { fromDate: '2026-05-01', toDate: '2026-05-01' },
      },
    ])('when $when, then $then', ({ field, value, expected }) => {
      serveUsage();
      const { result } = renderUsage(null);

      act(() => (field === 'from' ? result.current.handleFromChange(value) : result.current.handleToChange(value)));

      expect(result.current).toMatchObject(expected);
    });
  });

  test('when the entity changes before a slow response arrives, then the stale response is ignored', async () => {
    let releaseFirst!: () => void;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    const respond = mockAdapter((config) => ({
      status: 200,
      data: config.url === '/sub-accounts/old/usages' ? [row('2026-06-01', 9)] : [row('2026-06-15', 1)],
    }));
    subAccountAxios.defaults.adapter = async (config) => {
      if (config.url === '/sub-accounts/old/usages') await firstGate;
      return respond(config);
    };

    const { result, rerender } = renderUsage('old');
    rerender({ entityId: 'new' });
    await waitFor(() => expect(result.current.sorted).toHaveLength(1));

    await act(async () => {
      releaseFirst();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(result.current.sorted).toEqual([{ date: TODAY, active: 1e12, deleted: 0, objects: 1 }]);
    expect(result.current.isLoading).toBe(false);
  });

  test('when the request is still pending, then it reports loading rather than an empty range', () => {
    subAccountAxios.defaults.adapter = () => new Promise(() => {});

    const { result } = renderUsage('e1');

    expect(result.current).toMatchObject({ isLoading: true, error: null, sorted: [] });
  });

  test('when the request fails, then it exposes the error and retry loads the data', async () => {
    let fail = true;
    const requests: AxiosRequestConfig[] = [];
    subAccountAxios.defaults.adapter = mockAdapter((config) => {
      requests.push(config);
      return fail
        ? { status: 503, data: { message: 'provider down' } }
        : { status: 200, data: [row(TODAY, 2, 0, 910)] };
    });

    const { result } = renderUsage('e1');
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.error).toBeTruthy();
    expect(result.current.sorted).toEqual([]);

    fail = false;
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.totals.objects).toBe(910));

    expect(requests).toHaveLength(2);
    expect(result.current.error).toBeNull();
  });
});
