import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { DotsThree, ArrowSquareOut, Info } from '@phosphor-icons/react';
import { SubAccount } from '../services/management.service';
import { SubAccountsTable, ColumnDef, SortOrder } from './SubAccountsTable';
import { ConfirmActionModal } from './ConfirmActionModal';
import { T, shadow } from '../../sub-account/tokens';
import { StatusBadge } from '../../components/StatusBadge';

interface Props {
  subAccounts: SubAccount[];
  onSuspend: (id: string) => void;
  onReactivate: (id: string) => void;
  isLoading: boolean;
  pendingAccountId?: string | null;
  sortOrder?: SortOrder;
  onSortActiveStorage?: (order: SortOrder) => void;
}

const formatDate = (date?: string) =>
  date ? new Date(date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const formatStorage = (value?: number) => {
  if (value == null) return '—';
  if (value === 0) return <span style={{ color: T.gray80 }}>0.00</span>;
  return value.toFixed(4);
};

const ActionsMenu = ({
  account,
  onSuspend,
  onReactivate,
}: {
  account: SubAccount;
  onSuspend: (id: string) => void;
  onReactivate: (id: string) => void;
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, right: 0 });
  const [confirmAction, setConfirmAction] = useState<'suspend' | 'reactivate' | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  const handleOpen = () => {
    if (btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setCoords({ top: rect.bottom + 4, right: window.innerWidth - rect.right });
    }
    setOpen((o) => !o);
  };

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  const handleConfirm = () => {
    if (confirmAction === 'suspend') onSuspend(account.id);
    else if (confirmAction === 'reactivate') onReactivate(account.id);
    setConfirmAction(null);
  };

  if (account.status === 'PARTNER_SUSPENDED') return null;

  return (
    <div>
      <button
        ref={btnRef}
        onClick={handleOpen}
        style={{
          padding: 6,
          borderRadius: 8,
          color: T.gray50,
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.color = T.gray80;
          e.currentTarget.style.background = T.gray10;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.color = T.gray50;
          e.currentTarget.style.background = 'transparent';
        }}
      >
        <DotsThree size={17} weight="bold" />
      </button>
      {open &&
        createPortal(
          <>
            <div style={{ position: 'fixed', inset: 0, zIndex: 40 }} onClick={() => setOpen(false)} />
            <div
              style={{
                position: 'fixed',
                top: coords.top,
                right: coords.right,
                background: T.white,
                border: `1px solid ${T.gray15}`,
                borderRadius: 12,
                boxShadow: shadow.lg,
                width: 144,
                zIndex: 50,
                overflow: 'hidden',
                padding: '4px 0',
              }}
            >
              {account.status !== 'SUSPENDED' ? (
                <button
                  onClick={() => {
                    setConfirmAction('suspend');
                    setOpen(false);
                  }}
                  style={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    padding: '8px 16px',
                    fontSize: 14,
                    color: '#ef4444',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#fef2f2';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  Suspend
                </button>
              ) : (
                <button
                  onClick={() => {
                    setConfirmAction('reactivate');
                    setOpen(false);
                  }}
                  style={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    padding: '8px 16px',
                    fontSize: 14,
                    color: '#059669',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#ecfdf5';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  Reactivate
                </button>
              )}
            </div>
          </>,
          document.body,
        )}
      <ConfirmActionModal
        isOpen={confirmAction === 'suspend'}
        title="Suspend account?"
        description="This will suspend the account and block access. You can reactivate it at any time."
        confirmLabel="Suspend"
        variant="danger"
        onConfirm={handleConfirm}
        onCancel={() => setConfirmAction(null)}
      />
      <ConfirmActionModal
        isOpen={confirmAction === 'reactivate'}
        title="Reactivate account?"
        description="This will restore access to the account."
        confirmLabel="Reactivate"
        variant="success"
        onConfirm={handleConfirm}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
};

export const ManagementSubAccountsTable = ({
  subAccounts,
  onSuspend,
  onReactivate,
  isLoading,
  pendingAccountId,
  sortOrder,
  onSortActiveStorage,
}: Props) => {
  const navigate = useNavigate();

  const linkStyle: React.CSSProperties = {
    fontSize: 14,
    color: T.primary,
    textDecoration: 'underline',
    textUnderlineOffset: 2,
    cursor: 'pointer',
  };

  const columns: ColumnDef[] = [
    {
      header: 'ID',
      cell: (acc) => (
        <span
          onClick={() => navigate(`/management/accounts/${acc.id}`)}
          style={{ ...linkStyle, fontFamily: 'monospace', fontSize: 13, letterSpacing: '-0.01em' }}
        >
          {acc.id.slice(0, 8)}…{acc.id.slice(-4)}
        </span>
      ),
    },
    {
      header: 'Account Email',
      cell: (acc) => <span style={{ color: T.gray60, fontSize: 14 }}>{acc.email}</span>,
    },
    {
      header: 'Partner Account',
      cell: (acc) =>
        acc.partnerId ? (
          <span onClick={() => navigate(`/management/partners/${acc.partnerId}`)} style={linkStyle}>
            {acc.partnerName || acc.channelAccount || acc.partnerId}
          </span>
        ) : (
          <span style={{ color: T.gray20, fontSize: 14 }}>—</span>
        ),
    },
    {
      header: 'Active Storage (TB)',
      align: 'right',
      sortKey: 'activeStorage',
      cell: (acc) => (
        <span style={{ fontSize: 14, color: T.gray80, fontVariantNumeric: 'tabular-nums' }}>
          {formatStorage(acc.activeStorage)}
        </span>
      ),
    },
    {
      header: 'Deleted Storage (TB)',
      align: 'right',
      cell: (acc) => (
        <span style={{ fontSize: 14, color: T.gray80, fontVariantNumeric: 'tabular-nums' }}>
          {formatStorage(acc.deletedStorage)}
        </span>
      ),
    },
    {
      header: 'Created',
      cell: (acc) => (
        <span style={{ fontSize: 14, color: T.gray50, whiteSpace: 'nowrap' }}>{formatDate(acc.creationDate)}</span>
      ),
    },
    {
      header: 'Status',
      cell: (acc) => <StatusBadge status={acc.status} />,
    },
    {
      header: (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          Stripe
          <span title="Sub-accounts belonging to a partner share the partner's own Stripe customer.">
            <Info size={12} color={T.gray50} />
          </span>
        </span>
      ),
      cell: (acc) =>
        acc.customerId ? (
          <a
            href={`https://dashboard.stripe.com/customers/${acc.customerId}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ ...linkStyle, display: 'inline-flex', alignItems: 'center', gap: 4 }}
          >
            View <ArrowSquareOut size={14} />
          </a>
        ) : (
          <span style={{ color: T.gray20, fontSize: 14 }}>—</span>
        ),
    },
    {
      header: '',
      align: 'right',
      cell: (acc) =>
        pendingAccountId === acc.id ? (
          <div
            className="animate-spin"
            style={{
              width: 16,
              height: 16,
              borderRadius: '50%',
              border: `2px solid ${T.gray20}`,
              borderTopColor: T.primary,
              display: 'inline-block',
            }}
          />
        ) : (
          <ActionsMenu account={acc} onSuspend={onSuspend} onReactivate={onReactivate} />
        ),
    },
  ];

  return (
    <SubAccountsTable
      subAccounts={subAccounts}
      columns={columns}
      isLoading={isLoading}
      sortOrder={sortOrder}
      onSortActiveStorage={onSortActiveStorage}
    />
  );
};
