import { describe, vi } from 'vitest';
import { PartnersSubAccountsPage } from './PartnersSubAccountsPage';
import { partnersService } from '../services/partners.service';
import { describeSubAccountsListRequestsContract } from '../../testing/sub-accounts-list-requests-contract';

describe('PartnersSubAccountsPage', () => {
  describeSubAccountsListRequestsContract({
    page: <PartnersSubAccountsPage />,
    providers: { partners: { isAuthenticated: true } },
    stubServices: (listResponse) => {
      vi.spyOn(partnersService, 'getUsageSummary').mockResolvedValue({
        totalSubAccounts: listResponse.total,
        activeStorageTb: 0,
        deletedStorageTb: 0,
      });
      return vi.spyOn(partnersService, 'getSubAccounts').mockResolvedValue(listResponse);
    },
    searchPlaceholder: 'Search by name or email…',
    searchParam: 'search',
  });
});
