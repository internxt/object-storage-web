import { describe, vi } from 'vitest';
import { WholesalersAuthRoute } from './WholesalersAuthRoute';
import { describeAuthRouteContract } from '../../testing/auth-route';
import { wholesalersService } from '../services/wholesalers.service';

describe('WholesalersAuthRoute', () => {
  describeAuthRouteContract({
    guard: <WholesalersAuthRoute />,
    console: 'wholesalers',
    protectedPath: '/wholesalers/partners',
    loginPath: '/wholesalers/login',
    forcedTwoFactor: {
      stubSetupFetch: () => vi.spyOn(wholesalersService, 'getTwoFactorSetup').mockReturnValue(new Promise(() => {})),
      reason: /Your administrator reset two-factor authentication/,
    },
  });
});
