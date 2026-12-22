import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WholesalerDetailPage } from './WholesalerDetailPage';
import { wholesalersService } from '../services/wholesalers.service';
import { Partner, partnersService } from '../services/partners.service';
import { renderWithProviders } from '../../testing/render';

const partner = {
  id: 'partner-id',
  storageProviderId: 'provider-partner-id',
  name: 'Acme Partner',
  email: 'partner@acme.test',
  subAccountsCount: 3,
  activeStorageTb: 1,
} as Partner;

const renderPage = () =>
  renderWithProviders(<WholesalerDetailPage />, {
    path: '/management/wholesalers/:id',
    route: '/management/wholesalers/wholesaler-id',
    routes: {
      '/management/wholesalers': <p>Wholesalers list</p>,
      '/management/partners/:id': <p>Partner page</p>,
    },
  });

describe('WholesalerDetailPage', () => {
  beforeEach(() => {
    vi.spyOn(wholesalersService, 'getWholesaler').mockResolvedValue({
      id: 'wholesaler-id',
      name: 'Big Wholesaler',
      email: 'w@big.test',
    });
  });

  it('when opened, then only the partners of that wholesaler are requested and listed', async () => {
    const getPartners = vi.spyOn(partnersService, 'getPartners').mockResolvedValue({ partners: [partner], total: 1 });

    renderPage();

    expect(await screen.findByText('Acme Partner')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Big Wholesaler' })).toBeInTheDocument();
    expect(getPartners).toHaveBeenCalledWith(expect.objectContaining({ wholesalerId: 'wholesaler-id', page: 0 }));
  });

  it('when the wholesaler has more than one page of partners, then the next page can be requested', async () => {
    const getPartners = vi.spyOn(partnersService, 'getPartners').mockResolvedValue({ partners: [partner], total: 21 });
    const { user } = renderPage();
    await screen.findByText('1 / 2');

    await user.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() => expect(getPartners).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 })));
  });

  it('when the wholesaler has no partners, then an empty state is shown', async () => {
    vi.spyOn(partnersService, 'getPartners').mockResolvedValue({ partners: [], total: 0 });

    renderPage();

    expect(await screen.findByText('No partners found')).toBeInTheDocument();
  });

  it('when a partner is opened, then its partner page is shown', async () => {
    vi.spyOn(partnersService, 'getPartners').mockResolvedValue({ partners: [partner], total: 1 });
    const { user } = renderPage();

    await user.click(await screen.findByText('provider…r-id'));

    expect(screen.getByText('Partner page')).toBeInTheDocument();
  });

  it('when the wholesaler cannot be loaded, then it goes back to the list', async () => {
    vi.spyOn(wholesalersService, 'getWholesaler').mockRejectedValue(new Error('not found'));
    vi.spyOn(partnersService, 'getPartners').mockResolvedValue({ partners: [], total: 0 });

    renderPage();

    expect(await screen.findByText('Wholesalers list')).toBeInTheDocument();
  });
});
