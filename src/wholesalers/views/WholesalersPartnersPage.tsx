import { useEffect, useState } from 'react';
import { CaretLeft, CaretRight, DownloadSimpleIcon } from '@phosphor-icons/react';
import { wholesalersService, WholesalerPartner, WholesalerUsageSummary } from '../services/wholesalers.service';
import { WholesalersPartnersTable } from '../components/WholesalersPartnersTable';
import { CreateWholesalerPartnerModal } from '../components/CreateWholesalerPartnerModal';
import { ExportPartnersUsageModal } from '../components/ExportPartnersUsageModal';
import Button from '../../components/Button';
import { StatusFilterDropdown } from '../../components/StatusFilterDropdown';
import { useWholesalers } from '../context/useWholesalers';
import { usePartnerStatusChange } from '../hooks/usePartnerStatusChange';
import notificationsService from '../../services/notifications.service';
import { apiErrorMessage } from '../../utils/apiError';
import { statusLabel } from '../../utils/statusLabel';
import { T, card } from '../../sub-account/tokens';

const PER_PAGE = 20;
const ACCENT = '#6366f1';
const POSITIVE = '#10b981';

type PartnerStatusFilter = '' | 'ACTIVE' | 'SUSPENDED';

const STATUS_OPTIONS: readonly { label: string; value: PartnerStatusFilter }[] = [
  { label: 'All', value: '' },
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Suspended', value: 'SUSPENDED' },
];

const labelStyle = {
  fontSize: 10,
  fontWeight: 600,
  textTransform: 'uppercase' as const,
  letterSpacing: '0.14em',
  color: T.gray60,
};

const metricStyle = {
  fontSize: 48,
  fontWeight: 600,
  letterSpacing: '-0.02em',
  lineHeight: 1,
};

const unitStyle = { fontSize: 20, fontWeight: 500, color: T.gray50 };

