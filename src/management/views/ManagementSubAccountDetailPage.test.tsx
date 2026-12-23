import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ManagementSubAccountDetailPage } from './ManagementSubAccountDetailPage';
import { managementService, SubAccountDetail } from '../services/management.service';
import { renderWithProviders } from '../../testing/render';

const account: SubAccountDetail = {
  id: 'account-id',
  contactEmail: 'client@acme.test',
  status: 'ACTIVE',
  creationDate: '2026-12-01',
  activeStorage: 0,
  deletedStorage: 0,
  trialQuota: null,
  trialExpiration: null,
  newConsoleMigrationEligible: true,
};

const openAccountDetails = async (isSales: boolean) => {
  const { user } = renderWithProviders(<ManagementSubAccountDetailPage />, {
    route: '/management/accounts/account-id',
    path: '/management/accounts/:id',
    management: { isSales },
  });
  await user.click(await screen.findByRole('tab', { name: 'Account Details' }));
};

describe('ManagementSubAccountDetailPage', () => {
  beforeEach(() => {
    vi.spyOn(managementService, 'getSubAccountById').mockResolvedValue(account);
    vi.spyOn(managementService, 'getSubAccountUsages').mockResolvedValue({ items: [], totalItems: 0 });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('when the member is staff, then they can migrate the account', async () => {
    await openAccountDetails(false);

    expect(screen.getByRole('button', { name: 'Migrate to new console' })).toBeInTheDocument();
  });

  test('when the member is sales, then the migration is not offered', async () => {
    await openAccountDetails(true);

    expect(screen.queryByRole('button', { name: 'Migrate to new console' })).not.toBeInTheDocument();
  });
});
