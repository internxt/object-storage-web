import { screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { PartnersLoginPage } from './PartnersLoginPage';
import { PartnersContextType } from '../context/usePartners';
import { renderWithProviders } from '../../testing/render';
import { apiError } from '../../testing/api-error';
import { LOGIN_EMAIL, LOGIN_PASSWORD, submitCredentials, submitTwoFactorCode } from '../../testing/login';

const SUB_ACCOUNTS_PAGE = 'sub-accounts page';

const renderPage = (partners: Partial<PartnersContextType> = {}) =>
  renderWithProviders(<PartnersLoginPage />, {
    path: '/partners/login',
    routes: { '/partners/sub-accounts': <p>{SUB_ACCOUNTS_PAGE}</p> },
    partners,
  });

describe('PartnersLoginPage', () => {
  test('when rendered, then it is the Partners console with a link to reset the password', () => {
    renderPage();

    expect(screen.getByText('Partners Console')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute('href', '/partners/forgot-password');
  });

  test('when the server asks for 2FA, then it logs in with the code and lands on the sub-accounts page', async () => {
    const logIn = vi
      .fn<PartnersContextType['logIn']>()
      .mockRejectedValueOnce(apiError(403, { message: '2FA_REQUIRED' }))
      .mockResolvedValueOnce(undefined);
    const { user } = renderPage({ logIn });

    await submitCredentials(user);
    await submitTwoFactorCode(user, '123456');

    expect(await screen.findByText(SUB_ACCOUNTS_PAGE)).toBeInTheDocument();
    expect(logIn).toHaveBeenLastCalledWith(LOGIN_EMAIL, LOGIN_PASSWORD, '123456');
  });

  test('when already logged in, then it goes straight to the sub-accounts page', async () => {
    renderPage({ isAuthenticated: true });

    expect(await screen.findByText(SUB_ACCOUNTS_PAGE)).toBeInTheDocument();
  });

  test('when the partner account is suspended, then it shows a clear suspended account message', async () => {
    const logIn = vi
      .fn<PartnersContextType['logIn']>()
      .mockRejectedValueOnce(apiError(403, { code: 'ACCOUNT_SUSPENDED', message: 'This account is suspended' }));
    const { user } = renderPage({ logIn });

    await submitCredentials(user);

    expect(
      await screen.findByText('Your account has been suspended. Please contact your administrator.'),
    ).toBeInTheDocument();
  });

  test('when the partner is suspended before the 2FA code is submitted, then it shows the suspended account message', async () => {
    const logIn = vi
      .fn<PartnersContextType['logIn']>()
      .mockRejectedValueOnce(apiError(403, { message: '2FA_REQUIRED' }))
      .mockRejectedValueOnce(apiError(403, { code: 'ACCOUNT_SUSPENDED', message: 'This account is suspended' }));
    const { user } = renderPage({ logIn });

    await submitCredentials(user);
    await submitTwoFactorCode(user, '123456');

    expect(
      await screen.findByText('Your account has been suspended. Please contact your administrator.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Invalid code')).not.toBeInTheDocument();
  });

  test('when login fails with another 403 error, then it falls back to invalid credentials', async () => {
    const logIn = vi.fn<PartnersContextType['logIn']>().mockRejectedValueOnce(apiError(403, { message: 'Forbidden' }));
    const { user } = renderPage({ logIn });

    await submitCredentials(user);

    expect(await screen.findByText('Invalid credentials')).toBeInTheDocument();
  });
});
