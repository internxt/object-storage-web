import { describe } from 'vitest';
import { SubAccountAuthRoute } from './SubAccountAuthRoute';
import { describeAuthRouteContract } from '../../testing/auth-route';

describe('SubAccountAuthRoute', () => {
  describeAuthRouteContract({
    guard: <SubAccountAuthRoute />,
    console: 'subAccount',
    protectedPath: '/subaccount/buckets',
    loginPath: '/subaccount/login',
  });
});
