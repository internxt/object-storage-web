import { describe, vi } from 'vitest';
import { PartnersAuthRoute } from './PartnersAuthRoute';
import { describeAuthRouteContract } from '../../testing/auth-route';
import { partnersService } from '../services/partners.service';

describe('PartnersAuthRoute', () => {
  describeAuthRouteContract({
    guard: <PartnersAuthRoute />,
    console: 'partners',
    protectedPath: '/partners/sub-accounts',
    loginPath: '/partners/login',
    forcedTwoFactor: {
      stubSetupFetch: () => vi.spyOn(partnersService, 'getTwoFactorSetup').mockReturnValue(new Promise(() => {})),
      reason: /Your administrator reset two-factor authentication/,
    },
  });
});