export const WholesalersPartnersPage = () => {
  const { isViewer } = useWholesalers();
  const [usageSummary, setUsageSummary] = useState<WholesalerUsageSummary | null>(null);
  const [partners, setPartners] = useState<WholesalerPartner[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState<PartnerStatusFilter>('');
  const [isLoading, setIsLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  const fetchUsageSummary = async () => {
    try {
      const data = await wholesalersService.getUsageSummary();
      setUsageSummary(data);
    } catch (err) {
      notificationsService.error({ text: apiErrorMessage(err, 'Failed to load usage summary') });
    }
  };

  const reloadPartners = () => setReloadKey((key) => key + 1);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchUsageSummary();
  }, []);

  useEffect(() => {
    let stale = false;
    const loadPartners = async () => {
      setIsLoading(true);
      try {
        const res = await wholesalersService.getPartners({
          page,
          perPage: PER_PAGE,
          status: statusFilter || undefined,
        });
        if (stale) return;
        if (res.partners.length === 0 && page > 0) {
          const lastPage = Math.max(0, Math.ceil(res.total / PER_PAGE) - 1);
          setPage(Math.min(page - 1, lastPage));
          return;
        }
        setPartners(res.partners);
        setTotal(res.total);
      } catch (err) {
        if (stale) return;
        notificationsService.error({ text: apiErrorMessage(err, 'Failed to load partners') });
      }
      setIsLoading(false);
    };
    loadPartners();
    return () => {
      stale = true;
    };
  }, [page, statusFilter, reloadKey]);

  const handleDeleted = () => {
    reloadPartners();
    fetchUsageSummary();
  };

  const handleRename = async (id: string, name: string) => {
    await wholesalersService.updatePartnerName(id, name);
    setPartners((current) => current.map((p) => (p.id === id ? { ...p, name } : p)));
    reloadPartners();
  };

  const { pendingPartnerIds, suspend, reactivate } = usePartnerStatusChange((id, newStatus) => {
    if (newStatus) setPartners((current) => current.map((p) => (p.id === id ? { ...p, status: newStatus } : p)));
    reloadPartners();
  });

  const totalPages = Math.ceil(total / PER_PAGE);
  const hasPrev = page > 0;
  const hasNext = page < totalPages - 1;
  const fromItem = total === 0 ? 0 : page * PER_PAGE + 1;
  const toItem = Math.min((page + 1) * PER_PAGE, total);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {usageSummary && (
        <div style={{ ...card, borderRadius: 16, display: 'flex' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, padding: '28px 40px' }}>
            <p style={labelStyle}>Active Storage</p>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ ...metricStyle, color: ACCENT }}>{usageSummary.activeStorageTb.toFixed(2)}</span>
              <span style={unitStyle}>TB</span>
            </div>
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              flex: 1,
              padding: '28px 40px',
              borderLeft: `1px solid ${T.gray20}`,
            }}
          >
            <p style={labelStyle}>Partners</p>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ ...metricStyle, color: POSITIVE }}>{usageSummary.totalPartners}</span>
            </div>
          </div>
        </div>
      )}

      <div style={{ ...card, borderRadius: 16, padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 600, color: T.gray100, margin: 0 }}>Partners</h2>
            {total > 0 && (
              <p style={{ fontSize: 13, color: T.gray50, margin: '2px 0 0' }}>
                {statusFilter
                  ? `${total} ${statusLabel(statusFilter).toLowerCase()} partners`
                  : `${total} partners total`}
              </p>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <StatusFilterDropdown
              value={statusFilter}
              options={STATUS_OPTIONS}
              onChange={(next) => {
                setStatusFilter(next);
                setPage(0);
              }}
              align="right"
            />
            <span title="Export the average usage of all partners for a month (.xlsx)">
              <Button
                variant="secondary"
                className="!text-sm"
                onClick={() => setIsExportModalOpen(true)}
                disabled={(usageSummary?.totalPartners ?? total) === 0}
              >
                <DownloadSimpleIcon size={16} />
                <span>Export</span>
              </Button>
            </span>
            {!isViewer && (
              <button
                onClick={() => setIsCreateModalOpen(true)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  height: 40,
                  padding: '0 18px',
                  background: T.primary,
                  color: T.white,
                  border: 'none',
                  borderRadius: 8,
                  cursor: 'pointer',
                  fontSize: 14,
                  fontWeight: 500,
                  whiteSpace: 'nowrap',
                }}
              >
                Create Partner
              </button>
            )}
          </div>
        </div>

        <WholesalersPartnersTable
          partners={partners}
          isLoading={isLoading}
          pendingPartnerIds={pendingPartnerIds}
          onDelete={wholesalersService.deletePartner}
          onRename={handleRename}
          onDeleted={handleDeleted}
          onSuspend={suspend}
          onReactivate={reactivate}
        />

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: 16,
            paddingTop: 16,
            borderTop: `1px solid ${T.gray15}`,
          }}
        >
          <span style={{ fontSize: 13, color: T.gray50 }}>
            Showing {fromItem}–{toItem} of {total} partners
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              disabled={!hasPrev}
              onClick={() => setPage((p) => p - 1)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                height: 32,
                padding: '0 12px',
                fontSize: 13,
                fontWeight: 500,
                color: T.gray80,
                border: `1px solid ${T.gray20}`,
                borderRadius: 8,
                background: T.white,
                cursor: hasPrev ? 'pointer' : 'not-allowed',
                opacity: hasPrev ? 1 : 0.4,
              }}
            >
              <CaretLeft size={14} />
              Prev
            </button>
            <span style={{ padding: '0 8px', fontSize: 13, color: T.gray50 }}>
              {page + 1} / {Math.max(1, totalPages)}
            </span>
            <button
              disabled={!hasNext}
              onClick={() => setPage((p) => p + 1)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                height: 32,
                padding: '0 12px',
                fontSize: 13,
                fontWeight: 500,
                color: T.gray80,
                border: `1px solid ${T.gray20}`,
                borderRadius: 8,
                background: T.white,
                cursor: hasNext ? 'pointer' : 'not-allowed',
                opacity: hasNext ? 1 : 0.4,
              }}
            >
              Next
              <CaretRight size={14} />
            </button>
          </div>
        </div>
      </div>

      <ExportPartnersUsageModal isOpen={isExportModalOpen} onClose={() => setIsExportModalOpen(false)} />
      <CreateWholesalerPartnerModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={async (dto) => {
          await wholesalersService.createPartner(dto);
          notificationsService.success({ text: 'Partner created' });
          setPage(0);
          reloadPartners();
          fetchUsageSummary();
        }}
      />
    </div>
  );
};
