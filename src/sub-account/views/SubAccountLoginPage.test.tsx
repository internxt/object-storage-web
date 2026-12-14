import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { SubAccountLoginPage } from './SubAccountLoginPage';
import { SubAccountContextType } from '../context/useSubAccount';
import { SubAccountBrandingContextValue } from '../context/SubAccountBrandingContext/constants';
import { isSharedConsoleHostname } from '../context/SubAccountBrandingContext/service';
import { PublicSsoConfig, subAccountSsoService } from '../services/sub-account-sso.service';
import { renderWithProviders } from '../../testing/render';
import { apiError } from '../../testing/api-error';
import { submitCredentials } from '../../testing/login';

vi.mock('../context/SubAccountBrandingContext/service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../context/SubAccountBrandingContext/service')>()),
  isSharedConsoleHostname: vi.fn(),
}));

const BUCKETS_PAGE = 'buckets page';
const SSO_CONFIG: PublicSsoConfig = {
  organizationName: 'acme',
  provider: 'azure-ad',
  tenantId: 'tenant-id',
  clientId: 'client-id',
};

const renderPage = (
  subAccount: Partial<SubAccountContextType> = {},
  branding: Partial<SubAccountBrandingContextValue> = {},
) =>
  renderWithProviders(<SubAccountLoginPage />, {
    path: '/subaccount/login',
    routes: { '/subaccount/buckets': <p>{BUCKETS_PAGE}</p> },
    subAccount,
    branding,
  });

const emailField = () => screen.queryByPlaceholderText('Email');
const ssoButton = () => screen.getByRole('button', { name: 'Sign in with SSO' });
const brandingSkeleton = () => screen.queryByLabelText('Loading console branding');

describe('SubAccountLoginPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('on the shared console', () => {
    beforeEach(() => {
      vi.mocked(isSharedConsoleHostname).mockReturnValue(true);
    });

    test('when the branding is still loading, then it shows the skeleton', () => {
      renderPage({}, { isLoading: true });

      expect(brandingSkeleton()).toBeInTheDocument();
      expect(emailField()).not.toBeInTheDocument();
    });

    test('when rendered, then it offers both the email form and SSO without looking up the hostname', () => {
      const lookup = vi.spyOn(subAccountSsoService, 'getConfigByHostname');

      renderPage();

      expect(emailField()).toBeInTheDocument();
      expect(ssoButton()).toBeInTheDocument();
      expect(lookup).not.toHaveBeenCalled();
    });

    test('when the account must use SSO, then it says to sign in with SSO', async () => {
      const { user } = renderPage({ logIn: vi.fn().mockRejectedValue(apiError(403, { code: 'SSO_REQUIRED' })) });

      await submitCredentials(user);

      expect(
        await screen.findByText("This account uses single sign-on. Use 'Sign in with SSO' below."),
      ).toBeInTheDocument();
    });

    test('when the credentials are accepted, then it lands on the buckets page', async () => {
      const { user } = renderPage();

      await submitCredentials(user);

      expect(await screen.findByText(BUCKETS_PAGE)).toBeInTheDocument();
    });
  });

  describe('on a custom domain', () => {
    beforeEach(() => {
      vi.mocked(isSharedConsoleHostname).mockReturnValue(false);
    });

    test('when the SSO lookup is still pending, then it shows the skeleton', () => {
      vi.spyOn(subAccountSsoService, 'getConfigByHostname').mockReturnValue(new Promise(() => {}));

      renderPage();

      expect(brandingSkeleton()).toBeInTheDocument();
    });

    test('when SSO is configured for the domain, then only the SSO button is offered', async () => {
      const lookup = vi.spyOn(subAccountSsoService, 'getConfigByHostname').mockResolvedValue(SSO_CONFIG);

      renderPage();

      expect(await screen.findByRole('button', { name: 'Sign in with SSO' })).toBeInTheDocument();
      expect(emailField()).not.toBeInTheDocument();
      expect(lookup).toHaveBeenCalledWith(window.location.hostname);
    });

    test('when the domain has no SSO, then the email form is offered', async () => {
      vi.spyOn(subAccountSsoService, 'getConfigByHostname').mockRejectedValue(apiError(404));

      renderPage();

      expect(await screen.findByPlaceholderText('Email')).toBeInTheDocument();
      expect(ssoButton()).toBeInTheDocument();
    });
  });
});
