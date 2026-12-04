import { ReactElement } from 'react';
import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { ProvidersOptions, renderWithProviders } from './render';

export const PROTECTED_PAGE = 'protected page';
export const LOGIN_PAGE = 'login page';

type ConsoleKey = 'management' | 'partners' | 'wholesalers' | 'subAccount';

interface AuthRouteSpec {
  guard: ReactElement;
  console: ConsoleKey;
  protectedPath: string;
  loginPath: string;
}

interface GuardState {
  isAuthenticated: boolean;
  twoFactorSetupRequired?: boolean;
  isMeLoading?: boolean;
}

export function renderAuthRoute(spec: AuthRouteSpec, state: GuardState) {
  return renderWithProviders(
    <Routes>
      <Route element={spec.guard}>
        <Route path={spec.protectedPath} element={<p>{PROTECTED_PAGE}</p>} />
      </Route>
    </Routes>,
    {
      route: spec.protectedPath,
      routes: { [spec.loginPath]: <p>{LOGIN_PAGE}</p> },
      [spec.console]: state,
    } as ProvidersOptions,
  );
}

interface AuthRouteContractSpec extends AuthRouteSpec {
  forcedTwoFactor?: { stubSetupFetch: () => void; reason: RegExp };
}

export function describeAuthRouteContract(spec: AuthRouteContractSpec) {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test(`when logged out, then it sends the user to ${spec.loginPath}`, async () => {
    renderAuthRoute(spec, { isAuthenticated: false });

    expect(await screen.findByText(LOGIN_PAGE)).toBeInTheDocument();
    expect(screen.queryByText(PROTECTED_PAGE)).not.toBeInTheDocument();
  });

  test('when logged in, then it renders the page', () => {
    renderAuthRoute(spec, { isAuthenticated: true });

    expect(screen.getByText(PROTECTED_PAGE)).toBeInTheDocument();
  });

  const { forcedTwoFactor } = spec;
  if (forcedTwoFactor) {
    test('when 2FA has to be set up again, then it shows the forced setup instead of the page', async () => {
      forcedTwoFactor.stubSetupFetch();

      renderAuthRoute(spec, { isAuthenticated: true, twoFactorSetupRequired: true });

      expect(await screen.findByText('Set up two-factor authentication')).toBeInTheDocument();
      expect(screen.getByText(forcedTwoFactor.reason)).toBeInTheDocument();
      expect(screen.queryByText(PROTECTED_PAGE)).not.toBeInTheDocument();
    });
  }
}
