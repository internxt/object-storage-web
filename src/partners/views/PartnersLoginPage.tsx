import { useTranslation } from 'react-i18next';
import { LoginPageView } from '../../components/auth/LoginPageView';
import { usePartners } from '../context/usePartners';
import { useSubAccountBranding } from '../../sub-account/context/SubAccountBrandingContext/useSubAccountBranding';
import { apiErrorCode } from '../../utils/apiError';

export const PartnersLoginPage = () => {
  const { t } = useTranslation('common');
  const { isAuthenticated, logIn } = usePartners();
  const { branding, styles } = useSubAccountBranding();

  const mapLoginError = (error: unknown): string | undefined => {
    if (apiErrorCode(error) === 'ACCOUNT_SUSPENDED') {
      return t('login.accountSuspended');
    }
    return undefined;
  };

  return (
    <LoginPageView
      consoleTitle="Partners Console"
      rightHeadline={
        <>
          Object Storage
          <br />
          Partners
        </>
      }
      rightDescription="Manage your sub-accounts, monitor storage usage, and control your partner infrastructure from one place."
      rightFeaturePills={['Sub-account management', 'Usage monitoring', 'Storage analytics']}
      isAuthenticated={isAuthenticated}
      logIn={logIn}
      redirectTo="/partners/sub-accounts"
      branding={{ logoUrl: branding.logoUrl, styles: branding.primaryColor ? styles : undefined }}
      mapLoginError={mapLoginError}
      forgotPasswordPath="/partners/forgot-password"
      supportsTwoFactor
    />
  );
};
