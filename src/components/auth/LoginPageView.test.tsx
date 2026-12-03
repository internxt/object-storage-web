import { ComponentProps } from 'react';
import { screen } from '@testing-library/react';
import dayjs from 'dayjs';
import { describe, expect, test, vi } from 'vitest';
import { LoginPageView } from './LoginPageView';
import { renderWithProviders } from '../../testing/render';
import { apiError } from '../../testing/api-error';
import { CaptchaUnavailableError } from '../../services/captcha.service';

type Props = ComponentProps<typeof LoginPageView>;

function renderLogin(props: Partial<Props> = {}, route = '/login') {
  const logIn = props.logIn ?? vi.fn<Props['logIn']>().mockResolvedValue(undefined);
  const result = renderWithProviders(
    <LoginPageView consoleTitle="Test Console" isAuthenticated={false} redirectTo="/home" {...props} logIn={logIn} />,
    {
      route,
      path: '/login',
      routes: { '/home': <p>home page</p>, '/elsewhere': <p>elsewhere page</p> },
    },
  );
  return { ...result, logIn };
}

const logInButton = () => screen.getByRole('button', { name: 'Log in' });

async function submitCredentials(user: ReturnType<typeof renderLogin>['user']) {
  await user.type(screen.getByPlaceholderText('Email'), 'user@internxt.com');
  await user.type(screen.getByPlaceholderText('Password'), 'secret');
  await user.click(logInButton());
}

describe('LoginPageView', () => {
  describe('form', () => {
    test('when email or password is empty, then Log in is disabled', async () => {
      const { user } = renderLogin();

      expect(logInButton()).toBeDisabled();
      await user.type(screen.getByPlaceholderText('Email'), 'user@internxt.com');
      expect(logInButton()).toBeDisabled();
      await user.type(screen.getByPlaceholderText('Password'), 'secret');
      expect(logInButton()).toBeEnabled();
    });

    test('when the credentials are accepted, then it logs in without a code and goes to redirectTo', async () => {
      const { user, logIn } = renderLogin();

      await submitCredentials(user);

      expect(logIn).toHaveBeenCalledWith('user@internxt.com', 'secret', undefined);
      expect(await screen.findByText('home page')).toBeInTheDocument();
    });
  });

  describe('redirects', () => {
    test('when the user is already authenticated, then it redirects straight away', async () => {
      renderLogin({ isAuthenticated: true });

      expect(await screen.findByText('home page')).toBeInTheDocument();
    });

    test('when ?redirect= is an internal path, then it goes there after logging in', async () => {
      const { user } = renderLogin({}, '/login?redirect=/elsewhere');

      await submitCredentials(user);

      expect(await screen.findByText('elsewhere page')).toBeInTheDocument();
    });

    test.each(['//evil.com/elsewhere', '/\\evil.com', 'https://evil.com'])(
      'when ?redirect=%s points off-site, then it is ignored in favour of redirectTo',
      async (redirect) => {
        const { user } = renderLogin({}, `/login?redirect=${encodeURIComponent(redirect)}`);

        await submitCredentials(user);

        expect(await screen.findByText('home page')).toBeInTheDocument();
      },
    );
  });

  describe('errors', () => {
    test('when the credentials are rejected, then it shows the invalid-credentials message and stays on the page', async () => {
      const { user } = renderLogin({ logIn: vi.fn().mockRejectedValue(apiError(401)) });

      await submitCredentials(user);

      expect(await screen.findByText('Invalid credentials')).toBeInTheDocument();
      expect(screen.queryByText('home page')).not.toBeInTheDocument();
    });

    test('when the console maps the error, then its message is shown instead', async () => {
      const { user } = renderLogin({
        logIn: vi.fn().mockRejectedValue(apiError(403, { code: 'SSO_REQUIRED' })),
        mapLoginError: () => 'Use single sign-on',
      });

      await submitCredentials(user);

      expect(await screen.findByText('Use single sign-on')).toBeInTheDocument();
    });

    test('when the captcha could not be loaded, then it asks the user to disable their ad blocker', async () => {
      const { user } = renderLogin({ logIn: vi.fn().mockRejectedValue(new CaptchaUnavailableError()) });

      await submitCredentials(user);

      expect(
        await screen.findByText('Verification could not be loaded. Disable your ad blocker and try again.'),
      ).toBeInTheDocument();
    });

    test('when the account is locked, then it shows until when', async () => {
      const lockedUntil = '2026-12-03T18:45:00.000Z';
      const { user } = renderLogin({
        logIn: vi.fn().mockRejectedValue(apiError(403, { code: 'ACCOUNT_LOCKED', lockedUntil })),
      });

      await submitCredentials(user);

      const time = dayjs(lockedUntil).format('HH:mm');
      expect(
        await screen.findByText(`Too many failed attempts. Your account is locked until ${time}.`),
      ).toBeInTheDocument();
    });

    test('when the account is locked and the console has password reset, then it also suggests resetting', async () => {
      const lockedUntil = '2026-12-03T18:45:00.000Z';
      const { user } = renderLogin({
        logIn: vi.fn().mockRejectedValue(apiError(403, { code: 'ACCOUNT_LOCKED', lockedUntil })),
        forgotPasswordPath: '/forgot-password',
      });

      await submitCredentials(user);

      expect(await screen.findByText(/You can also reset your password\.$/)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute('href', '/forgot-password');
    });
  });

  describe('two-factor step', () => {
    const twoFactorRequired = () => apiError(403, { message: '2FA_REQUIRED' });

    test('when the server asks for 2FA, then it shows the code field and only enables Verify for 6 digits', async () => {
      const logIn = vi.fn<Props['logIn']>().mockRejectedValueOnce(twoFactorRequired()).mockResolvedValueOnce(undefined);
      const { user } = renderLogin({ logIn, supportsTwoFactor: true });

      await submitCredentials(user);

      const codeInput = await screen.findByPlaceholderText('6-digit code');
      const verify = screen.getByRole('button', { name: 'Verify' });
      expect(screen.queryByText('Invalid credentials')).not.toBeInTheDocument();
      expect(verify).toBeDisabled();

      await user.type(codeInput, '12345');
      expect(verify).toBeDisabled();
      await user.type(codeInput, '6');
      expect(verify).toBeEnabled();

      await user.click(verify);

      expect(logIn).toHaveBeenLastCalledWith('user@internxt.com', 'secret', '123456');
      expect(await screen.findByText('home page')).toBeInTheDocument();
    });

    test('when the code is wrong, then it shows the invalid-code message and keeps the code step', async () => {
      const logIn = vi
        .fn<Props['logIn']>()
        .mockRejectedValueOnce(twoFactorRequired())
        .mockRejectedValueOnce(apiError(401, { message: 'Invalid two-factor code' }));
      const { user } = renderLogin({ logIn, supportsTwoFactor: true });

      await submitCredentials(user);
      await user.type(await screen.findByPlaceholderText('6-digit code'), '000000');
      await user.click(screen.getByRole('button', { name: 'Verify' }));

      expect(await screen.findByText('Invalid code')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('6-digit code')).toBeInTheDocument();
    });

    test('when the console does not support 2FA, then a 2FA_REQUIRED answer is shown as invalid credentials', async () => {
      const { user } = renderLogin({ logIn: vi.fn().mockRejectedValue(twoFactorRequired()) });

      await submitCredentials(user);

      expect(await screen.findByText('Invalid credentials')).toBeInTheDocument();
      expect(screen.queryByPlaceholderText('6-digit code')).not.toBeInTheDocument();
    });
  });
});
