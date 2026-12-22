import { S3Client } from '@aws-sdk/client-s3';
import { subAccountS3CredentialsService, S3Credentials } from './sub-account-s3-credentials.service';
import { subAccountAuthService } from './sub-account-auth.service';

export interface S3Location {
  host: string;
  region: string;
}

const resolvedCredentials = new Map<string, S3Credentials>();
const pendingCredentials = new Map<string, Promise<S3Credentials>>();
const clientsByCredentials = new WeakMap<S3Credentials, Map<string, S3Client>>();
let boundToken: string | null = null;

const memberKey = (entityId: string, memberId: string) => `${entityId}:${memberId}`;

const isBoundToCurrentLogin = () => {
  const token = subAccountAuthService.getToken();
  return !!token && token === boundToken && !subAccountAuthService.isTokenExpired(token);
};

const followLogin = () => {
  if (!isBoundToCurrentLogin()) {
    clear();
    boundToken = subAccountAuthService.getToken();
  }
};

const loadCredentials = (entityId: string, memberId: string): Promise<S3Credentials> => {
  followLogin();
  const key = memberKey(entityId, memberId);
  const resolved = resolvedCredentials.get(key);
  if (resolved) return Promise.resolve(resolved);
  const pending = pendingCredentials.get(key);
  if (pending) return pending;

  const isCurrent = () => pendingCredentials.get(key) === request;
  const request: Promise<S3Credentials> = subAccountS3CredentialsService
    .getCredentials(entityId, memberId)
    .then((credentials) => {
      if (isCurrent()) resolvedCredentials.set(key, credentials);
      return credentials;
    })
    .finally(() => {
      if (isCurrent()) pendingCredentials.delete(key);
    });
  pendingCredentials.set(key, request);
  return request;
};

const peekCredentials = (entityId: string, memberId: string): S3Credentials | null =>
  isBoundToCurrentLogin() ? (resolvedCredentials.get(memberKey(entityId, memberId)) ?? null) : null;

const replaceCredentials = (entityId: string, memberId: string, credentials: S3Credentials) => {
  followLogin();
  const key = memberKey(entityId, memberId);
  pendingCredentials.delete(key);
  resolvedCredentials.set(key, credentials);
};

const regenerateCredentials = async (entityId: string, memberId: string): Promise<S3Credentials> => {
  const credentials = await subAccountS3CredentialsService.regenerateCredentials(entityId, memberId);
  replaceCredentials(entityId, memberId, credentials);
  return credentials;
};

const getClient = (credentials: S3Credentials, location?: S3Location): S3Client => {
  const endpoint = location ? `https://${location.host}` : new URL(credentials.endpoint).origin;
  const region = location?.region ?? credentials.region;
  const locationKey = `${endpoint}|${region}`;

  let clients = clientsByCredentials.get(credentials);
  if (!clients) {
    clients = new Map();
    clientsByCredentials.set(credentials, clients);
  }
  let client = clients.get(locationKey);
  if (!client) {
    client = new S3Client({
      endpoint,
      region,
      credentials: { accessKeyId: credentials.accessKeyId, secretAccessKey: credentials.secretAccessKey },
      forcePathStyle: true,
    });
    clients.set(locationKey, client);
  }
  return client;
};

const clear = () => {
  pendingCredentials.clear();
  resolvedCredentials.clear();
};

export const subAccountS3Session = {
  loadCredentials,
  peekCredentials,
  regenerateCredentials,
  getClient,
  clear,
};
