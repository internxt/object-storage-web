import axios, { InternalAxiosRequestConfig } from 'axios';
import { managementAuthService } from '../services/management-auth.service';
import notificationsService from '../../services/notifications.service';
import { isReauthRequiredError } from '../../utils/apiError';
import { markReauthCancelled, requestReauth } from './management-reauth';

type RetriableConfig = InternalAxiosRequestConfig & { _reauthRetried?: boolean };

const isAccessSessionExpired = async (): Promise<boolean> => {
  const probe = await fetch('/', { redirect: 'manual' });
  return probe.type === 'opaqueredirect';
};

const managementAxios = axios.create({
  baseURL: '/api',
});

managementAxios.interceptors.request.use((config) => {
  const token = managementAuthService.getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

managementAxios.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (!error.response && (await isAccessSessionExpired())) {
      window.location.reload();
    }

    if (error.response?.status === 401 && !window.location.pathname.endsWith('/login')) {
      managementAuthService.logOut();
      notificationsService.error({ text: 'Session expired. Please log in again.' });
      window.location.href = '/management/login';
    }

    const config = error.config as RetriableConfig | undefined;
    if (isReauthRequiredError(error) && config && !config._reauthRetried) {
      const confirmed = await requestReauth();
      if (!confirmed) {
        markReauthCancelled(error);
        throw error;
      }
      config._reauthRetried = true;
      return managementAxios(config);
    }

    throw error;
  },
);

export default managementAxios;
