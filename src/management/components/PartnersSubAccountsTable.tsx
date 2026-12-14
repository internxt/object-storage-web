import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { DotsThree, InfoIcon, WarningIcon } from '@phosphor-icons/react';
import { SubAccount } from '../services/management.service';
import { SubAccountsTable, ColumnDef, SortOrder } from './SubAccountsTable';
import { ConfirmActionModal } from './ConfirmActionModal';
import { ChangePasswordModal } from './ChangePasswordModal';
import { EditClientNameModal } from '../../components/EditClientNameModal';
import { PartnerInfo, partnersService } from '../../partners/services/partners.service';
import { DeleteConfirmationDialog } from '../../components/delete-confirmation/DeleteConfirmationDialog';
import { DeleteConfirmation } from '../../utils/deleteConfirmation';
import { T, shadow } from '../../sub-account/tokens';
import { StatusBadge } from '../../components/StatusBadge';
import { getStorageLimitStatus, StorageLimit, STORAGE_LIMIT_LABELS, toStorageLimit } from '../../utils/storageLimits';

interface Props {
  subAccounts: SubAccount[];
  partnerInfo?: PartnerInfo | null;
  onSuspend: (id: string) => void;
  onReactivate: (id: string) => void;
  onDelete: (id: string, confirmation: DeleteConfirmation) => Promise<void>;
  onDeleted: () => void;
  onChangePassword: (id: string, newPassword: string) => Promise<void>;
  onRename: (id: string, name: string) => Promise<void>;
  isLoading: boolean;
  pendingAccountId?: string | null;
  sortOrder?: SortOrder;
  onSortActiveStorage?: (order: SortOrder) => void;
  readOnly?: boolean;
  suspendOnly?: boolean;
}

const formatDate = (date?: string) =>
  date
    ? new Date(date).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';

const formatStorage = (value?: number) => {
  if (value == null) return '—';
  if (value === 0) return <span style={{ color: T.gray80 }}>0.00</span>;
  return value.toFixed(4);
};

const WARNING_COLOR = '#d97706';

const LIMIT_TEXT_STYLE = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  fontSize: 12,
  color: T.gray50,
  whiteSpace: 'nowrap',
  fontVariantNumeric: 'tabular-nums',
} as const;

const StorageLimitCell = ({ used, limit }: { used?: number; limit: StorageLimit }) => {
  if (limit.type === 'none') return <span style={{ fontSize: 13, color: T.gray50 }}>{STORAGE_LIMIT_LABELS.none}</span>;

  const usedTb = used ?? 0;
  const { pct, reached, warning } = getStorageLimitStatus(usedTb, limit);
  const typeLabel = <span style={{ fontSize: 11, color: T.gray50 }}>{STORAGE_LIMIT_LABELS[limit.type]}</span>;

  if (limit.type === 'alert') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 104 }}>
        {typeLabel}
        <span style={LIMIT_TEXT_STYLE}>
          {usedTb.toFixed(2)} TB used ·{' '}
          <span style={reached ? { color: T.gray100, fontWeight: 600 } : undefined}>alert at {limit.valueTb} TB</span>
          {reached && (
            <span
              title={`Usage alert reached: ${usedTb.toFixed(2)} TB used, usage alert ${limit.valueTb} TB`}
              aria-label="Usage alert reached"
              style={{ display: 'inline-flex', flexShrink: 0 }}
            >
              <WarningIcon size={14} weight="fill" color={WARNING_COLOR} />
            </span>
          )}
        </span>
      </div>
    );
  }

  const color = reached ? T.red : warning ? WARNING_COLOR : T.primary;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 104 }}>
      {typeLabel}
      <div style={{ width: '100%', height: 6, borderRadius: 999, background: T.gray15, overflow: 'hidden' }}>
        <div style={{ width: `${Math.min(100, pct)}%`, height: '100%', borderRadius: 999, background: color }} />
      </div>
      <span style={LIMIT_TEXT_STYLE}>
        {usedTb.toFixed(2)} / {limit.valueTb} TB · <span style={{ color, fontWeight: 500 }}>{pct.toFixed(0)}%</span>
      </span>
    </div>
  );
};

