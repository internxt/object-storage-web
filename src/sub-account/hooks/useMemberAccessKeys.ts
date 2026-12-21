import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { subAccountS3CredentialsService, MemberAccessKey } from '../services/sub-account-s3-credentials.service';
import notificationsService from '../../services/notifications.service';
import { hasApiErrorStatus } from '../../utils/apiError';

const MAX_ACCESS_KEYS = 2;

export function useMemberAccessKeys(entityId: string, memberId: string) {
  const { t } = useTranslation('subaccount');
  const [accessKeys, setAccessKeys] = useState<MemberAccessKey[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchAccessKeys = useCallback(async () => {
    setIsLoading(true);
    try {
      setAccessKeys(await subAccountS3CredentialsService.listAccessKeys(entityId, memberId));
    } catch {
      notificationsService.error({ text: t('settings.accessKeys.loadFailed') });
    } finally {
      setIsLoading(false);
    }
  }, [entityId, memberId, t]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchAccessKeys();
  }, [fetchAccessKeys]);

  const generate = async () => {
    setIsGenerating(true);
    try {
      await subAccountS3CredentialsService.createAccessKey(entityId, memberId);
      notificationsService.success({ text: t('settings.accessKeys.generated') });
      await fetchAccessKeys();
    } catch (err) {
      const text = hasApiErrorStatus(err, 409)
        ? t('settings.accessKeys.generateLimitReached')
        : t('settings.accessKeys.generateFailed');
      notificationsService.error({ text });
    } finally {
      setIsGenerating(false);
    }
  };

  const regenerate = async (): Promise<boolean> => {
    setIsRegenerating(true);
    try {
      await subAccountS3CredentialsService.regenerateCredentials(entityId, memberId);
      notificationsService.success({ text: t('settings.accessKeys.regenerated') });
      await fetchAccessKeys();
      return true;
    } catch {
      notificationsService.error({ text: t('settings.accessKeys.regenerateFailed') });
      return false;
    } finally {
      setIsRegenerating(false);
    }
  };

  const remove = async (accessKeyId: string): Promise<boolean> => {
    setIsDeleting(true);
    try {
      await subAccountS3CredentialsService.deleteAccessKey(entityId, memberId, accessKeyId);
      notificationsService.success({ text: t('settings.accessKeys.deleted') });
      await fetchAccessKeys();
      return true;
    } catch {
      notificationsService.error({ text: t('settings.accessKeys.deleteFailed') });
      return false;
    } finally {
      setIsDeleting(false);
    }
  };

  return {
    accessKeys,
    isLoading,
    isGenerating,
    isRegenerating,
    isDeleting,
    canGenerate: !isLoading && !isGenerating && accessKeys.length < MAX_ACCESS_KEYS,
    generate,
    regenerate,
    remove,
  };
}
