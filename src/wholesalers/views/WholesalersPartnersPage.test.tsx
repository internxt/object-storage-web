import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { WholesalersPartnersPage } from './WholesalersPartnersPage';
import { wholesalersService, WholesalerPartner } from '../services/wholesalers.service';
import notificationsService from '../../services/notifications.service';
import { renderWithProviders } from '../../testing/render';
import { apiError } from '../../testing/api-error';

const activePartner: WholesalerPartner = {
  id: 'p-active',
  name: 'Active Co',
  email: 'active@example.com',
  status: 'ACTIVE',
  activeStorageTb: 1.5,
  subAccountsCount: 4,
  createdAt: '2026-01-10T00:00:00.000Z',
};

const suspendedPartner: WholesalerPartner = {
  id: 'p-suspended',
  name: 'Paused Co',
  email: 'paused@example.com',
  status: 'SUSPENDED',
  activeStorageTb: 0.25,
  subAccountsCount: 2,
  createdAt: '2026-01-12T00:00:00.000Z',
};

type User = ReturnType<typeof renderWithProviders>['user'];

const suspendFromMenu = async (user: User, name: string) => {
  await user.click(screen.getByRole('button', { name: `Actions for partner ${name}` }));
  await user.click(screen.getByRole('button', { name: 'Suspend' }));
  await user.click(screen.getByRole('button', { name: 'Suspend' }));
};

const defer = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
};

const deferSuspend = () => {
  const { promise, resolve } = defer<void>();
  const suspendPartner = vi.spyOn(wholesalersService, 'suspendPartner').mockReturnValue(promise);
  return { suspendPartner, finishSuspend: () => act(async () => resolve()) };
};

