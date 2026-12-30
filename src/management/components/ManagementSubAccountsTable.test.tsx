import { screen, within } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { ManagementSubAccountsTable } from './ManagementSubAccountsTable';
import { SubAccount } from '../services/management.service';
import { renderWithProviders } from '../../testing/render';

const EMAIL = 'client@example.com';

const renderRow = (status: SubAccount['status']) => {
  const account: SubAccount = {
    id: 'sub-account-1',
    name: 'sub-account-1',
    email: EMAIL,
    status,
    activeStorage: 1,
    deletedStorage: 0,
    creationDate: '2026-01-01T00:00:00.000Z',
    recordDate: '',
  };
  const { user } = renderWithProviders(
    <ManagementSubAccountsTable subAccounts={[account]} onSuspend={vi.fn()} onReactivate={vi.fn()} isLoading={false} />,
  );
  return { user, row: within(screen.getByRole('row', { name: new RegExp(EMAIL) })) };
};

describe('ManagementSubAccountsTable', () => {
  test('when a sub-account is suspended with its partner, then it shows as Suspended without actions', () => {
    const { row } = renderRow('PARTNER_SUSPENDED');

    expect(row.getByText('Suspended')).toBeInTheDocument();
    expect(row.queryByRole('button')).not.toBeInTheDocument();
  });

  test.each([
    ['PAID_ACCOUNT', 'Suspend'],
    ['SUSPENDED', 'Reactivate'],
  ] as const)('when a sub-account is %s, then its menu offers %s', async (status, action) => {
    const { user, row } = renderRow(status);

    await user.click(row.getByRole('button'));

    expect(screen.getByRole('button', { name: action })).toBeInTheDocument();
  });
});
