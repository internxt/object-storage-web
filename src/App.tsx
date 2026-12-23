import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthRoute } from './components/AuthRoute';
import { BucketsPage } from './views/BucketsPage';
import { LoginPage } from './views/LoginPage';
import { UsagePage } from './views/UsagePage';
import { SettingsPage } from './views/settings/Settings';
import { UserProvider } from './context/userContext';
import { ManagementProvider } from './management/context/managementContext';
import { ManagementLoginPage } from './management/views/ManagementLoginPage';
import { AccountsPage } from './management/views/AccountsPage';
import { ManagementSubAccountDetailPage } from './management/views/ManagementSubAccountDetailPage';
import { PartnersPage } from './management/views/PartnersPage';
import { PartnerDetailPage } from './management/views/PartnerDetailPage';
import { WholesalersPage } from './management/views/WholesalersPage';
import { WholesalerDetailPage } from './management/views/WholesalerDetailPage';
import { ManagementSettingsPage } from './management/views/ManagementSettingsPage';
import { ManagementAuthRoute } from './management/components/ManagementAuthRoute';
import { PartnersProvider } from './partners/context/partnersContext';
import { PartnersLoginPage } from './partners/views/PartnersLoginPage';
import { PartnersAuthRoute } from './partners/components/PartnersAuthRoute';
import { PartnersSubAccountsPage } from './partners/views/PartnersSubAccountsPage';
import { PartnersSubAccountDetailPage } from './partners/views/PartnersSubAccountDetailPage';
import { PartnersSettingsPage } from './partners/views/PartnersSettingsPage';
import { SubAccountProvider } from './sub-account/context/SubAccountContext';
import { SubAccountLoginPage } from './sub-account/views/SubAccountLoginPage';
import { SubAccountAuthRoute } from './sub-account/components/SubAccountAuthRoute';
import { SubAccountBucketsPage } from './sub-account/views/SubAccountBucketsPage';
import { SubAccountBucketDetailPage } from './sub-account/views/SubAccountBucketDetailPage';
import { SubAccountUsagePage } from './sub-account/views/SubAccountUsagePage';
import { SubAccountSharedPage } from './sub-account/views/SubAccountSharedPage';
import { SubAccountSettingsPage } from './sub-account/views/SubAccountSettingsPage';
import { PartnersForgotPasswordPage } from './partners/views/PartnersForgotPasswordPage';
import { SubAccountForgotPasswordPage } from './sub-account/views/SubAccountForgotPasswordPage';
import { PartnersResetPasswordPage } from './partners/views/PartnersResetPasswordPage';
import { SubAccountResetPasswordPage } from './sub-account/views/SubAccountResetPasswordPage';
import { SharePage } from './views/SharePage';
import { NotFoundPage } from './views/NotFoundPage';
import { getConsoleLoginPath, resolveConsoleArea } from './utils/notFoundDestination';
import { SubAccountBrandingProvider } from './sub-account/context/SubAccountBrandingContext/SubAccountBrandingContext';
import { WholesalersProvider } from './wholesalers/context/wholesalersContext';
import { WholesalersLoginPage } from './wholesalers/views/WholesalersLoginPage';
import { WholesalersAuthRoute } from './wholesalers/components/WholesalersAuthRoute';
import { WholesalersPartnersPage } from './wholesalers/views/WholesalersPartnersPage';
import { WholesalersPartnerDetailPage } from './wholesalers/views/WholesalersPartnerDetailPage';
import { WholesalersSettingsPage } from './wholesalers/views/WholesalersSettingsPage';
import { WholesalersForgotPasswordPage } from './wholesalers/views/WholesalersForgotPasswordPage';
import { WholesalersResetPasswordPage } from './wholesalers/views/WholesalersResetPasswordPage';

function getLoginPathForHost(): string {
  return getConsoleLoginPath(resolveConsoleArea('/', window.location.hostname));
}

