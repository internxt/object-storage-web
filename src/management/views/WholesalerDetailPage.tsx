import { CSSProperties, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CaretLeft, CaretRight } from '@phosphor-icons/react';
import { wholesalersService, WholesalerSummary } from '../services/wholesalers.service';
import { Partner, partnersService } from '../services/partners.service';
import { PartnersTable, SortOrder } from '../components/PartnersTable';
import notificationsService from '../../services/notifications.service';
import { T, card, text } from '../../sub-account/tokens';
import { apiErrorMessage } from '../../utils/apiError';

const PER_PAGE = 20;

const buttonStyle: CSSProperties = {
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
  cursor: 'pointer',
};

const pageButtonStyle = (disabled: boolean): CSSProperties => ({
  ...buttonStyle,
  opacity: disabled ? 0.4 : 1,
  cursor: disabled ? 'not-allowed' : 'pointer',
});

export const WholesalerDetailPage = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [wholesaler, setWholesaler] = useState<WholesalerSummary | null>(null);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    wholesalersService
      .getWholesaler(id)
      .then(setWholesaler)
      .catch((err) => {
        notificationsService.error({ text: apiErrorMessage(err, 'Failed to load wholesaler') });
        navigate('/management/wholesalers');
      });
  }, [id, navigate]);

  useEffect(() => {
    let isStale = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsLoading(true);
    partnersService
      .getPartners({ wholesalerId: id, page, perPage: PER_PAGE, sortBy: 'activeStorage', sortOrder })
      .then((res) => {
        if (isStale) return;
        setPartners(res.partners);
        setTotal(res.total);
      })
      .catch((err) => {
        if (!isStale) notificationsService.error({ text: apiErrorMessage(err, 'Failed to load partners') });
      })
      .finally(() => {
        if (!isStale) setIsLoading(false);
      });
    return () => {
      isStale = true;
    };
  }, [id, page, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));

  return (
    <div className="flex flex-col gap-5">
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
        <button onClick={() => navigate('/management/wholesalers')} style={buttonStyle}>
          <ArrowLeft size={14} />
          Back
        </button>
        <div>
          <h1 style={{ ...text.heading, margin: 0 }}>{wholesaler?.name ?? 'Loading…'}</h1>
          <p style={{ ...text.hint, margin: 0 }}>{wholesaler?.email}</p>
        </div>
      </div>

      <div style={{ ...card, borderRadius: 16, padding: 24 }}>
        <h2 style={{ fontSize: 16, fontWeight: 600, color: T.gray100, margin: '0 0 20px' }}>Partners ({total})</h2>

        <PartnersTable
          partners={partners}
          isLoading={isLoading}
          sortOrder={sortOrder}
          onSortActiveStorage={(order) => {
            setPage(0);
            setSortOrder(order);
          }}
        />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <button disabled={page === 0} onClick={() => setPage(page - 1)} style={pageButtonStyle(page === 0)}>
            <CaretLeft size={14} />
            Prev
          </button>
          <span style={{ padding: '0 8px', fontSize: 13, color: T.gray50 }}>
            {page + 1} / {totalPages}
          </span>
          <button
            disabled={page >= totalPages - 1}
            onClick={() => setPage(page + 1)}
            style={pageButtonStyle(page >= totalPages - 1)}
          >
            Next
            <CaretRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};
