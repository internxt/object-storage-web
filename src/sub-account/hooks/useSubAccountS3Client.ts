import { useCallback, useEffect, useRef, useState } from 'react';
import { S3Client } from '@aws-sdk/client-s3';
import { subAccountS3CredentialsService, S3Credentials } from '../services/sub-account-s3-credentials.service';

interface S3ClientState {
  client: S3Client | null;
  credentials: S3Credentials | null;
  isLoading: boolean;
  error: Error | null;
}

interface S3ClientResult extends S3ClientState {
  retry: () => void;
}

export const useSubAccountS3Client = (entityId: string | null, memberId: string | null): S3ClientResult => {
  const [state, setState] = useState<S3ClientState>({
    client: null,
    credentials: null,
    isLoading: true,
    error: null,
  });
  const clientRef = useRef<S3Client | null>(null);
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

    subAccountS3CredentialsService
      .getCredentials(entityId, memberId)
      .then((credentials) => {
        if (clientRef.current) {
          clientRef.current.destroy();
        }
        const client = new S3Client({
          endpoint: credentials.endpoint,
          region: credentials.region,
          credentials: {
            accessKeyId: credentials.accessKeyId,
            secretAccessKey: credentials.secretAccessKey,
          },
          forcePathStyle: true,
        });
        clientRef.current = client;
        setState({ client, credentials, isLoading: false, error: null });
      })
      .catch((error) => {
        setState({ client: null, credentials: null, isLoading: false, error });
      });

    return () => {
      clientRef.current?.destroy();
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
