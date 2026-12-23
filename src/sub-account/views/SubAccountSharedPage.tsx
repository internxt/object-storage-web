import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import notificationsService from '../../services/notifications.service';
import { apiErrorMessage } from '../../utils/apiError';
import Dialog from '../../components/Dialog';
import { Pagination } from '../../components/Pagination';
import { useSubAccount } from '../context/useSubAccount';
import { shareService, ShareListItem } from '../services/share.service';
import { usePublicSharingEnabled } from '../hooks/usePublicSharingEnabled';
import { SharesTable } from '../components/shares/SharesTable';
import { shareResourcePath } from '../components/shares/constants';
import { toListStatus } from '../hooks/listLoad';

const PAGE_SIZE_OPTIONS = [25, 50, 100];
const DEFAULT_PAGE_SIZE = 100;

export const SubAccountSharedPage = () => {
  const { t } = useTranslation('subaccount');
  const { entityId, memberId, isAdmin } = useSubAccount();

  const [shares, setShares] = useState<ShareListItem[]>([]);
  const isPublicSharingEnabled = usePublicSharingEnabled(entityId).isEnabled === true;
  const [isTogglingVisibility, setIsTogglingVisibility] = useState(false);
  const [isLoading, setIsLoading] = useState(Boolean(entityId));
  const [loadError, setLoadError] = useState<unknown>(null);
  const [search, setSearch] = useState('');
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [shareToRevoke, setShareToRevoke] = useState<ShareListItem | null>(null);
  const [isRevoking, setIsRevoking] = useState(false);

  const confirmRevoke = async () => {
    if (!shareToRevoke || !entityId) return;
    setIsRevoking(true);
    try {
      await shareService.revokeShare(entityId, shareToRevoke.id);
      setShares((prev) => prev.filter((share) => share.id !== shareToRevoke.id));
      notificationsService.success({ text: t('shares.revokeSuccess') });
      setShareToRevoke(null);
    } catch (err) {
      notificationsService.error({ text: apiErrorMessage(err, t('shares.revokeError')) });
    } finally {
      setIsRevoking(false);
    }
  };

  const loadShares = useCallback(() => {
    if (!entityId) return;
    setIsLoading(true);
    setLoadError(null);
    shareService
      .listShares(entityId)
      .then(setShares)
      .catch(setLoadError)
      .finally(() => setIsLoading(false));
  }, [entityId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadShares();
  }, [loadShares]);

  const canToggleVisibility = (share: ShareListItem) =>
    isPublicSharingEnabled && (isAdmin || share.memberId === memberId);

  const toggleVisibility = async (share: ShareListItem) => {
    if (!entityId || isTogglingVisibility) return;
    const isPublic = !share.isPublic;
    setIsTogglingVisibility(true);
    try {
      await shareService.updateShareVisibility(entityId, share.id, isPublic);
      setShares((prev) => prev.map((item) => (item.id === share.id ? { ...item, isPublic } : item)));
      notificationsService.success({ text: t(isPublic ? 'shares.madePublic' : 'shares.madeMembersOnly') });
    } catch (err) {
      notificationsService.error({ text: apiErrorMessage(err, t('shares.visibilityError')) });
    } finally {
      setIsTogglingVisibility(false);
    }
  };

  const onSearchChange = (value: string) => {
    setSearch(value);
    setPageNumber(1);
  };

  const onPageSizeChange = (size: number) => {
    setPageSize(size);
    setPageNumber(1);
  };

  const filteredShares = useMemo(() => {
    const query = search.toLowerCase().trim();
    if (!query) return shares;
    return shares.filter(
      (share) => shareResourcePath(share).toLowerCase().includes(query) || share.creator.toLowerCase().includes(query),
    );
  }, [shares, search]);

  const pageCount = Math.max(1, Math.ceil(filteredShares.length / pageSize));

  useEffect(() => {
    if (pageNumber > pageCount) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPageNumber(pageCount);
    }
  }, [pageNumber, pageCount]);

  const pagedShares = useMemo(
    () => filteredShares.slice((pageNumber - 1) * pageSize, pageNumber * pageSize),
    [filteredShares, pageNumber, pageSize],
  );

  const revokeTargetPath = shareToRevoke ? shareResourcePath(shareToRevoke) : '';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        maxWidth: 1200,
        margin: '0 auto',
        width: '100%',
        padding: '8px 0 32px',
      }}
    >
      <SharesTable
        shares={pagedShares}
        totalCount={filteredShares.length}
        status={toListStatus(isLoading, loadError)}
        loadErrorMessage={apiErrorMessage(loadError, t('listStates.genericError'))}
        onRetry={loadShares}
        search={search}
        onSearchChange={onSearchChange}
        onRevoke={setShareToRevoke}
        canToggleVisibility={canToggleVisibility}
        onToggleVisibility={toggleVisibility}
      />
      <Pagination
        pageSize={pageSize}
        pageSizeOptions={PAGE_SIZE_OPTIONS}
        onPageSizeChange={onPageSizeChange}
        pageNumber={pageNumber}
        hasPrevPage={pageNumber > 1}
        hasNextPage={pageNumber < pageCount}
        onPrev={() => setPageNumber((n) => Math.max(1, n - 1))}
        onNext={() => setPageNumber((n) => Math.min(pageCount, n + 1))}
        isLoading={isLoading}
      />
      <Dialog
        isOpen={!!shareToRevoke}
        onClose={() => setShareToRevoke(null)}
        onPrimaryAction={confirmRevoke}
        onSecondaryAction={() => setShareToRevoke(null)}
        isLoading={isRevoking}
        primaryAction={t('shares.revokeConfirm')}
        secondaryAction={t('actions.cancel')}
        primaryActionColor="danger"
        title={t('shares.revokeTitle')}
        subtitle={t('shares.revokeSubtitle', { path: revokeTargetPath })}
      />
    </div>
  );
};
