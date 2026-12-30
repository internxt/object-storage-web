import { screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { PartnerActions } from './PartnerActions';
import { WholesalerPartnerStatus } from '../services/wholesalers.service';
import { renderWithProviders } from '../../testing/render';

const makePartner = (status: WholesalerPartnerStatus = 'ACTIVE') => ({
  id: 'p1',
  name: 'Acme',
  email: 'acme@example.com',
  status,
});

describe('PartnerActions', () => {
  test('when the partner is active in menu variant, then Suspend and Delete are offered and confirming calls onSuspend', async () => {
    const onSuspend = vi.fn();
    const onReactivate = vi.fn();
    const { user } = renderWithProviders(
      <PartnerActions
        partner={makePartner('ACTIVE')}
        onDelete={vi.fn()}
        onDeleted={vi.fn()}
        onSuspend={onSuspend}
        onReactivate={onReactivate}
        isStatusPending={false}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Actions for partner Acme/i }));

    expect(screen.getByRole('button', { name: 'Suspend' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reactivate' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Suspend' }));
    expect(screen.getByText('Suspend partner?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Suspend' }));

    expect(onSuspend).toHaveBeenCalledWith('p1');
    expect(onReactivate).not.toHaveBeenCalled();
  });

  test('when the partner is suspended in menu variant, then Reactivate and Delete are offered and confirming calls onReactivate', async () => {
    const onSuspend = vi.fn();
    const onReactivate = vi.fn();
    const { user } = renderWithProviders(
      <PartnerActions
        partner={makePartner('SUSPENDED')}
        onDelete={vi.fn()}
        onDeleted={vi.fn()}
        onSuspend={onSuspend}
        onReactivate={onReactivate}
        isStatusPending={false}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Actions for partner Acme/i }));

    expect(screen.getByRole('button', { name: 'Reactivate' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Suspend' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reactivate' }));
    expect(screen.getByText('Reactivate partner?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reactivate' }));

    expect(onReactivate).toHaveBeenCalledWith('p1');
    expect(onSuspend).not.toHaveBeenCalled();
  });

  test('when the partner is deleted, then no actions are rendered', () => {
    const { container } = renderWithProviders(
      <PartnerActions
        partner={makePartner('DELETED')}
        onDelete={vi.fn()}
        onDeleted={vi.fn()}
        onSuspend={vi.fn()}
        onReactivate={vi.fn()}
        isStatusPending={false}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  test('when a status change is in progress in menu variant, then a spinner replaces the menu trigger', () => {
    renderWithProviders(
      <PartnerActions
        partner={makePartner('ACTIVE')}
        onDelete={vi.fn()}
        onDeleted={vi.fn()}
        onSuspend={vi.fn()}
        onReactivate={vi.fn()}
        isStatusPending
      />,
    );

    expect(screen.getByRole('status', { name: 'Suspending partner' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Actions for partner/i })).not.toBeInTheDocument();
  });

  test('when a status change is in progress in button variant, then the buttons are disabled and a spinner is shown', () => {
    renderWithProviders(
      <PartnerActions
        partner={makePartner('SUSPENDED')}
        onDelete={vi.fn()}
        onDeleted={vi.fn()}
        onSuspend={vi.fn()}
        onReactivate={vi.fn()}
        isStatusPending
        variant="button"
      />,
    );

    expect(screen.getByRole('status', { name: 'Reactivating partner' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reactivating/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();
  });
});
