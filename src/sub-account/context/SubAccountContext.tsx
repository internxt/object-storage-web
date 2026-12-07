import { useState, ReactNode, useMemo, useCallback } from 'react';
import { subAccountAuthService } from '../services/sub-account-auth.service';
import { subAccountS3Session } from '../services/sub-account-s3-session';
import { SubAccountContext } from './useSubAccount';

export const SubAccountProvider = ({ children }: { children: ReactNode }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(() => !!subAccountAuthService.getToken());
  const [isAdmin, setIsAdmin] = useState(() => subAccountAuthService.getRole() === 'admin');
  const [ssoEnabled, setSsoEnabled] = useState(() => subAccountAuthService.getSsoEnabled());
  const [auditLogEnabled, setAuditLogEnabled] = useState(() => subAccountAuthService.getAuditLogEnabled());
  const [memberId, setMemberId] = useState(() => subAccountAuthService.getMemberId());
  const [entityId, setEntityId] = useState(() => subAccountAuthService.getEntityId());
  const [partnerId, setPartnerId] = useState(() => subAccountAuthService.getPartnerId());
  const [entityCreatedAt, setEntityCreatedAt] = useState(() => subAccountAuthService.getEntityCreatedAt());
  const [email, setEmail] = useState(() => subAccountAuthService.getEmail());

  const refreshClaims = () => {
    setIsAuthenticated(!!subAccountAuthService.getToken());
    setIsAdmin(subAccountAuthService.getRole() === 'admin');
    setSsoEnabled(subAccountAuthService.getSsoEnabled());
    setAuditLogEnabled(subAccountAuthService.getAuditLogEnabled());
    setMemberId(subAccountAuthService.getMemberId());
    setEntityId(subAccountAuthService.getEntityId());
    setPartnerId(subAccountAuthService.getPartnerId());
    setEntityCreatedAt(subAccountAuthService.getEntityCreatedAt());
    setEmail(subAccountAuthService.getEmail());
  };

  const logIn = useCallback(async (email: string, password: string, code?: string) => {
    await subAccountAuthService.logIn(email, password, code);
    refreshClaims();
  }, []);

  const logInWithSso = useCallback(async (organizationName: string) => {
    await subAccountAuthService.logInWithSso(organizationName);
    refreshClaims();
  }, []);

  const logOut = () => {
    subAccountAuthService.logOut();
    subAccountS3Session.clear();
    setIsAuthenticated(false);
    setIsAdmin(false);
    setSsoEnabled(false);
    setAuditLogEnabled(false);
    setMemberId(null);
    setEntityId(null);
    setPartnerId(null);
    setEntityCreatedAt(null);
    setEmail(null);
  };

  const value = useMemo(
    () => ({
      isAuthenticated,
      isAdmin,
      ssoEnabled,
      auditLogEnabled,
      memberId,
      entityId,
      partnerId,
      entityCreatedAt,
      email,
      logIn,
      logInWithSso,
      refreshClaims,
      logOut,
    }),
    [
      isAuthenticated,
      isAdmin,
      ssoEnabled,
      auditLogEnabled,
      memberId,
      entityId,
      partnerId,
      entityCreatedAt,
      email,
      logIn,
      logInWithSso,
    ],
  );

  return <SubAccountContext.Provider value={value}>{children}</SubAccountContext.Provider>;
};
