import { useCallback, useEffect, useState } from 'react';
import { S3Client } from '@aws-sdk/client-s3';
import { S3Credentials } from '../services/sub-account-s3-credentials.service';
import { subAccountS3Session } from '../services/sub-account-s3-session';

interface S3ClientState {
  client: S3Client | null;
  credentials: S3Credentials | null;
  isLoading: boolean;
  error: Error | null;
}

interface S3ClientResult extends S3ClientState {
  retry: () => void;
}

const readyState = (credentials: S3Credentials): S3ClientState => ({
  client: subAccountS3Session.getClient(credentials),
  credentials,
  isLoading: false,
  error: null,
});

const initialState = (entityId: string | null, memberId: string | null): S3ClientState => {
  const cached = entityId && memberId ? subAccountS3Session.peekCredentials(entityId, memberId) : null;
  return cached ? readyState(cached) : { client: null, credentials: null, isLoading: true, error: null };
};

export const useSubAccountS3Client = (entityId: string | null, memberId: string | null): S3ClientResult => {
  const [state, setState] = useState<S3ClientState>(() => initialState(entityId, memberId));
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }));
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!entityId || !memberId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState({ client: null, credentials: null, isLoading: false, error: null });
      return;
    }

    let cancelled = false;
    subAccountS3Session
      .loadCredentials(entityId, memberId)
      .then((credentials) => {
        if (cancelled) return;
        setState((prev) => (prev.credentials === credentials && !prev.isLoading ? prev : readyState(credentials)));
      })
      .catch((error) => {
        if (!cancelled) setState({ client: null, credentials: null, isLoading: false, error });
      });

    return () => {
      cancelled = true;
    };
  }, [entityId, memberId, attempt]);

  return { ...state, retry };
};

export function useOnS3ClientReadyEffect(
  client: S3Client | null,
  effect: (client: S3Client) => void | (() => void),
  deps: unknown[],
) {
  useEffect(() => {
    if (!client) return undefined;
    return effect(client);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, ...deps]);
}
