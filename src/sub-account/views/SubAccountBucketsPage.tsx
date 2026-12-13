import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DotsThreeVerticalIcon, EyeIcon, HardDrivesIcon, PlusIcon, TrashIcon, WarningIcon } from '@phosphor-icons/react';
import { s3Service, RetentionMode } from '../../services/s3.service';
import notificationsService from '../../services/notifications.service';
import { SubAccountRegion } from '../../services/buckets.service';
import { isValidBucketName } from '../../utils/isBucketNameValid';
import { formatDate } from '../../utils/formatDate';
import Button from '../../components/Button';
import Input from '../../components/Input';
import Modal from '../../components/Modal';
import { Dropdown } from '../../components/Dropdown';
import { Switch } from '../../components/Switch';
import { useSubAccountS3Client, useOnS3ClientReadyEffect } from '../hooks/useSubAccountS3Client';
import { S3Client } from '@aws-sdk/client-s3';
import { useSubAccount } from '../context/useSubAccount';
import { T, shadow, text, form } from '../tokens';
import subAccountAxios from '../core/sub-account-axios';
import { S3Credentials } from '../services/sub-account-s3-credentials.service';
import { subAccountBucketsService } from '../services/sub-account-buckets.service';
import { apiErrorMessage, hasApiErrorStatus } from '../../utils/apiError';
import { Pagination } from '../../components/Pagination';
import { DeleteBucketConfirmModal } from '../components/DeleteBucketConfirmModal';
import { BucketLoggingSetup } from '../../components/buckets/BucketLoggingSetup';
import { RetentionModeOption, TimeScale } from '../../components/buckets/ObjectLockingControl';

// ─── Types ───────────────────────────────────────────────────────────────────

