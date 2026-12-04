import { act, renderHook } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { useObjectPagination } from './useObjectPagination';

type Pagination = { current: ReturnType<typeof useObjectPagination> };

const marker = (token: string) => ({
  continuationToken: `ct-${token}`,
  keyMarker: `km-${token}`,
  versionIdMarker: `vm-${token}`,
});

const recordTruncated = (result: Pagination, token: string) =>
  act(() => result.current.recordPage({ isTruncated: true, ...marker(token) }));

function advance(result: Pagination, token: string) {
  recordTruncated(result, token);
  act(() => result.current.goToNextPage());
}

const renderPagination = () => renderHook(() => useObjectPagination()).result;

describe('useObjectPagination', () => {
  test('when first rendered, then it is on page 1 with no previous or next page and an empty marker', () => {
    const result = renderPagination();

    expect(result.current.state).toEqual({
      pageNumber: 1,
      pageSize: 100,
      hasPrevPage: false,
      hasNextPage: false,
      pageMarker: {},
    });
  });

  test('when a truncated page is recorded, then next is enabled and moving there carries all three markers', () => {
    const result = renderPagination();

    recordTruncated(result, '2');
    expect(result.current.state.hasNextPage).toBe(true);

    act(() => result.current.goToNextPage());

    expect(result.current.state).toMatchObject({ pageNumber: 2, hasPrevPage: true, pageMarker: marker('2') });
  });

  test('when a page that is not truncated is recorded, then next stays disabled and does nothing', () => {
    const result = renderPagination();

    act(() => result.current.recordPage({ isTruncated: false, continuationToken: 'ignored' }));
    act(() => result.current.goToNextPage());

    expect(result.current.state).toMatchObject({ pageNumber: 1, hasNextPage: false, pageMarker: {} });
  });

  test('when the marker for the following page is unknown, then next does nothing', () => {
    const result = renderPagination();

    act(() => result.current.goToNextPage());

    expect(result.current.state.pageNumber).toBe(1);
  });

  test('when the same page is recorded twice, then the marker is not duplicated', () => {
    const result = renderPagination();

    recordTruncated(result, '2');
    advance(result, '2-again');
    act(() => result.current.goToNextPage());

    expect(result.current.state).toMatchObject({ pageNumber: 2, pageMarker: marker('2') });
  });

  test('when going back, then it returns to the earlier marker and stops at page 1', () => {
    const result = renderPagination();
    advance(result, '2');
    advance(result, '3');
    expect(result.current.state).toMatchObject({ pageNumber: 3, pageMarker: marker('3') });

    act(() => result.current.goToPrevPage());
    expect(result.current.state).toMatchObject({ pageNumber: 2, pageMarker: marker('2') });

    act(() => result.current.goToPrevPage());
    act(() => result.current.goToPrevPage());
    expect(result.current.state).toMatchObject({ pageNumber: 1, hasPrevPage: false, pageMarker: {} });
  });

  test('when going back and then forward again, then the already-known marker is reused', () => {
    const result = renderPagination();
    advance(result, '2');
    act(() => result.current.goToPrevPage());

    act(() => result.current.goToNextPage());

    expect(result.current.state).toMatchObject({ pageNumber: 2, pageMarker: marker('2') });
  });

  test('when the page size changes, then it goes back to page 1 and forgets the markers', () => {
    const result = renderPagination();
    advance(result, '2');

    act(() => result.current.setPageSize(50));

    expect(result.current.state).toMatchObject({ pageNumber: 1, pageSize: 50, hasPrevPage: false, pageMarker: {} });
    act(() => result.current.goToNextPage());
    expect(result.current.state.pageNumber).toBe(1);
  });

  test('when reset, then it goes back to page 1 with next disabled and keeps the page size', () => {
    const result = renderPagination();
    act(() => result.current.setPageSize(25));
    advance(result, '2');

    act(() => result.current.reset());

    expect(result.current.state).toEqual({
      pageNumber: 1,
      pageSize: 25,
      hasPrevPage: false,
      hasNextPage: false,
      pageMarker: {},
    });
  });
});