const ActionsMenu = ({
  account,
  canChangePassword,
  onSuspend,
  onReactivate,
  onDelete,
  onDeleted,
  onChangePassword,
  onRename,
  suspendOnly,
}: {
  account: SubAccount;
  canChangePassword: boolean;
  suspendOnly: boolean;
  onSuspend: (id: string) => void;
  onReactivate: (id: string) => void;
  onDelete: (id: string, confirmation: DeleteConfirmation) => Promise<void>;
  onDeleted: () => void;
  onChangePassword: (id: string, newPassword: string) => Promise<void>;
  onRename: (id: string, name: string) => Promise<void>;
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, right: 0 });
  const [confirmAction, setConfirmAction] = useState<'suspend' | 'reactivate' | 'delete' | null>(null);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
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

  if (account.status === 'DELETED' || account.status === 'PENDING_DELETION') return null;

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
                minWidth: 144,
                zIndex: 50,
                overflow: 'hidden',
                padding: '4px 0',
              }}
            >
              {!suspendOnly && (
                <>
                  <button
                    onClick={() => {
                      setRenameOpen(true);
                      setOpen(false);
                    }}
                    style={{
                      display: 'block',
                      width: '100%',
                      textAlign: 'left',
                      padding: '8px 16px',
                      fontSize: 14,
                      color: T.gray80,
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = T.gray5;
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    Edit name
                  </button>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 4,
                      padding: '0 8px 0 0',
                    }}
                    onMouseEnter={(e) => {
                      if (canChangePassword) e.currentTarget.style.background = T.gray5;
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <button
                      onClick={() => {
                        if (!canChangePassword) return;
                        setChangePasswordOpen(true);
                        setOpen(false);
                      }}
                      disabled={!canChangePassword}
                      style={{
                        flex: 1,
                        display: 'block',
                        textAlign: 'left',
                        padding: '8px 16px',
                        fontSize: 14,
                        color: canChangePassword ? T.gray80 : T.gray20,
                        background: 'transparent',
                        border: 'none',
                        cursor: canChangePassword ? 'pointer' : 'not-allowed',
                      }}
                    >
                      Change password
                    </button>
                    {!canChangePassword && (
                      <span
                        title="Sub-account password cannot be changed when automatic sub-account creation is enabled"
                        style={{ display: 'inline-flex', flexShrink: 0 }}
                      >
                        <InfoIcon size={14} color={T.gray50} />
                      </span>
                    )}
                  </div>
                </>
              )}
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

              {!suspendOnly && (
                <>
                  <div style={{ height: 1, background: T.gray15, margin: '4px 0' }} />
                  <button
                    onClick={() => {
                      setConfirmAction('delete');
                      setOpen(false);
                    }}
                    style={{
                      display: 'block',
                      width: '100%',
                      textAlign: 'left',
                      padding: '8px 16px',
                      fontSize: 14,
                      color: T.red,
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
                    Delete
                  </button>
                </>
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
      <DeleteConfirmationDialog
        isOpen={confirmAction === 'delete'}
        entity="sub-account"
        entityEmail={account.email}
        description="This will permanently delete the sub-account, its storage, and all its members. This action cannot be undone."
        getTwoFactorStatus={partnersService.getTwoFactorStatus}
        settingsPath="/partners/settings"
        onDelete={(confirmation) => onDelete(account.id, confirmation)}
        onDeleted={onDeleted}
        onClose={() => setConfirmAction(null)}
      />
      <ChangePasswordModal
        isOpen={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
        onSubmit={(newPassword) => onChangePassword(account.id, newPassword)}
      />
      <EditClientNameModal
        isOpen={renameOpen}
        currentName={account.name}
        onClose={() => setRenameOpen(false)}
        onSubmit={(name) => onRename(account.id, name)}
      />
    </div>
  );
};

export const PartnersSubAccountsTable = ({
  subAccounts,
  partnerInfo,
  onSuspend,
  onReactivate,
  onDelete,
  onDeleted,
  onChangePassword,
  onRename,
  isLoading,
  pendingAccountId,
  sortOrder,
  onSortActiveStorage,
  readOnly = false,
  suspendOnly = false,
}: Props) => {
  const navigate = useNavigate();
  /**
   * The partner can update the password if the sub account is not automatically
   * created by, for example, an external service.
   * In other words, if this this value is false, then the sub account is created
   * manually and the password can be updated
   */
  const canChangePassword = !partnerInfo?.automaticSubAccountCreationEnabled;

  const linkStyle: React.CSSProperties = {
    fontSize: 13,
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
          onClick={() => navigate(`/partners/sub-accounts/${acc.id}`)}
          style={{
            ...linkStyle,
            fontFamily: 'monospace',
            letterSpacing: '-0.01em',
          }}
        >
          {acc.id.slice(0, 8)}…{acc.id.slice(-4)}
        </span>
      ),
    },
    {
      header: 'Name',
      cell: (acc) => <span style={{ fontSize: 14, color: acc.name ? T.gray80 : T.gray50 }}>{acc.name ?? '—'}</span>,
    },
    {
      header: 'Account Email',
      cell: (acc) => <span style={{ color: T.gray60, fontSize: 14 }}>{acc.email}</span>,
    },
    {
      header: 'Active Storage (TB)',
      align: 'right',
      sortKey: 'activeStorage',
      cell: (acc) => (
        <span
          style={{
            fontSize: 14,
            color: T.gray80,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {formatStorage(acc.activeStorage)}
        </span>
      ),
    },
    {
      header: 'Deleted Storage (TB)',
      align: 'right',
      cell: (acc) => (
        <span
          style={{
            fontSize: 14,
            color: T.gray80,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {formatStorage(acc.deletedStorage)}
        </span>
      ),
    },
    {
      header: 'Storage Limit',
      cell: (acc) => (
        <StorageLimitCell used={acc.activeStorage} limit={toStorageLimit(acc.storageQuotaTb, acc.usageAlertTb)} />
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
      cell: (acc) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <StatusBadge status={acc.status} />
          {acc.status === 'PENDING_DELETION' && (
            <span
              title="This account is scheduled for deletion and will be permanently removed in 1 day"
              style={{ display: 'inline-flex', flexShrink: 0 }}
            >
              <InfoIcon size={14} color={T.gray50} />
            </span>
          )}
        </div>
      ),
    },
    ...(!readOnly
      ? [
          {
            header: '',
            align: 'right' as const,
            cell: (acc: SubAccount) =>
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
                <ActionsMenu
                  account={acc}
                  canChangePassword={canChangePassword}
                  onSuspend={onSuspend}
                  onReactivate={onReactivate}
                  onDelete={onDelete}
                  onDeleted={onDeleted}
                  onChangePassword={onChangePassword}
                  onRename={onRename}
                  suspendOnly={suspendOnly}
                />
              ),
          },
        ]
      : []),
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
