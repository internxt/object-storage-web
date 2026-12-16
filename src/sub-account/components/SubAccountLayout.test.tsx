import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { SubAccountLayout } from './SubAccountLayout';
import { SubAccountContextType } from '../context/useSubAccount';
import { isSharedConsoleHostname } from '../context/SubAccountBrandingContext/service';
import { renderWithProviders } from '../../testing/render';

vi.mock('../context/SubAccountBrandingContext/service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../context/SubAccountBrandingContext/service')>()),
  isSharedConsoleHostname: vi.fn(),
}));

const renderLayout = (subAccount: Partial<SubAccountContextType> = {}) =>
  renderWithProviders(
    <SubAccountLayout>
      <p>content</p>
    </SubAccountLayout>,
    { route: '/subaccount/buckets', subAccount: { isAuthenticated: true, ...subAccount } },
  );

const helpCenterLink = () => screen.queryByRole('link', { name: 'Help Center' });

describe('SubAccountLayout Help Center link', () => {
  beforeEach(() => {
    vi.mocked(isSharedConsoleHostname).mockReturnValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test.each([true, false])(
    'when a non-partner sub-account is on the shared console (isAdmin %s), then the link opens in a new tab',
    (isAdmin) => {
      renderLayout({ isAdmin });

      const link = helpCenterLink();
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    },
  );

  test('when the sub-account belongs to a partner, then the link is hidden', () => {
    renderLayout({ partnerId: 'partner-1' });

    expect(helpCenterLink()).not.toBeInTheDocument();
  });

  test('when the console is served from a custom hostname, then the link is hidden', () => {
    vi.mocked(isSharedConsoleHostname).mockReturnValue(false);

    renderLayout();

    expect(helpCenterLink()).not.toBeInTheDocument();
  });
});
