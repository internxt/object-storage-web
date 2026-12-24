import { screen } from '@testing-library/react';
import { Link } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PartnerDetailPage } from './PartnerDetailPage';
import { Partner, partnersService } from '../services/partners.service';
import { renderWithProviders } from '../../testing/render';

vi.mock('../components/DeleteEntityButton', () => ({
  DeleteEntityButton: ({ onDeleted }: { onDeleted: () => void }) => <button onClick={onDeleted}>Delete</button>,
  Emphasis: () => null,
}));

const partner = {
  id: 'partner-id',
  storageProviderId: 'provider-partner-id',
  name: 'Acme Partner',
  email: 'partner@acme.test',
  subAccountsCount: 0,
  activeStorageTb: 0,
} as Partner;

const openFromWholesaler = async () => {
  const view = renderWithProviders(
    <Link to="/management/partners/partner-id" state={{ backTo: '/management/wholesalers/wholesaler-id' }}>
      Open partner
    </Link>,
    {
      path: '/start',
      management: { isOwner: true },
      routes: {
        '/management/partners/:id': <PartnerDetailPage />,
        '/management/wholesalers/:id': <p>Wholesaler page</p>,
      },
    },
  );
  await view.user.click(screen.getByRole('link', { name: 'Open partner' }));
  return view;
};

describe('PartnerDetailPage opened from a wholesaler', () => {
  beforeEach(() => {
    vi.spyOn(partnersService, 'getPartnerById').mockResolvedValue(partner);
    vi.spyOn(partnersService, 'getPartnerSubAccounts').mockResolvedValue({ items: [], total: 0 });
    vi.spyOn(partnersService, 'getPartnerSubAccountsUsage').mockReturnValue(new Promise(() => {}));
  });

  it.each(['Back', 'Delete'])('when leaving with %s, then it returns to the wholesaler', async (button) => {
    const { user } = await openFromWholesaler();

    await user.click(await screen.findByRole('button', { name: button }));

    expect(screen.getByText('Wholesaler page')).toBeInTheDocument();
  });

  it('when the partner cannot be loaded, then it returns to the wholesaler', async () => {
    vi.spyOn(partnersService, 'getPartnerById').mockRejectedValue(new Error('not found'));

    await openFromWholesaler();

    expect(await screen.findByText('Wholesaler page')).toBeInTheDocument();
  });
});