interface BucketRecord {
  name: string;
  regionSlug: string;
  creationDate?: Date;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const createRegionS3Client = (endpoint: string, region: string, credentials: S3Credentials) =>
  new S3Client({
    endpoint: `https://${endpoint}`,
    region,
    credentials: { accessKeyId: credentials.accessKeyId, secretAccessKey: credentials.secretAccessKey },
    forcePathStyle: true,
  });

// ─── StatStrip ────────────────────────────────────────────────────────────────

interface StatItem {
  label: string;
  value: string;
  hint: string;
}

const StatStrip = ({ stats }: { stats: StatItem[] }) => (
  <div
    style={{
      background: '#fff',
      border: `1px solid ${T.gray20}`,
      borderRadius: 12,
      boxShadow: shadow.sm,
      display: 'flex',
    }}
  >
    {stats.map((s, i) => (
      <div
        key={s.label}
        style={{
          flex: 1,
          padding: '20px 24px',
          borderLeft: i > 0 ? `1px solid ${T.gray20}` : 'none',
        }}
      >
        <p
          style={{
            fontSize: 12,
            fontWeight: 500,
            color: T.gray60,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            marginBottom: 6,
          }}
        >
          {s.label}
        </p>
        <p
          style={{
            fontSize: 30,
            fontWeight: 700,
            color: T.gray100,
            lineHeight: 1.2,
            marginBottom: 4,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {s.value}
        </p>
        <p style={{ fontSize: 13, color: T.gray50 }}>{s.hint}</p>
      </div>
    ))}
  </div>
);

// ─── BucketRow ────────────────────────────────────────────────────────────────

const GRID = '2fr 1.1fr 1fr 40px';

interface BucketRowProps {
  bucket: BucketRecord;
  regionName: string;
  onOpen: () => void;
  onDelete: () => void;
}

const BucketRow = ({ bucket, regionName, onOpen, onDelete }: BucketRowProps) => {
  const { t } = useTranslation('subaccount');
  const [isRowHovered, setIsRowHovered] = useState(false);
  const [isTriggerHovered, setIsTriggerHovered] = useState(false);

  return (
    <div
      role="row"
      style={{
        display: 'grid',
        gridTemplateColumns: GRID,
        alignItems: 'center',
        padding: '0 24px',
        height: 56,
        borderBottom: `1px solid ${T.gray15}`,
        background: isRowHovered ? T.gray5 : '#fff',
        cursor: 'pointer',
        transition: 'background 120ms',
        position: 'relative',
      }}
      onMouseEnter={() => setIsRowHovered(true)}
      onMouseLeave={() => setIsRowHovered(false)}
      onClick={onOpen}
    >
      {/* Name */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: 8,
            flexShrink: 0,
            background: `linear-gradient(135deg, ${T.primaryBg14} 0%, ${T.primaryBg6} 100%)`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <HardDrivesIcon size={16} color={T.primary} weight="duotone" />
        </div>
        <span
          style={{
            fontSize: 14,
            fontWeight: 500,
            color: `${T.primary}`,
            textDecoration: isRowHovered ? 'underline' : 'none',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {bucket.name}
        </span>
      </div>

      {/* Region */}
      <span style={{ fontSize: 14, color: T.gray80 }}>{regionName}</span>

      {/* Created */}
      <span style={{ fontSize: 14, color: T.gray60 }}>{formatDate(bucket.creationDate)}</span>

      {/* Actions */}
      <div style={{ display: 'flex', justifyContent: 'center' }} onClick={(e) => e.stopPropagation()}>
        {/* TODO: hide based on user permissions once available */}
        {isRowHovered && (
          <Dropdown
            button={
              <span
                aria-label={t('buckets.bucketActionsLabel')}
                title={t('buckets.bucketActionsLabel')}
                onMouseEnter={() => setIsTriggerHovered(true)}
                onMouseLeave={() => setIsTriggerHovered(false)}
                style={{
                  width: 32,
                  height: 32,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: isTriggerHovered ? T.gray10 : 'transparent',
                  borderRadius: 6,
                  color: T.gray60,
                }}
              >
                <DotsThreeVerticalIcon size={18} weight="bold" />
              </span>
            }
            items={[
              {
                label: t('buckets.view'),
                icon: <EyeIcon size={16} color={T.gray60} />,
                onClick: onOpen,
              },
              {
                label: t('buckets.deleteBucket'),
                icon: <TrashIcon size={16} color="#E50B00" />,
                onClick: onDelete,
              },
            ]}
          />
        )}
      </div>
    </div>
  );
};

// ─── BucketsTable ─────────────────────────────────────────────────────────────

interface BucketsTableProps {
  buckets: BucketRecord[];
  totalCount: number;
  regions: SubAccountRegion[];
  isLoading: boolean;
  search: string;
  onSearchChange: (v: string) => void;
  onOpen: (bucket: BucketRecord) => void;
  onDelete: (bucket: BucketRecord) => void;
  onCreateOpen: () => void;
}

const BucketsTable = ({
  buckets,
  totalCount,
  regions,
  isLoading,
  search,
  onSearchChange,
  onOpen,
  onDelete,
  onCreateOpen,
}: BucketsTableProps) => {
  const { t } = useTranslation('subaccount');
  const TABLE_HEADERS = [t('buckets.columnName'), t('buckets.columnRegion'), t('buckets.columnCreated'), ''];
  return (
    <div
      style={{
        background: '#fff',
        border: `1px solid ${T.gray20}`,
        borderRadius: 12,
        boxShadow: shadow.sm,
        overflow: 'hidden',
      }}
    >
      {/* Card header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '20px 24px',
          gap: 16,
        }}
      >
        <div>
          <p style={{ fontSize: 16, fontWeight: 600, color: T.gray100 }}>{t('buckets.title')}</p>
          <p style={{ fontSize: 13, color: T.gray50, marginTop: 2 }}>
            {t('buckets.totalCount', { count: totalCount })}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ width: 280 }}>
            <Input
              variant="search"
              placeholder={t('buckets.searchPlaceholder')}
              value={search}
              maxLength={63}
              onChange={onSearchChange}
              onClear={() => onSearchChange('')}
            />
          </div>
          {/* TODO: hide based on user permissions once available */}
          <button
            onClick={onCreateOpen}
            className="flex items-center gap-2 h-10 px-[18px] bg-[var(--primary,#0066FF)] text-[color:var(--sub-account-primary-contrast,#FFFFFF)] border-none rounded-lg cursor-pointer text-sm font-medium whitespace-nowrap"
          >
            <PlusIcon size={18} weight="bold" />
            {t('buckets.createBucket')}
          </button>
        </div>
      </div>

      {/* Table header */}
      <div
        role="row"
        style={{
          display: 'grid',
          gridTemplateColumns: GRID,
          padding: '10px 24px',
          background: T.gray5,
          borderTop: `1px solid ${T.gray15}`,
          borderBottom: `1px solid ${T.gray15}`,
        }}
      >
        {TABLE_HEADERS.map((h, i) => (
          <span
            key={i}
            style={{
              fontSize: 12,
              fontWeight: 500,
              color: T.gray60,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
            }}
          >
            {h}
          </span>
        ))}
      </div>

      {/* Body */}
      {isLoading ? (
        <div style={{ padding: '40px 24px', textAlign: 'center', color: T.gray50, fontSize: 14 }}>
          {t('buckets.loading')}
        </div>
      ) : buckets.length === 0 ? (
        <div style={{ padding: '56px 24px', textAlign: 'center' }}>
          <p style={{ fontSize: 14, fontWeight: 500, color: T.gray80 }}>{t('buckets.noBucketsFound')}</p>
          {search && <p style={{ fontSize: 13, color: T.gray50, marginTop: 4 }}>{t('buckets.tryDifferentSearch')}</p>}
        </div>
      ) : (
        buckets.map((b) => {
          const region = regions.find((r) => r.slug === b.regionSlug);
          return (
            <BucketRow
              key={b.name}
              bucket={b}
              regionName={region?.name ?? b.regionSlug ?? '—'}
              onOpen={() => onOpen(b)}
              onDelete={() => onDelete(b)}
            />
          );
        })
      )}
    </div>
  );
};

// ─── CreateBucketModal ────────────────────────────────────────────────────────

interface CreateBucketModalProps {
  isOpen: boolean;
  onClose: () => void;
  regions: SubAccountRegion[];
  credentials: S3Credentials | null;
  bucketNames: string[];
  onCreated: () => void;
  entityId: string | null;
  memberId: string | null;
}

const INITIAL_FORM_STATE = {
  bucketName: '',
  selectedRegionSlug: '',
  versioningEnabled: false,
  objectLockEnabled: false,
  defaultRetention: {
    enabled: false,
    mode: RetentionMode.GOVERNANCE as RetentionMode,
    scale: '' as TimeScale | '',
    value: '',
  },
  logging: { enabled: false, prefix: '', target: '' },
};

const CreateBucketModal = ({
  isOpen,
  onClose,
  regions,
  credentials,
  bucketNames,
  onCreated,
  entityId,
  memberId,
}: CreateBucketModalProps) => {
  const { t } = useTranslation('subaccount');
  const [formState, setFormState] = useState(INITIAL_FORM_STATE);
  const [isCreating, setIsCreating] = useState(false);

  const { bucketName, selectedRegionSlug, versioningEnabled, objectLockEnabled, defaultRetention, logging } = formState;
  const updateForm = (patch: Partial<typeof INITIAL_FORM_STATE>) => setFormState((prev) => ({ ...prev, ...patch }));
  const updateDefaultRetention = (patch: Partial<typeof INITIAL_FORM_STATE.defaultRetention>) =>
    updateForm({ defaultRetention: { ...defaultRetention, ...patch } });

  const canSubmitLogging = !logging.enabled || (!!logging.target && !!logging.prefix.trim());
  const retentionValue = Number(defaultRetention.value);
  const appliesDefaultRetention = objectLockEnabled && defaultRetention.enabled;
  const canSubmitRetention =
    !appliesDefaultRetention || (!!defaultRetention.scale && Number.isInteger(retentionValue) && retentionValue >= 1);

  useEffect(() => {
    if (isOpen) {
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFormState(INITIAL_FORM_STATE);
  }, [isOpen]);

  const onToggleVersioning = (enabled: boolean) => {
    updateForm({
      versioningEnabled: enabled,
      ...(enabled ? {} : { objectLockEnabled: false, defaultRetention: INITIAL_FORM_STATE.defaultRetention }),
    });
  };

  const selectedRegion = useMemo(
    () => regions.find((r) => r.slug === selectedRegionSlug) ?? regions[0] ?? null,
    [regions, selectedRegionSlug],
  );

  const handleCreate = async () => {
    if (!selectedRegion || !isValidBucketName(bucketName) || !credentials || !entityId || !memberId) {
      return;
    }
    setIsCreating(true);

    try {
      await subAccountBucketsService.createBucket(
        entityId,
        memberId,
        bucketName,
        selectedRegion.slug,
        objectLockEnabled,
      );
    } catch (err) {
      notificationsService.error({
        text: hasApiErrorStatus(err, 409)
          ? t('buckets.createModal.bucketNameTakenError')
          : apiErrorMessage(err, t('buckets.createModal.createError')),
      });
      setIsCreating(false);
      return;
    }

    const regionClient = createRegionS3Client(selectedRegion.endpoint, selectedRegion.slug, credentials);
    try {
      if (versioningEnabled) {
        try {
          await s3Service.setBucketVersioning(regionClient, bucketName, true);
        } catch (err) {
          notificationsService.error({ text: (err as Error).message });
        }
      }
      if (logging.enabled && logging.target) {
        try {
          await s3Service.setBucketLogging(regionClient, bucketName, true, logging.target, logging.prefix);
        } catch (err) {
          notificationsService.error({ text: (err as Error).message });
        }
      }
      if (appliesDefaultRetention && defaultRetention.scale) {
        try {
          await s3Service.setObjectLockConfig(
            regionClient,
            bucketName,
            defaultRetention.mode,
            defaultRetention.scale === 'days' ? retentionValue : undefined,
            defaultRetention.scale === 'years' ? retentionValue : undefined,
          );
        } catch {
          notificationsService.error({ text: t('buckets.createModal.defaultRetentionError') });
        }
      }
      onCreated();
      onClose();
    } catch (err) {
      notificationsService.error({ text: (err as Error).message });
    } finally {
      regionClient.destroy();
      setIsCreating(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    height: 40,
    padding: '0 12px',
    border: `1px solid ${T.gray20}`,
    borderRadius: 8,
    fontSize: 14,
    color: T.gray100,
    outline: 'none',
    background: T.gray10,
    width: '100%',
    boxSizing: 'border-box',
  };

  return (
    <Modal isOpen={isOpen} onClose={() => !isCreating && onClose()}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 400 }}>
        <p style={{ ...text.heading }}>{t('buckets.createModal.title')}</p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label htmlFor="new-bucket-name" style={{ ...text.label }}>
            {t('buckets.createModal.bucketNameLabel')}
          </label>
          <input
            id="new-bucket-name"
            type="text"
            placeholder={t('buckets.createModal.bucketNamePlaceholder')}
            value={bucketName}
            onChange={(e) => updateForm({ bucketName: e.target.value })}
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            autoFocus
            style={inputStyle}
          />
          <p
            style={{
              ...form.hint,
              marginTop: 0,
              color: bucketName && !isValidBucketName(bucketName) ? T.red : form.hint.color,
            }}
          >
            {t('buckets.createModal.bucketNameHint')}
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label htmlFor="new-bucket-region" style={{ ...text.label }}>
            {t('buckets.createModal.regionLabel')}
          </label>
          <select
            id="new-bucket-region"
            value={selectedRegion?.slug ?? ''}
            onChange={(e) => updateForm({ selectedRegionSlug: e.target.value })}
            style={{ ...inputStyle, cursor: 'pointer' }}
          >
            {regions.map((r) => (
              <option key={r.slug} value={r.slug}>
                {r.name}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ ...text.label }}>{t('buckets.createModal.versioningLabel')}</span>
            <Switch checked={versioningEnabled} onChange={onToggleVersioning} disabled={isCreating} />
          </div>
          <p style={{ fontSize: 13, color: T.gray60, margin: 0 }}>{t('buckets.createModal.versioningHint')}</p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ ...text.label }}>{t('buckets.createModal.objectLockLabel')}</span>
            <Switch
              checked={objectLockEnabled}
              onChange={(enabled) =>
                updateForm({
                  objectLockEnabled: enabled,
                  ...(enabled ? {} : { defaultRetention: INITIAL_FORM_STATE.defaultRetention }),
                })
              }
              disabled={isCreating || !versioningEnabled}
            />
          </div>
          <p style={{ fontSize: 13, color: T.gray60, margin: 0 }}>
            {!versioningEnabled ? t('buckets.createModal.objectLockVersioningRequired') : ''}
            {t('buckets.createModal.objectLockHint')}
          </p>
          <div role="note" className="flex items-start gap-2 rounded-lg border border-orange/40 bg-orange/10 p-3">
            <WarningIcon size={16} weight="fill" className="mt-px shrink-0 text-orange" />
            <p className="m-0 text-[13px] leading-normal text-gray-100">
              <strong>{t('buckets.createModal.objectLockWarningTitle')}</strong>{' '}
              {t('buckets.createModal.objectLockWarning')}
            </p>
          </div>

          {objectLockEnabled && (
            <div className="flex flex-col gap-3 pt-1">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={defaultRetention.enabled}
                  disabled={isCreating}
                  onChange={(e) => updateDefaultRetention({ enabled: e.target.checked })}
                  className="cursor-pointer"
                />
                <span className="text-sm font-medium text-gray-100">
                  {t('buckets.createModal.defaultRetentionLabel')}
                </span>
              </label>

              {defaultRetention.enabled && (
                <>
                  <p className="m-0 text-[13px] text-gray-60">{t('objectLockingControl.applyNoticeDescription')}</p>
                  <RetentionModeOption
                    title={t('objectLockingControl.governanceModeTitle')}
                    description={t('objectLockingControl.governanceDescription')}
                    selected={defaultRetention.mode === RetentionMode.GOVERNANCE}
                    disabled={isCreating}
                    onSelect={() => updateDefaultRetention({ mode: RetentionMode.GOVERNANCE })}
                  />
                  <RetentionModeOption
                    title={t('objectLockingControl.complianceModeTitle')}
                    description={t('objectLockingControl.complianceDescription')}
                    selected={defaultRetention.mode === RetentionMode.COMPLIANCE}
                    disabled={isCreating}
                    onSelect={() => updateDefaultRetention({ mode: RetentionMode.COMPLIANCE })}
                  />
                  <div className="flex gap-3">
                    <div className="flex flex-1 flex-col gap-1.5">
                      <label htmlFor="new-bucket-retention-scale" className="text-xs text-gray-60">
                        {t('objectLockingControl.timeScaleLabel')}
                      </label>
                      <select
                        id="new-bucket-retention-scale"
                        value={defaultRetention.scale}
                        disabled={isCreating}
                        onChange={(e) => updateDefaultRetention({ scale: e.target.value as TimeScale })}
                        style={{ ...inputStyle, cursor: 'pointer' }}
                      >
                        <option value="" disabled>
                          {t('objectLockingControl.selectTimeScale')}
                        </option>
                        <option value="days">{t('objectLockingControl.days')}</option>
                        <option value="years">{t('objectLockingControl.years')}</option>
                      </select>
                    </div>
                    <div className="flex flex-1 flex-col gap-1.5">
                      <label htmlFor="new-bucket-retention-value" className="text-xs text-gray-60">
                        {t('objectLockingControl.retentionTimeLabel')}
                      </label>
                      <input
                        id="new-bucket-retention-value"
                        type="number"
                        min={1}
                        step={1}
                        value={defaultRetention.value}
                        disabled={isCreating}
                        onChange={(e) => updateDefaultRetention({ value: e.target.value })}
                        style={inputStyle}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <BucketLoggingSetup
          enabled={logging.enabled}
          prefix={logging.prefix}
          target={logging.target}
          buckets={bucketNames}
          disabled={isCreating}
          onEnabledChange={(enabled) => updateForm({ logging: { ...logging, enabled } })}
          onPrefixChange={(prefix) => updateForm({ logging: { ...logging, prefix } })}
          onTargetChange={(target) => updateForm({ logging: { ...logging, target } })}
        />

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <Button variant="secondary" type="button" onClick={onClose} disabled={isCreating}>
            {t('actions.cancel')}
          </Button>
          <Button
            type="button"
            disabled={
              !isValidBucketName(bucketName) ||
              !selectedRegion ||
              !canSubmitLogging ||
              !canSubmitRetention ||
              isCreating
            }
            loading={isCreating}
            onClick={handleCreate}
          >
            {t('actions.create')}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export const SubAccountBucketsPage = () => {
  const { t } = useTranslation('subaccount');
  const navigate = useNavigate();
  const { entityId, memberId } = useSubAccount();
  const { client, credentials } = useSubAccountS3Client(entityId, memberId);

  const [allBuckets, setAllBuckets] = useState<BucketRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [regions, setRegions] = useState<SubAccountRegion[]>([]);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [bucketToDelete, setBucketToDelete] = useState<BucketRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize, setPageSize] = useState(100);
  const bucketsAbortRef = useRef<AbortController | null>(null);

  const onSearchChange = (value: string) => {
    setSearch(value);
    setPageNumber(1);
  };

  const onPageSizeChange = (size: number) => {
    setPageSize(size);
    setPageNumber(1);
  };

  const fetchRegions = () =>
    subAccountAxios
      .get<SubAccountRegion[]>('/subaccount/regions')
      .then((r) => setRegions(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});

  useEffect(() => {
    fetchRegions();
  }, []);

  const fetchAllBuckets = async (s3Client: S3Client, signal?: AbortSignal) => {
    const buckets: { name: string; region?: string; creationDate?: Date }[] = [];
    let continuationToken: string | undefined;
    let hasMore = true;
    while (hasMore) {
      const result = await s3Service.listBuckets(s3Client, continuationToken, 1000, undefined, signal);
      buckets.push(...result.buckets);
      hasMore = !!result.isTruncated && !!result.continuationToken;
      continuationToken = result.continuationToken;
    }
    return buckets;
  };

  const refreshBuckets = async (s3Client: S3Client) => {
    bucketsAbortRef.current?.abort();
    const controller = new AbortController();
    bucketsAbortRef.current = controller;

    setIsLoading(true);
    try {
      const buckets = await fetchAllBuckets(s3Client, controller.signal);
      setAllBuckets(
        buckets.map((bucket) => ({
          name: bucket.name,
          regionSlug: bucket.region ?? '',
          creationDate: bucket.creationDate,
        })),
      );
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        notificationsService.error({ text: (err as Error).message });
      }
    } finally {
      if (bucketsAbortRef.current === controller) {
        setIsLoading(false);
      }
    }
  };

  useOnS3ClientReadyEffect(
    client,
    (readyClient) => {
      refreshBuckets(readyClient);
    },
    [],
  );

  const { bucketNames, regionCount } = useMemo(() => {
    const names: string[] = [];
    const regionSlugs = new Set<string>();
    for (const bucket of allBuckets) {
      names.push(bucket.name);
      if (bucket.regionSlug) {
        regionSlugs.add(bucket.regionSlug);
      }
    }
    return { bucketNames: names, regionCount: regionSlugs.size };
  }, [allBuckets]);

  const filteredBuckets = useMemo(() => {
    const query = search.toLowerCase().trim();
    return query ? allBuckets.filter((bucket) => bucket.name.toLowerCase().includes(query)) : allBuckets;
  }, [allBuckets, search]);

  const pageCount = Math.max(1, Math.ceil(filteredBuckets.length / pageSize));

  // Clamp page when the filtered set shrinks (e.g. after a delete or a narrower search).
  useEffect(() => {
    if (pageNumber > pageCount) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPageNumber(pageCount);
    }
  }, [pageNumber, pageCount]);

  const pagedBuckets = useMemo(
    () => filteredBuckets.slice((pageNumber - 1) * pageSize, pageNumber * pageSize),
    [filteredBuckets, pageNumber, pageSize],
  );

  const stats: StatItem[] = [
    {
      label: t('buckets.title'),
      value: String(allBuckets.length),
      hint: t('buckets.statBucketsHint', { count: regionCount }),
    },
    { label: t('buckets.statObjectsStored'), value: '—', hint: t('buckets.statObjectsStoredHint') },
    { label: t('buckets.statUsedStorage'), value: '—', hint: t('buckets.statUsedStorageHint') },
  ];

  const handleOpen = (bucket: BucketRecord) => {
    const region = regions.find((r) => r.slug === bucket.regionSlug);
    const query = region ? `?endpoint=${encodeURIComponent(region.endpoint)}&region=${region.slug}` : '';
    navigate(`/subaccount/buckets/${bucket.name}${query}`);
  };

  const handleDelete = (bucket: BucketRecord) => setBucketToDelete(bucket);

  const confirmDelete = async () => {
    if (!credentials || !bucketToDelete) {
      return;
    }
    const region = regions.find((r) => r.slug === bucketToDelete.regionSlug);
    const regionClient = createRegionS3Client(
      region?.endpoint ?? credentials.endpoint,
      bucketToDelete.regionSlug,
      credentials,
    );
    setIsDeleting(true);
    try {
      await s3Service.deleteBucket(regionClient, bucketToDelete.name);
      if (client) {
        refreshBuckets(client);
      }
      setBucketToDelete(null);
    } catch (err) {
      notificationsService.error({ text: (err as Error).message });
    } finally {
      setIsDeleting(false);
    }
  };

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
      <StatStrip stats={stats} />
      <BucketsTable
        buckets={pagedBuckets}
        totalCount={filteredBuckets.length}
        regions={regions}
        isLoading={isLoading}
        search={search}
        onSearchChange={onSearchChange}
        onOpen={handleOpen}
        onDelete={handleDelete}
        onCreateOpen={() => setIsCreateOpen(true)}
      />
      <Pagination
        pageSize={pageSize}
        pageSizeOptions={[25, 50, 100]}
        onPageSizeChange={onPageSizeChange}
        pageNumber={pageNumber}
        hasPrevPage={pageNumber > 1}
        hasNextPage={pageNumber < pageCount}
        onPrev={() => setPageNumber((n) => Math.max(1, n - 1))}
        onNext={() => setPageNumber((n) => Math.min(pageCount, n + 1))}
        isLoading={isLoading}
      />
      <CreateBucketModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        regions={regions}
        credentials={credentials}
        onCreated={() => {
          if (!client) {
            return;
          }
          refreshBuckets(client);
        }}
        bucketNames={bucketNames}
        entityId={entityId}
        memberId={memberId}
      />
      <DeleteBucketConfirmModal
        isOpen={!!bucketToDelete}
        bucketName={bucketToDelete?.name ?? ''}
        isDeleting={isDeleting}
        onConfirm={confirmDelete}
        onClose={() => !isDeleting && setBucketToDelete(null)}
      />
    </div>
  );
};
