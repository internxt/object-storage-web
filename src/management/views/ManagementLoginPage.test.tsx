import { screen } from '@testing-library/react';
import { AxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, test } from 'vitest';
import { ManagementLoginPage } from './ManagementLoginPage';
import { ManagementProvider } from '../context/managementContext';
import managementAxios from '../core/management-axios';
import { managementAuthService } from '../services/management-auth.service';
import { mockAdapter, MockResult } from '../../testing/mock-axios-adapter';
import { renderWithProviders } from '../../testing/render';
import { LOGIN_EMAIL, LOGIN_PASSWORD, submitCredentials, submitTwoFactorCode } from '../../testing/login';

const ACCOUNTS_PAGE = 'accounts page';

interface LoginBody {
  email: string;
  password: string;
  code?: string;
}

function serveManagementApi(...loginResults: MockResult[]) {
  const logins: LoginBody[] = [];
  managementAxios.defaults.adapter = mockAdapter((config: AxiosRequestConfig) => {
    if (config.url === '/management/login') {
      logins.push(JSON.parse(config.data as string));
      return loginResults[logins.length - 1];
    }
    if (config.url === '/management/me') return { status: 200, data: { email: LOGIN_EMAIL, role: 'owner' } };
    throw new Error(`Unexpected request to ${config.url}`);
  });
  return logins;
}

const renderPage = () =>
  renderWithProviders(
    <ManagementProvider>
      <ManagementLoginPage />
    </ManagementProvider>,
    { path: '/management/login', routes: { '/management/accounts': <p>{ACCOUNTS_PAGE}</p> } },
  );

describe('ManagementLoginPage', () => {
  beforeEach(() => {
    managementAuthService.logOut();
  });

  test('when the credentials are accepted, then it stores the token and lands on the accounts page', async () => {
    const logins = serveManagementApi({ status: 200, data: { token: 'management-token' } });
    const { user } = renderPage();

    await submitCredentials(user);

    expect(await screen.findByText(ACCOUNTS_PAGE)).toBeInTheDocument();
    expect(logins).toEqual([{ email: LOGIN_EMAIL, password: LOGIN_PASSWORD }]);
    expect(managementAuthService.getToken()).toBe('management-token');
  });

  test('when the captcha is rejected by the server, then it asks the user to disable their ad blocker', async () => {
    serveManagementApi({ status: 403, data: { code: 'CAPTCHA_FAILED' } });
    const { user } = renderPage();

    await submitCredentials(user);

    expect(
      await screen.findByText('Verification could not be loaded. Disable your ad blocker and try again.'),
    ).toBeInTheDocument();
    expect(managementAuthService.getToken()).toBeNull();
  });

  test('when the server asks for 2FA, then it sends the code with the credentials and lands on the accounts page', async () => {
    const logins = serveManagementApi(
      { status: 403, data: { message: '2FA_REQUIRED' } },
      { status: 200, data: { token: 'management-token' } },
    );
    const { user } = renderPage();

    await submitCredentials(user);
    await submitTwoFactorCode(user, '123456');

    expect(await screen.findByText(ACCOUNTS_PAGE)).toBeInTheDocument();
    expect(logins).toEqual([
      { email: LOGIN_EMAIL, password: LOGIN_PASSWORD },
      { email: LOGIN_EMAIL, password: LOGIN_PASSWORD, code: '123456' },
    ]);
  });

  test('when the server rejects the 2FA code, then it shows the invalid-code message and stays logged out', async () => {
    serveManagementApi(
      { status: 403, data: { message: '2FA_REQUIRED' } },
      { status: 403, data: { message: 'Invalid two-factor code' } },
    );
    const { user } = renderPage();

    await submitCredentials(user);
    await submitTwoFactorCode(user, '000000');

    expect(await screen.findByText('Invalid code')).toBeInTheDocument();
    expect(managementAuthService.getToken()).toBeNull();
  });

  test('when a management token is already stored, then it goes straight to the accounts page', async () => {
    serveManagementApi();
    managementAuthService.setToken('existing-token');

    renderPage();

    expect(await screen.findByText(ACCOUNTS_PAGE)).toBeInTheDocument();
  });
});
