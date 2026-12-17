import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { SubAccountLayout } from './SubAccountLayout';
import { SubAccountContextType } from '../context/useSubAccount';
import { DEFAULT_BRANDING } from '../context/SubAccountBrandingContext/constants';
import { isSharedConsoleHostname } from '../context/SubAccountBrandingContext/service';
import { SubAccountBranding } from '../services/sub-account-branding.service';
import { renderWithProviders } from '../../testing/render';

vi.mock('../context/SubAccountBrandingContext/service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../context/SubAccountBrandingContext/service')>()),
  isSharedConsoleHostname: vi.fn(),
}));

const PARTNER_HELP_CENTER_URL = 'https://help.partner.com';
const PARTNER_HELP_CENTER: SubAccountBranding = {
  ...DEFAULT_BRANDING,
  helpCenterButtonUrl: PARTNER_HELP_CENTER_URL,
};

const renderLayout = (subAccount: Partial<SubAccountContextType> = {}, branding = DEFAULT_BRANDING) =>
  renderWithProviders(
    <SubAccountLayout>
      <p>content</p>
    </SubAccountLayout>,
    { route: '/subaccount/buckets', subAccount: { isAuthenticated: true, ...subAccount }, branding: { branding } },
  );

const helpCenterLink = () => screen.queryByRole('button', { name: 'Help Center' });

describe('SubAccountLayout Help Center link', () => {
  beforeEach(() => {
    vi.mocked(isSharedConsoleHostname).mockReturnValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('on an unbranded console', () => {
    test.each([true, false])(
      'when a non-partner sub-account is on the shared console (isAdmin %s), then the link opens the Internxt Help Center in a new tab',
      (isAdmin) => {
        const open = vi.spyOn(window, 'open').mockReturnValue(null);
        renderLayout({ isAdmin });

        helpCenterLink()?.click();

        expect(open).toHaveBeenCalledWith(
          expect.stringContaining('help.internxt.com'),
          '_blank',
          'noopener,noreferrer',
        );
      },
    );
  });

  describe('on a branded console', () => {
    test('when the partner has a Help Center URL, then the link opens the partner URL', () => {
      const open = vi.spyOn(window, 'open').mockReturnValue(null);
      renderLayout({ partnerId: 'partner-1' }, PARTNER_HELP_CENTER);

      helpCenterLink()?.click();

      expect(open).toHaveBeenCalledWith(PARTNER_HELP_CENTER_URL, '_blank', 'noopener,noreferrer');
    });

    test('when the partner has no Help Center URL, then the link is hidden', () => {
      renderLayout({ partnerId: 'partner-1' });

      expect(helpCenterLink()).not.toBeInTheDocument();
    });

    test('when the console is on a custom hostname and the partner has a Help Center URL, then the link opens the partner URL', () => {
      const open = vi.spyOn(window, 'open').mockReturnValue(null);
      vi.mocked(isSharedConsoleHostname).mockReturnValue(false);

      renderLayout({}, PARTNER_HELP_CENTER);

      helpCenterLink()?.click();

      expect(open).toHaveBeenCalledWith(PARTNER_HELP_CENTER_URL, '_blank', 'noopener,noreferrer');
    });

    test('when the console is on a custom hostname and its branding could not be loaded, then the link is hidden', () => {
      vi.mocked(isSharedConsoleHostname).mockReturnValue(false);

      renderLayout();

      expect(helpCenterLink()).not.toBeInTheDocument();
    });
  });
});
