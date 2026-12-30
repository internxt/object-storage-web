import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { WholesalersPartnersPage } from './WholesalersPartnersPage';
import { wholesalersService, WholesalerPartner } from '../services/wholesalers.service';
import notificationsService from '../../services/notifications.service';
import { renderWithProviders } from '../../testing/render';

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

const defer = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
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
});
