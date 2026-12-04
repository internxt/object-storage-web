import { screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { ManagementAuthRoute } from './ManagementAuthRoute';
import { describeAuthRouteContract, LOGIN_PAGE, PROTECTED_PAGE, renderAuthRoute } from '../../testing/auth-route';
import { managementTwoFactorService } from '../services/management-two-factor.service';

const spec = {
  guard: <ManagementAuthRoute />,
  console: 'management' as const,
  protectedPath: '/management/accounts',
  loginPath: '/management/login',
};

describe('ManagementAuthRoute', () => {
  describeAuthRouteContract({
    ...spec,
    forcedTwoFactor: {
      stubSetupFetch: () => vi.spyOn(managementTwoFactorService, 'getSetup').mockReturnValue(new Promise(() => {})),
      reason: /The account owner reset two-factor authentication/,
    },
  });

  test('when the profile is still loading, then it shows neither the page nor the login', () => {
    renderAuthRoute(spec, { isAuthenticated: true, isMeLoading: true });

    expect(screen.queryByText(PROTECTED_PAGE)).not.toBeInTheDocument();
    expect(screen.queryByText(LOGIN_PAGE)).not.toBeInTheDocument();
  });

  test('when logged in, then the page is wrapped in the management layout', () => {
    renderAuthRoute(spec, { isAuthenticated: true });

    expect(screen.getByRole('button', { name: 'IU' })).toBeInTheDocument();
  });
});
