import dayjs from 'dayjs';
import subAccountAxios from '../core/sub-account-axios';
import { CaptchaUnavailableError, captchaService } from '../../services/captcha.service';
import { subAccountSsoService } from './sub-account-sso.service';

const TOKEN_KEY = 'subAccountToken';
const EMAIL_KEY = 'subAccountEmail';

function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

function removeToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

async function logIn(email: string, password: string, code?: string): Promise<void> {
  const response = await subAccountAxios.post<{ token: string }>('/subaccount/login', { email, password, code });
  setToken(response.data.token);
  localStorage.setItem(EMAIL_KEY, email);
}

async function logInWithSso(organizationName: string): Promise<void> {
  const { token, azureEmail } = await subAccountSsoService.loginWithAzure(organizationName);
  setToken(token);
  localStorage.setItem(EMAIL_KEY, azureEmail);
}

async function requestPasswordReset(email: string): Promise<void> {
  const captchaHeaders = await captchaService.tryGetHeaders('ForgotPassword');

  try {
    await subAccountAxios.post('/subaccount/forgot-password', { email }, { headers: captchaHeaders });
  } catch (err) {
    if (captchaService.isCaptchaRejection(err)) throw new CaptchaUnavailableError();
    throw err;
  }
}

async function resetPassword(token: string, newPassword: string): Promise<void> {
  await subAccountAxios.post('/subaccount/reset-password', { token, newPassword });
}

function getEmail(): string | null {
  return localStorage.getItem(EMAIL_KEY);
}

function logOut(): void {
  removeToken();
  localStorage.removeItem(EMAIL_KEY);
}

function getRole(): 'admin' | 'standard' | null {
  const token = getToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.role ?? null;
  } catch {
    return null;
  }
}

function getMemberId(): string | null {
  const token = getToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.memberId ?? null;
  } catch {
    return null;
  }
}

function getEntityId(): string | null {
  const token = getToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.entityId ?? null;
  } catch {
    return null;
  }
}

function getSsoEnabled(): boolean {
  const token = getToken();
  if (!token) return false;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.ssoEnabled === true;
  } catch {
    return false;
  }
}

function getAuditLogEnabled(): boolean {
  const token = getToken();
  if (!token) return false;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.auditLogEnabled === true;
  } catch {
    return false;
  }
}

function getPartnerId(): string | null {
  const token = getToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.partnerId ?? null;
  } catch {
    return null;
  }
}

function isTokenExpired(token: string): boolean {
  try {
    const { exp } = JSON.parse(atob(token.split('.')[1]));
    return typeof exp !== 'number' || !dayjs().isBefore(dayjs.unix(exp));
  } catch {
    return true;
  }
}

function getEntityCreatedAt(): string | null {
  const token = getToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.entityCreatedAt ?? null;
  } catch {
    return null;
  }
}

export const subAccountAuthService = {
  logIn,
  logInWithSso,
  logOut,
  requestPasswordReset,
  resetPassword,
  getToken,
  setToken,
  getRole,
  getMemberId,
  getEntityId,
  getSsoEnabled,
  getAuditLogEnabled,
  getPartnerId,
  getEntityCreatedAt,
  getEmail,
  isTokenExpired,
};
