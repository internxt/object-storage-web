import { ReactElement } from 'react';
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi, Mock } from 'vitest';
import { renderWithProviders, ProvidersOptions } from './render';

const PER_PAGE = 20;
const PAST_DEBOUNCE_MS = 400;

export interface SubAccountsListRequestsSpec {
  page: ReactElement;
  providers?: ProvidersOptions;
  stubServices: (listResponse: { subAccounts: never[]; total: number }) => Mock;
  searchPlaceholder: string;
  searchParam: 'search' | 'name';
}

const pastDebounce = () => new Promise((resolve) => setTimeout(resolve, PAST_DEBOUNCE_MS));

export function describeSubAccountsListRequestsContract(spec: SubAccountsListRequestsSpec) {
  let getSubAccounts: Mock;
  const listRequests = () =>
    getSubAccounts.mock.calls.map(([params]) => params).filter((params) => params.perPage === PER_PAGE);

  beforeEach(() => {
    getSubAccounts = spec.stubServices({ subAccounts: [], total: PER_PAGE * 3 });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const renderPage = () => renderWithProviders(spec.page, spec.providers);

  test('when mounted, then it requests the first page of the list exactly once', async () => {
    renderPage();
    await pastDebounce();

    expect(listRequests()).toEqual([expect.objectContaining({ page: 0, sortBy: 'activeStorage', sortOrder: 'desc' })]);
  });

  test('when a search is typed on a later page, then it requests the first page with the search once, after the debounce', async () => {
    const { user } = renderPage();
    await user.click(await screen.findByRole('button', { name: /next/i }));
    await waitFor(() => expect(listRequests()).toHaveLength(2));

    await user.type(screen.getByPlaceholderText(spec.searchPlaceholder), 'acme');
    expect(listRequests()).toHaveLength(2);
    await pastDebounce();

    expect(listRequests()).toHaveLength(3);
    expect(listRequests()[2]).toMatchObject({ page: 0, [spec.searchParam]: 'acme' });
  });
}