describe('WholesalersPartnersPage', () => {
  beforeEach(() => {
    vi.spyOn(wholesalersService, 'getUsageSummary').mockResolvedValue({
      totalPartners: 2,
      activeStorageTb: 1.75,
    });
    vi.spyOn(wholesalersService, 'getPartners').mockResolvedValue({
      partners: [activePartner, suspendedPartner],
      total: 2,
    });
    vi.spyOn(notificationsService, 'success').mockImplementation(() => '');
    vi.spyOn(notificationsService, 'error').mockImplementation(() => '');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('when the wholesaler filters by status, then it requests matching partners and resets to the first page', async () => {
    const getPartners = vi
      .spyOn(wholesalersService, 'getPartners')
      .mockResolvedValueOnce({ partners: [activePartner, suspendedPartner], total: 25 })
      .mockResolvedValueOnce({ partners: [activePartner], total: 25 })
      .mockResolvedValueOnce({ partners: [suspendedPartner], total: 1 })
      .mockResolvedValueOnce({ partners: [activePartner], total: 1 })
      .mockResolvedValueOnce({ partners: [activePartner, suspendedPartner], total: 2 });

    const { user } = renderWithProviders(<WholesalersPartnersPage />, {
      wholesalers: { isAuthenticated: true, isViewer: false },
    });

    await screen.findByText('Active Co');

    // Move to page 2 so we can verify filtering resets to page 0.
    await user.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => expect(getPartners).toHaveBeenLastCalledWith({ page: 1, perPage: 20, status: undefined }));

    await user.click(screen.getByRole('button', { name: 'Filter' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Suspended' }));
    await waitFor(() => expect(getPartners).toHaveBeenLastCalledWith({ page: 0, perPage: 20, status: 'SUSPENDED' }));

    await user.click(screen.getByRole('button', { name: 'Suspended' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Active' }));
    await waitFor(() => expect(getPartners).toHaveBeenLastCalledWith({ page: 0, perPage: 20, status: 'ACTIVE' }));

    await user.click(screen.getByRole('button', { name: 'Active' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'All' }));
    await waitFor(() => expect(getPartners).toHaveBeenLastCalledWith({ page: 0, perPage: 20, status: undefined }));
  });

  test('when a status filter matches no partners, then it shows the empty state while keeping export enabled', async () => {
    vi.spyOn(wholesalersService, 'getPartners')
      .mockResolvedValueOnce({ partners: [activePartner], total: 1 })
      .mockResolvedValueOnce({ partners: [], total: 0 });

    const { user } = renderWithProviders(<WholesalersPartnersPage />, {
      wholesalers: { isAuthenticated: true, isViewer: false },
    });

    await screen.findByText('Active Co');

    await user.click(screen.getByRole('button', { name: 'Filter' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Suspended' }));

    expect(await screen.findByText('No partners found')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Export/i })).not.toBeDisabled();
  });

  test('when the wholesaler suspends an active partner, then a spinner shows until completion and the list refreshes', async () => {
    let resolveSuspend!: () => void;
    const suspendPartner = vi.spyOn(wholesalersService, 'suspendPartner').mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveSuspend = resolve;
        }),
    );
    const getPartners = vi.spyOn(wholesalersService, 'getPartners');

    const { user } = renderWithProviders(<WholesalersPartnersPage />, {
      wholesalers: { isAuthenticated: true, isViewer: false },
    });

    await screen.findByText('Active Co');

    await user.click(screen.getByRole('button', { name: /Actions for partner Active Co/i }));
    await user.click(screen.getByRole('button', { name: 'Suspend' }));
    await user.click(screen.getByRole('button', { name: 'Suspend' }));

    expect(suspendPartner).toHaveBeenCalledWith('p-active');
    expect(await screen.findByRole('status', { name: 'Suspending partner' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Actions for partner Active Co/i })).not.toBeInTheDocument();

    resolveSuspend();

    await waitFor(() => expect(notificationsService.success).toHaveBeenCalledWith({ text: 'Partner suspended' }));
    await waitFor(() => expect(getPartners).toHaveBeenCalledTimes(2));
  });

  test('when the wholesaler reactivates a suspended partner, then it calls reactivatePartner and refreshes', async () => {
    const reactivatePartner = vi.spyOn(wholesalersService, 'reactivatePartner').mockResolvedValue(undefined);
    const getPartners = vi.spyOn(wholesalersService, 'getPartners');

    const { user } = renderWithProviders(<WholesalersPartnersPage />, {
      wholesalers: { isAuthenticated: true, isViewer: false },
    });

    await screen.findByText('Paused Co');

    await user.click(screen.getByRole('button', { name: /Actions for partner Paused Co/i }));
    await user.click(screen.getByRole('button', { name: 'Reactivate' }));
    await user.click(screen.getByRole('button', { name: 'Reactivate' }));

    await waitFor(() => expect(reactivatePartner).toHaveBeenCalledWith('p-suspended'));
    expect(notificationsService.success).toHaveBeenCalledWith({ text: 'Partner reactivated' });
    await waitFor(() => expect(getPartners).toHaveBeenCalledTimes(2));
  });

  test('when suspending fails, then the server error is shown and the action remains available to retry', async () => {
    vi.spyOn(wholesalersService, 'suspendPartner').mockRejectedValueOnce(
      apiError(500, { message: 'Could not suspend all sub-accounts' }),
    );

    const { user } = renderWithProviders(<WholesalersPartnersPage />, {
      wholesalers: { isAuthenticated: true, isViewer: false },
    });

    await screen.findByText('Active Co');

    await user.click(screen.getByRole('button', { name: /Actions for partner Active Co/i }));
    await user.click(screen.getByRole('button', { name: 'Suspend' }));
    await user.click(screen.getByRole('button', { name: 'Suspend' }));

    await waitFor(() =>
      expect(notificationsService.error).toHaveBeenCalledWith({ text: 'Could not suspend all sub-accounts' }),
    );
    expect(screen.getByRole('button', { name: /Actions for partner Active Co/i })).toBeInTheDocument();
  });

  test('when the filter changes while a partner is being suspended, then the list keeps matching the new filter', async () => {
    const otherActive = { ...activePartner, id: 'p-other', name: 'Other Co' };
    const getPartners = vi
      .spyOn(wholesalersService, 'getPartners')
      .mockImplementation(async ({ status }) =>
        status === 'SUSPENDED'
          ? { partners: [suspendedPartner], total: 1 }
          : { partners: [activePartner, otherActive], total: 2 },
      );
    const { finishSuspend } = deferSuspend();
    const { user } = renderWithProviders(<WholesalersPartnersPage />, {
      wholesalers: { isAuthenticated: true, isViewer: false },
    });
    await screen.findByText('Active Co');

    await suspendFromMenu(user, 'Active Co');
    await user.click(screen.getByRole('button', { name: 'Filter' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Suspended' }));
    await screen.findByText('Paused Co');
    await finishSuspend();

    await waitFor(() => expect(getPartners).toHaveBeenCalledTimes(3));
    expect(getPartners).toHaveBeenLastCalledWith({ page: 0, perPage: 20, status: 'SUSPENDED' });
    expect(screen.getByText('1 suspended partners')).toBeInTheDocument();
    expect(screen.getByText('Paused Co')).toBeInTheDocument();
    expect(screen.queryByText('Other Co')).not.toBeInTheDocument();
  });

  test('when an older list request answers after a newer one, then its results are ignored', async () => {
    const slow = defer<{ partners: WholesalerPartner[]; total: number }>();
    vi.spyOn(wholesalersService, 'getPartners')
      .mockReturnValueOnce(slow.promise)
      .mockResolvedValueOnce({ partners: [suspendedPartner], total: 1 });
    const { user } = renderWithProviders(<WholesalersPartnersPage />, {
      wholesalers: { isAuthenticated: true, isViewer: false },
    });

    await user.click(screen.getByRole('button', { name: 'Filter' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Suspended' }));
    await screen.findByText('Paused Co');
    await act(async () => slow.resolve({ partners: [activePartner], total: 1 }));

    expect(screen.getByText('Paused Co')).toBeInTheDocument();
    expect(screen.queryByText('Active Co')).not.toBeInTheDocument();
  });

  test('when the requested page no longer has partners, then the previous page is shown', async () => {
    vi.spyOn(wholesalersService, 'getPartners')
      .mockResolvedValueOnce({ partners: [activePartner], total: 21 })
      .mockResolvedValueOnce({ partners: [], total: 20 })
      .mockResolvedValueOnce({ partners: [suspendedPartner], total: 20 });
    const { user } = renderWithProviders(<WholesalersPartnersPage />, {
      wholesalers: { isAuthenticated: true, isViewer: false },
    });
    await screen.findByText('Active Co');

    await user.click(screen.getByRole('button', { name: /Next/i }));

    expect(await screen.findByText('Paused Co')).toBeInTheDocument();
    expect(screen.getByText('1 / 1')).toBeInTheDocument();
    expect(screen.queryByText('No partners found')).not.toBeInTheDocument();
  });

  test('when the wholesaler leaves and returns while a partner is being suspended, then it stays locked until it finishes', async () => {
    const { suspendPartner, finishSuspend } = deferSuspend();
    const options = { wholesalers: { isAuthenticated: true, isViewer: false } };
    const { user, unmount } = renderWithProviders(<WholesalersPartnersPage />, options);
    await screen.findByText('Active Co');
    await suspendFromMenu(user, 'Active Co');

    unmount();
    renderWithProviders(<WholesalersPartnersPage />, options);
    await screen.findByText('Active Co');

    expect(screen.getByRole('status', { name: 'Suspending partner' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Actions for partner Active Co' })).not.toBeInTheDocument();

    await finishSuspend();

    expect(await screen.findByRole('button', { name: 'Actions for partner Active Co' })).toBeInTheDocument();
    expect(suspendPartner).toHaveBeenCalledTimes(1);
  });

  test('when suspending fails because the partner is already suspended, then the list refreshes to its real status', async () => {
    vi.spyOn(wholesalersService, 'getPartners')
      .mockResolvedValueOnce({ partners: [activePartner], total: 1 })
      .mockResolvedValueOnce({ partners: [{ ...activePartner, status: 'SUSPENDED' }], total: 1 });
    vi.spyOn(wholesalersService, 'suspendPartner').mockRejectedValueOnce(
      apiError(409, { message: 'Only active partners can be suspended' }),
    );
    const { user } = renderWithProviders(<WholesalersPartnersPage />, {
      wholesalers: { isAuthenticated: true, isViewer: false },
    });
    await screen.findByText('Active Co');

    await suspendFromMenu(user, 'Active Co');

    expect(await screen.findByText('Suspended')).toBeInTheDocument();
    expect(notificationsService.error).toHaveBeenCalledWith({ text: 'Only active partners can be suspended' });
  });

  test('when the last partner of the final filtered page is suspended, then the previous page is shown', async () => {
    const lastActive = { ...activePartner, id: 'p-last', name: 'Last Co' };
    let isSuspended = false;
    vi.spyOn(wholesalersService, 'getPartners').mockImplementation(async ({ page }) => {
      const total = isSuspended ? 20 : 21;
      if (page === 0) return { partners: [activePartner], total };
      return { partners: isSuspended ? [] : [lastActive], total };
    });
    vi.spyOn(wholesalersService, 'suspendPartner').mockImplementation(async () => {
      isSuspended = true;
    });
    const { user } = renderWithProviders(<WholesalersPartnersPage />, {
      wholesalers: { isAuthenticated: true, isViewer: false },
    });
    await screen.findByText('Active Co');
    await user.click(screen.getByRole('button', { name: 'Filter' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Active' }));
    await user.click(screen.getByRole('button', { name: /Next/i }));
    await screen.findByText('Last Co');

    await suspendFromMenu(user, 'Last Co');

    expect(await screen.findByText('Active Co')).toBeInTheDocument();
    expect(screen.getByText('1 / 1')).toBeInTheDocument();
    expect(screen.queryByText('No partners found')).not.toBeInTheDocument();
  });

  test('when the user is a wholesaler viewer, then partner actions are hidden', async () => {
    renderWithProviders(<WholesalersPartnersPage />, {
      wholesalers: { isAuthenticated: true, isViewer: true },
    });

    await screen.findByText('Active Co');

    expect(screen.queryByRole('button', { name: /Actions for partner/i })).not.toBeInTheDocument();
  });
});
