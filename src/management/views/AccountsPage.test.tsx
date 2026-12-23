import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { AccountsPage } from './AccountsPage';
import { managementService } from '../services/management.service';
import { renderWithProviders } from '../../testing/render';
import { describeSubAccountsListRequestsContract } from '../../testing/sub-accounts-list-requests-contract';

const emptySummary = {
  usedBillableStorageTb: 0,
  totalReservedCapacityTB: 0,
  remainingCapacityTB: 0,
  momGrowthPercent: null,
};

describe('AccountsPage', () => {
  describeSubAccountsListRequestsContract({
    page: <AccountsPage />,
    providers: { management: {} },
    stubServices: (listResponse) => {
      vi.spyOn(managementService, 'getUsagesSummary').mockResolvedValue(emptySummary);
      return vi.spyOn(managementService, 'getSubAccounts').mockResolvedValue(listResponse);
    },
    searchPlaceholder: 'Search accounts…',
    searchParam: 'name',
  });

  describe('growth metric', () => {
    beforeEach(() => {
      vi.spyOn(managementService, 'getUsagesSummary').mockResolvedValue(emptySummary);
      vi.spyOn(managementService, 'getSubAccounts').mockResolvedValue({ subAccounts: [], total: 0 });
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    test('when the member is staff, then the growth is shown', async () => {
      renderWithProviders(<AccountsPage />, { management: {} });

      expect(await screen.findByText('MoM Growth')).toBeInTheDocument();
    });

    test('when the member is sales, then the growth is hidden', async () => {
      renderWithProviders(<AccountsPage />, { management: { isSales: true } });

      expect(await screen.findByText('Total Used Space')).toBeInTheDocument();
      expect(screen.queryByText('MoM Growth')).not.toBeInTheDocument();
    });
  });
});
