import { describe, vi } from 'vitest';
import { AccountsPage } from './AccountsPage';
import { managementService } from '../services/management.service';
import { describeSubAccountsListRequestsContract } from '../../testing/sub-accounts-list-requests-contract';

describe('AccountsPage', () => {
  describeSubAccountsListRequestsContract({
    page: <AccountsPage />,
    stubServices: (listResponse) => {
      vi.spyOn(managementService, 'getUsagesSummary').mockResolvedValue({
        usedBillableStorageTb: 0,
        totalReservedCapacityTB: 0,
        remainingCapacityTB: 0,
        momGrowthPercent: null,
      });
      return vi.spyOn(managementService, 'getSubAccounts').mockResolvedValue(listResponse);
    },
    searchPlaceholder: 'Search accounts…',
    searchParam: 'name',
  });
});
