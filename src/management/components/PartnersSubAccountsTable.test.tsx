import { screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { PartnersSubAccountsTable } from './PartnersSubAccountsTable';
import { SubAccount } from '../services/management.service';
import { renderWithProviders } from '../../testing/render';

const subAccount: SubAccount = {
  id: 'sa-1',
  name: 'Acme',
  email: 'acme@example.com',
  activeStorage: 1,
  deletedStorage: 0,
  creationDate: '2026-01-01T00:00:00Z',
  status: 'PAID_ACCOUNT',
  recordDate: '2026-12-01T00:00:00Z',
};

const setup = (props: { readOnly?: boolean; suspendOnly?: boolean } = {}) => {
  const onSuspend = vi.fn();
  const rendered = renderWithProviders(
    <PartnersSubAccountsTable
      subAccounts={[subAccount]}
      onSuspend={onSuspend}
      onReactivate={vi.fn()}
      onDelete={vi.fn()}
      onDeleted={vi.fn()}
      onChangePassword={vi.fn()}
      onRename={vi.fn()}
      isLoading={false}
      {...props}
    />,
  );
  return { ...rendered, onSuspend };
};

const openActionsMenu = async (user: ReturnType<typeof setup>['user']) => {
  const buttons = screen.getAllByRole('button');
  await user.click(buttons[buttons.length - 1]);
};

describe('PartnersSubAccountsTable', () => {
  test('when the table is not restricted, then the actions menu offers every action', async () => {
    const { user } = setup();

    await openActionsMenu(user);

    expect(screen.getByText('Edit name')).toBeInTheDocument();
    expect(screen.getByText('Change password')).toBeInTheDocument();
    expect(screen.getByText('Suspend')).toBeInTheDocument();
    expect(screen.getByText('Delete')).toBeInTheDocument();
  });

  test('when the table is suspend only, then the actions menu only offers suspend and reactivate', async () => {
    const { user } = setup({ suspendOnly: true });

    await openActionsMenu(user);

    expect(screen.getByText('Suspend')).toBeInTheDocument();
    expect(screen.queryByText('Edit name')).not.toBeInTheDocument();
    expect(screen.queryByText('Change password')).not.toBeInTheDocument();
    expect(screen.queryByText('Delete')).not.toBeInTheDocument();
  });

  test('when the table is read only, then there is no actions menu', () => {
    setup({ readOnly: true });

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