export function App() {
  return (
    <UserProvider>
      <ManagementProvider>
        <PartnersProvider>
          <WholesalersProvider>
            <SubAccountProvider>
              <SubAccountBrandingProvider>
                <Router>
                  <Routes>
                    <Route path="/login" element={<LoginPage />} />

                    <Route element={<AuthRoute />}>
                      <Route path="/buckets" element={<BucketsPage />} />
                      <Route path="/settings/:tab" element={<SettingsPage />} />
                      <Route path="/usage" element={<UsagePage />} />
                    </Route>

                    <Route path="/" element={<Navigate to={getLoginPathForHost()} />} />

                    {/* Share links */}
                    <Route path="/share/:token" element={<SharePage />} />

                    {/* Management console */}
                    <Route path="/management/login" element={<ManagementLoginPage />} />
                    <Route element={<ManagementAuthRoute />}>
                      <Route path="/management/accounts" element={<AccountsPage />} />
                      <Route path="/management/accounts/:id" element={<ManagementSubAccountDetailPage />} />
                      <Route path="/management/partners" element={<PartnersPage />} />
                      <Route path="/management/partners/:id" element={<PartnerDetailPage />} />
                      <Route path="/management/wholesalers" element={<WholesalersPage />} />
                      <Route path="/management/wholesalers/:id" element={<WholesalerDetailPage />} />
                      <Route path="/management/settings" element={<ManagementSettingsPage />} />
                    </Route>
                    <Route path="/management" element={<Navigate to="/management/accounts" />} />

                    {/* Partners console */}
                    <Route path="/partners/login" element={<PartnersLoginPage />} />
                    <Route path="/partners/forgot-password" element={<PartnersForgotPasswordPage />} />
                    <Route path="/partners/reset-password" element={<PartnersResetPasswordPage />} />
                    <Route element={<PartnersAuthRoute />}>
                      <Route path="/partners" element={<Navigate to="/partners/sub-accounts" />} />
                      <Route path="/partners/sub-accounts" element={<PartnersSubAccountsPage />} />
                      <Route path="/partners/sub-accounts/:id" element={<PartnersSubAccountDetailPage />} />
                      <Route path="/partners/settings" element={<PartnersSettingsPage />} />
                    </Route>

                    {/* Wholesalers console — hidden behind a feature flag until the panel ships */}
                    {import.meta.env.VITE_ENABLE_WHOLESALER_PANEL === 'true' && (
                      <>
                        <Route path="/wholesalers/login" element={<WholesalersLoginPage />} />
                        <Route path="/wholesalers/forgot-password" element={<WholesalersForgotPasswordPage />} />
                        <Route path="/wholesalers/reset-password" element={<WholesalersResetPasswordPage />} />
                        <Route element={<WholesalersAuthRoute />}>
                          <Route path="/wholesalers" element={<Navigate to="/wholesalers/partners" />} />
                          <Route path="/wholesalers/partners" element={<WholesalersPartnersPage />} />
                          <Route path="/wholesalers/partners/:id" element={<WholesalersPartnerDetailPage />} />
                          <Route path="/wholesalers/settings" element={<WholesalersSettingsPage />} />
                        </Route>
                      </>
                    )}

                    {/* Sub-account console */}
                    <Route path="/subaccount/login" element={<SubAccountLoginPage />} />
                    <Route path="/subaccount/forgot-password" element={<SubAccountForgotPasswordPage />} />
                    <Route path="/subaccount/reset-password" element={<SubAccountResetPasswordPage />} />
                    <Route element={<SubAccountAuthRoute />}>
                      <Route path="/subaccount/buckets" element={<SubAccountBucketsPage />} />
                      <Route path="/subaccount/buckets/:bucketName" element={<SubAccountBucketDetailPage />} />
                      <Route path="/subaccount/usage" element={<SubAccountUsagePage />} />
                      <Route path="/subaccount/shared" element={<SubAccountSharedPage />} />
                      <Route path="/subaccount/settings" element={<SubAccountSettingsPage />} />
                    </Route>
                    <Route path="/subaccount" element={<Navigate to="/subaccount/buckets" />} />

                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </Router>
              </SubAccountBrandingProvider>
            </SubAccountProvider>
          </WholesalersProvider>
        </PartnersProvider>
      </ManagementProvider>
    </UserProvider>
  );
}
