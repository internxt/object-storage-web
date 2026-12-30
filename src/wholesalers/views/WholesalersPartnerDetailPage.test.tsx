import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { WholesalersPartnerDetailPage } from './WholesalersPartnerDetailPage';
import { wholesalersService, WholesalerPartnerDetail } from '../services/wholesalers.service';
import notificationsService from '../../services/notifications.service';
import { renderWithProviders } from '../../testing/render';
import { apiError } from '../../testing/api-error';

const makePartner = (status: WholesalerPartnerDetail['status'] = 'ACTIVE'): WholesalerPartnerDetail => ({
  id: 'p1',
  name: 'Acme',
  email: 'acme@example.com',
  status,
  createdAt: '2026-01-01T00:00:00.000Z',
});

const renderDetailPage = (isViewer = false) =>
  renderWithProviders(<WholesalersPartnerDetailPage />, {
    path: '/wholesalers/partners/:id',
    route: '/wholesalers/partners/p1',
    routes: { '/wholesalers/partners': <p>partners list</p> },
    wholesalers: { isAuthenticated: true, isViewer },
  });

describe('WholesalersPartnerDetailPage', () => {
  beforeEach(() => {
    vi.spyOn(wholesalersService, 'getPartner').mockResolvedValue(makePartner('ACTIVE'));
    vi.spyOn(wholesalersService, 'getPartnerUsageSummary').mockResolvedValue({
      totalSubAccounts: 3,
      activeStorageTb: 2,
      deletedStorageTb: 0,
    });
    vi.spyOn(wholesalersService, 'getPartnerMonthlyUsage').mockResolvedValue({ items: [], nextTo: null });
    vi.spyOn(wholesalersService, 'getTwoFactorStatus').mockResolvedValue({ enabled: true });
    vi.spyOn(notificationsService, 'success').mockImplementation(() => '');
    vi.spyOn(notificationsService, 'error').mockImplementation(() => '');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('when the wholesaler suspends an active partner, then a spinner shows with actions disabled until it becomes Suspended', async () => {
    vi.spyOn(wholesalersService, 'getPartner')
      .mockResolvedValueOnce(makePartner('ACTIVE'))
      .mockResolvedValue(makePartner('SUSPENDED'));
    let resolveSuspend!: () => void;
    const suspendPartner = vi.spyOn(wholesalersService, 'suspendPartner').mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveSuspend = resolve;
        }),
    );

    const { user } = renderDetailPage();

    await screen.findByText('Active');

    await user.click(screen.getByRole('button', { name: 'Suspend' }));
    await user.click(screen.getAllByRole('button', { name: 'Suspend' })[1]);

    expect(suspendPartner).toHaveBeenCalledWith('p1');
    expect(await screen.findByRole('status', { name: 'Suspending partner' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Suspending/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();

    resolveSuspend();

    expect(await screen.findByText('Suspended')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reactivate' })).toBeInTheDocument();
    expect(notificationsService.success).toHaveBeenCalledWith({ text: 'Partner suspended' });
  });

  test('when the wholesaler reactivates a suspended partner, then its status becomes Active again', async () => {
    vi.spyOn(wholesalersService, 'getPartner')
      .mockResolvedValueOnce(makePartner('SUSPENDED'))
      .mockResolvedValue(makePartner('ACTIVE'));
    const reactivatePartner = vi.spyOn(wholesalersService, 'reactivatePartner').mockResolvedValue(undefined);

    const { user } = renderDetailPage();

    await screen.findByText('Suspended');

    await user.click(screen.getByRole('button', { name: 'Reactivate' }));
    await user.click(screen.getAllByRole('button', { name: 'Reactivate' })[1]);

    await waitFor(() => expect(reactivatePartner).toHaveBeenCalledWith('p1'));
    expect(await screen.findByText('Active')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Suspend' })).toBeInTheDocument();
  });

  test('when a partner is suspended, then deleting it still works like any other partner', async () => {
    vi.spyOn(wholesalersService, 'getPartner').mockResolvedValue(makePartner('SUSPENDED'));

    const { user } = renderDetailPage();

    await screen.findByText('Suspended');
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText(/permanently delete the partner/i)).toBeInTheDocument();
  });

  test('when suspending fails, then the error is shown and the partner stays Active to retry', async () => {
    vi.spyOn(wholesalersService, 'suspendPartner').mockRejectedValueOnce(
      apiError(500, { message: 'Temporary failure' }),
    );

    const { user } = renderDetailPage();

    await screen.findByText('Active');

    await user.click(screen.getByRole('button', { name: 'Suspend' }));
    await user.click(screen.getAllByRole('button', { name: 'Suspend' })[1]);

    await waitFor(() => expect(notificationsService.error).toHaveBeenCalledWith({ text: 'Temporary failure' }));
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Suspend' })).not.toBeDisabled();
  });

  test('when suspending fails because the partner is already suspended, then the page refreshes to its real status', async () => {
    vi.spyOn(wholesalersService, 'getPartner')
      .mockResolvedValueOnce(makePartner('ACTIVE'))
      .mockResolvedValueOnce(makePartner('SUSPENDED'));
    vi.spyOn(wholesalersService, 'suspendPartner').mockRejectedValueOnce(
      apiError(409, { message: 'Only active partners can be suspended' }),
    );
    const { user } = renderDetailPage();
    await screen.findByText('Active');

    await user.click(screen.getByRole('button', { name: 'Suspend' }));
    await user.click(screen.getAllByRole('button', { name: 'Suspend' })[1]);

    expect(await screen.findByText('Suspended')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reactivate' })).not.toBeDisabled();
  });

  test('when the wholesaler leaves and returns while the partner is being suspended, then it stays locked until it becomes Suspended', async () => {
    vi.spyOn(wholesalersService, 'getPartner')
      .mockResolvedValueOnce(makePartner('ACTIVE'))
      .mockResolvedValueOnce(makePartner('ACTIVE'))
      .mockResolvedValue(makePartner('SUSPENDED'));
    let resolveSuspend!: () => void;
    vi.spyOn(wholesalersService, 'suspendPartner').mockReturnValue(
      new Promise<void>((resolve) => {
        resolveSuspend = resolve;
      }),
    );
    const { user, unmount } = renderDetailPage();
    await screen.findByText('Active');
    await user.click(screen.getByRole('button', { name: 'Suspend' }));
    await user.click(screen.getAllByRole('button', { name: 'Suspend' })[1]);

    unmount();
    renderDetailPage();
    await screen.findByText('Active');

    expect(screen.getByRole('button', { name: /Suspending/i })).toBeDisabled();

    resolveSuspend();

    expect(await screen.findByText('Suspended')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reactivate' })).not.toBeDisabled();
  });

  test('when the user is a wholesaler viewer, then suspend, reactivate, and delete buttons are hidden', async () => {
    renderDetailPage(true);

    await screen.findByText('Active');

    expect(screen.queryByRole('button', { name: 'Suspend' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reactivate' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });
});
