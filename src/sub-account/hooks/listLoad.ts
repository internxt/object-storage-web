import { useCallback } from 'react';
import { apiErrorMessage } from '../../utils/apiError';
import { s3ErrorMessage } from '../../services/s3.service';

export type ListStatus = 'loading' | 'error' | 'ready';

export const toListStatus = (isLoading: boolean, error: unknown): ListStatus => {
  if (error) return 'error';
  return isLoading ? 'loading' : 'ready';
};

interface S3ListLoadInput {
  credentialsError: unknown;
  retryCredentials: () => void;
  isLoading: boolean;
  listError: unknown;
  reload: () => void;
  fallbackMessage: string;
}

export const useS3ListLoad = ({
  credentialsError,
  retryCredentials,
  isLoading,
  listError,
  reload,
  fallbackMessage,
}: S3ListLoadInput) => {
  const error = credentialsError ?? listError;
  const retry = useCallback(
    () => (credentialsError ? retryCredentials() : reload()),
    [credentialsError, retryCredentials, reload],
  );
  const message = credentialsError
    ? apiErrorMessage(credentialsError, fallbackMessage)
    : s3ErrorMessage(listError, fallbackMessage);
  return { status: toListStatus(isLoading, error), error, message, retry };
};
