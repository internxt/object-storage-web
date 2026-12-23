import { ReactElement, ReactNode } from 'react';
import { render, RenderOptions } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import '../i18n';
import { ManagementContext, ManagementContextType } from '../management/context/useManagement';
import { PartnersContext, PartnersContextType } from '../partners/context/usePartners';
import { WholesalersContext, WholesalersContextType } from '../wholesalers/context/useWholesalers';
import { SubAccountContext, SubAccountContextType } from '../sub-account/context/useSubAccount';
import { SubAccountBrandingContext } from '../sub-account/context/SubAccountBrandingContext';
import {
  BrandingStyles,
  DEFAULT_BRANDING,
  SubAccountBrandingContextValue,
} from '../sub-account/context/SubAccountBrandingContext/constants';

export interface ProvidersOptions {
  route?: string;
  path?: string;
  routes?: Record<string, ReactNode>;
  management?: Partial<ManagementContextType>;
  partners?: Partial<PartnersContextType>;
  wholesalers?: Partial<WholesalersContextType>;
  subAccount?: Partial<SubAccountContextType>;
  branding?: Partial<SubAccountBrandingContextValue>;
}

export const fakeManagement = (overrides: Partial<ManagementContextType> = {}): ManagementContextType => ({
  isAuthenticated: false,
  isOwner: false,
  isSales: false,
  me: null,
  isMeLoading: false,
  twoFactorSetupRequired: false,
  clearTwoFactorSetupRequired: vi.fn(),
  logIn: vi.fn().mockResolvedValue(undefined),
  logOut: vi.fn(),
  ...overrides,
});

export const fakePartners = (overrides: Partial<PartnersContextType> = {}): PartnersContextType => ({
  isAuthenticated: false,
  isViewer: false,
  isStaff: false,
  partnerInfo: null,
  twoFactorSetupRequired: false,
  clearTwoFactorSetupRequired: vi.fn(),
  logIn: vi.fn().mockResolvedValue(undefined),
  logOut: vi.fn(),
  ...overrides,
});

export const fakeWholesalers = (overrides: Partial<WholesalersContextType> = {}): WholesalersContextType => ({
  isAuthenticated: false,
  isViewer: false,
  wholesalerEmail: null,
  twoFactorSetupRequired: false,
  clearTwoFactorSetupRequired: vi.fn(),
  logIn: vi.fn().mockResolvedValue(undefined),
  logOut: vi.fn(),
  ...overrides,
});

export const fakeSubAccount = (overrides: Partial<SubAccountContextType> = {}): SubAccountContextType => ({
  isAuthenticated: false,
  isAdmin: false,
  ssoEnabled: false,
  auditLogEnabled: false,
  memberId: null,
  entityId: null,
  partnerId: null,
  entityCreatedAt: null,
  email: null,
  logIn: vi.fn().mockResolvedValue(undefined),
  logInWithSso: vi.fn().mockResolvedValue(undefined),
  refreshClaims: vi.fn(),
  logOut: vi.fn(),
  ...overrides,
});

export const fakeBranding = (
  overrides: Partial<SubAccountBrandingContextValue> = {},
): SubAccountBrandingContextValue => ({
  branding: DEFAULT_BRANDING,
  styles: {} as BrandingStyles,
  isLoading: false,
  ...overrides,
});

function buildWrapper(options: ProvidersOptions) {
  const { path = '*', routes = {}, management, partners, wholesalers, subAccount, branding } = options;
  const route = options.route ?? (path === '*' ? '/' : path);

  return function Providers({ children }: { children: ReactNode }) {
    let tree: ReactNode = (
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path={path} element={children} />
          {Object.entries(routes).map(([routePath, element]) => (
            <Route key={routePath} path={routePath} element={element} />
          ))}
        </Routes>
      </MemoryRouter>
    );

    tree = (
      <SubAccountBrandingContext.Provider value={fakeBranding(branding)}>{tree}</SubAccountBrandingContext.Provider>
    );
    if (subAccount)
      tree = <SubAccountContext.Provider value={fakeSubAccount(subAccount)}>{tree}</SubAccountContext.Provider>;
    if (wholesalers) {
      tree = <WholesalersContext.Provider value={fakeWholesalers(wholesalers)}>{tree}</WholesalersContext.Provider>;
    }
    if (partners) tree = <PartnersContext.Provider value={fakePartners(partners)}>{tree}</PartnersContext.Provider>;
    if (management) {
      tree = <ManagementContext.Provider value={fakeManagement(management)}>{tree}</ManagementContext.Provider>;
    }
    return <>{tree}</>;
  };
}

/**
 * Renders `ui` inside a MemoryRouter, the app's i18n instance, branding and whichever console
 * contexts the test overrides (with `vi.fn()` defaults for everything not overridden).
 * Returns RTL's result plus a `user` from `userEvent.setup({ delay: null })`.
 */
export function renderWithProviders(ui: ReactElement, options: ProvidersOptions & Omit<RenderOptions, 'wrapper'> = {}) {
  const { route, path, routes, management, partners, wholesalers, subAccount, branding, ...renderOptions } = options;
  const user = userEvent.setup({ delay: null });
  const wrapper = buildWrapper({ route, path, routes, management, partners, wholesalers, subAccount, branding });
  return { user, ...render(ui, { wrapper, ...renderOptions }) };
}
