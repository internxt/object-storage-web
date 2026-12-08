import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { subAccountS3Session } from './sub-account-s3-session';
import { subAccountAuthService } from './sub-account-auth.service';
import { fakeJwtExpiringIn } from '../../testing/fake-jwt';
import { subAccountS3CredentialsService, S3Credentials } from './sub-account-s3-credentials.service';

const credentials: S3Credentials = {
  accessKeyId: 'AKIA',
  secretAccessKey: 'secret',
  endpoint: 'https://s3.example.com',
  region: 'us-east-1',
  createdAt: '2026-01-01',
};

const regenerated: S3Credentials = { ...credentials, accessKeyId: 'AKIB', secretAccessKey: 'secret-2' };

describe('subAccountS3Session', () => {
  beforeEach(() => {
    subAccountAuthService.setToken(fakeJwtExpiringIn(3600));
  });

  afterEach(() => {
    subAccountS3Session.clear();
    localStorage.clear();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('when the login changes', () => {
    test('when the token has expired, then nothing cached is served and the API is asked again', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      subAccountAuthService.setToken(fakeJwtExpiringIn(60));
      const getCredentials = vi.spyOn(subAccountS3CredentialsService, 'getCredentials').mockResolvedValue(credentials);
      await subAccountS3Session.loadCredentials('sa1', 'm1');

      vi.advanceTimersByTime(61_000);

      expect(subAccountS3Session.peekCredentials('sa1', 'm1')).toBeNull();
      await subAccountS3Session.loadCredentials('sa1', 'm1');
      expect(getCredentials).toHaveBeenCalledTimes(2);
    });

    test('when a different token is stored, then the previous login’s credentials are dropped', async () => {
      const nextLogin = { ...credentials };
      const getCredentials = vi
        .spyOn(subAccountS3CredentialsService, 'getCredentials')
        .mockResolvedValueOnce(credentials)
        .mockResolvedValueOnce(nextLogin);
      await subAccountS3Session.loadCredentials('sa1', 'm1');
      const previousClient = subAccountS3Session.getClient(credentials);

      subAccountAuthService.setToken(fakeJwtExpiringIn(3600, { memberId: 'm2' }));

      expect(subAccountS3Session.peekCredentials('sa1', 'm1')).toBeNull();
      await expect(subAccountS3Session.loadCredentials('sa1', 'm1')).resolves.toBe(nextLogin);
      expect(getCredentials).toHaveBeenCalledTimes(2);
      expect(subAccountS3Session.getClient(nextLogin)).not.toBe(previousClient);
    });

    test('when a page still holds the previous login’s credentials, then it keeps one stable client', async () => {
      vi.spyOn(subAccountS3CredentialsService, 'getCredentials').mockResolvedValue(credentials);
      await subAccountS3Session.loadCredentials('sa1', 'm1');
      const pageClient = subAccountS3Session.getClient(credentials);

      subAccountAuthService.setToken(fakeJwtExpiringIn(3600, { memberId: 'm2' }));
      subAccountS3Session.peekCredentials('sa1', 'm1');

      expect(subAccountS3Session.getClient(credentials)).toBe(pageClient);
    });

    test('when peeking under another login, then nothing is served and the cache is left untouched', async () => {
      const token = subAccountAuthService.getToken()!;
      vi.spyOn(subAccountS3CredentialsService, 'getCredentials').mockResolvedValue(credentials);
      await subAccountS3Session.loadCredentials('sa1', 'm1');

      subAccountAuthService.setToken(fakeJwtExpiringIn(3600, { memberId: 'm2' }));
      expect(subAccountS3Session.peekCredentials('sa1', 'm1')).toBeNull();

      subAccountAuthService.setToken(token);
      expect(subAccountS3Session.peekCredentials('sa1', 'm1')).toBe(credentials);
    });

    test('when there is no token, then nothing is cached', async () => {
      localStorage.clear();
      const getCredentials = vi.spyOn(subAccountS3CredentialsService, 'getCredentials').mockResolvedValue(credentials);

      await subAccountS3Session.loadCredentials('sa1', 'm1');

      expect(subAccountS3Session.peekCredentials('sa1', 'm1')).toBeNull();
      await subAccountS3Session.loadCredentials('sa1', 'm1');
      expect(getCredentials).toHaveBeenCalledTimes(2);
    });
  });

  test('when several pages ask for the same member, then the credentials are fetched once', async () => {
    const getCredentials = vi.spyOn(subAccountS3CredentialsService, 'getCredentials').mockResolvedValue(credentials);

    const [first, second] = await Promise.all([
      subAccountS3Session.loadCredentials('sa1', 'm1'),
      subAccountS3Session.loadCredentials('sa1', 'm1'),
    ]);
    const later = await subAccountS3Session.loadCredentials('sa1', 'm1');

    expect(getCredentials).toHaveBeenCalledTimes(1);
    expect(first).toBe(credentials);
    expect(second).toBe(credentials);
    expect(later).toBe(credentials);
    expect(subAccountS3Session.peekCredentials('sa1', 'm1')).toBe(credentials);
  });

  test('when fetching the credentials fails, then the next load asks the API again', async () => {
    const failure = new Error('forbidden');
    const getCredentials = vi
      .spyOn(subAccountS3CredentialsService, 'getCredentials')
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce(credentials);

    await expect(subAccountS3Session.loadCredentials('sa1', 'm1')).rejects.toBe(failure);
    expect(subAccountS3Session.peekCredentials('sa1', 'm1')).toBeNull();

    await expect(subAccountS3Session.loadCredentials('sa1', 'm1')).resolves.toBe(credentials);
    expect(getCredentials).toHaveBeenCalledTimes(2);
  });

  test('when the session is cleared, then the credentials are fetched again', async () => {
    const getCredentials = vi.spyOn(subAccountS3CredentialsService, 'getCredentials').mockResolvedValue(credentials);

    await subAccountS3Session.loadCredentials('sa1', 'm1');
    subAccountS3Session.clear();
    await subAccountS3Session.loadCredentials('sa1', 'm1');

    expect(getCredentials).toHaveBeenCalledTimes(2);
  });

  test('when the session is cleared while a fetch is in flight, then its result is not cached', async () => {
    let resolveFetch: (value: S3Credentials) => void = () => {};
    vi.spyOn(subAccountS3CredentialsService, 'getCredentials').mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFetch = resolve;
      }),
    );

    const pending = subAccountS3Session.loadCredentials('sa1', 'm1');
    subAccountS3Session.clear();
    resolveFetch(credentials);
    await pending;

    expect(subAccountS3Session.peekCredentials('sa1', 'm1')).toBeNull();
  });

  test('when the keys are regenerated, then later loads get the new keys and a new client', async () => {
    const getCredentials = vi.spyOn(subAccountS3CredentialsService, 'getCredentials').mockResolvedValue(credentials);
    await subAccountS3Session.loadCredentials('sa1', 'm1');
    const oldClient = subAccountS3Session.getClient(credentials);

    vi.spyOn(subAccountS3CredentialsService, 'regenerateCredentials').mockResolvedValue(regenerated);

    await expect(subAccountS3Session.regenerateCredentials('sa1', 'm1')).resolves.toBe(regenerated);

    await expect(subAccountS3Session.loadCredentials('sa1', 'm1')).resolves.toBe(regenerated);
    expect(getCredentials).toHaveBeenCalledTimes(1);
    expect(subAccountS3Session.getClient(regenerated)).not.toBe(oldClient);
  });

  test('when regenerating the keys fails, then the cached keys and clients are kept', async () => {
    vi.spyOn(subAccountS3CredentialsService, 'getCredentials').mockResolvedValue(credentials);
    await subAccountS3Session.loadCredentials('sa1', 'm1');
    const client = subAccountS3Session.getClient(credentials);
    const failure = new Error('provider error');
    vi.spyOn(subAccountS3CredentialsService, 'regenerateCredentials').mockRejectedValue(failure);

    await expect(subAccountS3Session.regenerateCredentials('sa1', 'm1')).rejects.toBe(failure);

    expect(subAccountS3Session.peekCredentials('sa1', 'm1')).toBe(credentials);
    expect(subAccountS3Session.getClient(credentials)).toBe(client);
  });

  test('when the same keys and location are requested, then one client is shared', async () => {
    const regionalA = subAccountS3Session.getClient(credentials, { host: 's3.eu-central-1.example.com', region: 'eu' });
    const regionalB = subAccountS3Session.getClient(credentials, { host: 's3.eu-central-1.example.com', region: 'eu' });
    const defaultClient = subAccountS3Session.getClient(credentials);

    expect(regionalA).toBe(regionalB);
    expect(defaultClient).not.toBe(regionalA);
    expect(await defaultClient.config.region()).toBe('us-east-1');
    expect(await regionalA.config.region()).toBe('eu');
    const endpoint = await regionalA.config.endpoint?.();
    expect(endpoint?.hostname).toBe('s3.eu-central-1.example.com');
  });
});
