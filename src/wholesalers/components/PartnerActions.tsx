import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { DotsThree, PauseCircle, PlayCircle, Trash } from '@phosphor-icons/react';
import { WholesalerPartner, wholesalersService } from '../services/wholesalers.service';
import { DeleteConfirmationDialog } from '../../components/delete-confirmation/DeleteConfirmationDialog';
import { DeleteConfirmation } from '../../utils/deleteConfirmation';
import { EditClientNameModal } from '../../components/EditClientNameModal';
import { ConfirmActionModal } from '../../management/components/ConfirmActionModal';
import { T, shadow } from '../../sub-account/tokens';

const menuItemStyle: React.CSSProperties = {
  display: 'block',
  width: '100%',
  textAlign: 'left',
  padding: '8px 16px',
  fontSize: 14,
  background: 'transparent',
  border: 'none',
  cursor: 'pointer',
};

const actionButtonStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 6,
  height: 36,
  padding: '0 12px',
  borderRadius: 8,
  fontSize: 13,
  fontWeight: 500,
  background: T.white,
  border: `1px solid ${T.gray20}`,
  boxShadow: shadow.sm,
};

const StatusSpinner = ({ label }: { label: string }) => (
  <span
    role="status"
    aria-label={label}
    className="animate-spin"
    style={{
      width: 15,
      height: 15,
      borderRadius: '50%',
      border: `2px solid ${T.gray20}`,
      borderTopColor: T.primary,
      display: 'inline-block',
      flexShrink: 0,
    }}
  />
);

export const PartnerActions = ({
  partner,
  onDelete,
  onDeleted,
  onRename,
  onSuspend,
  onReactivate,
  isStatusPending,
  variant = 'menu',
}: {
  partner: Pick<WholesalerPartner, 'id' | 'name' | 'email' | 'status'>;
  onDelete: (id: string, confirmation: DeleteConfirmation) => Promise<void>;
  onDeleted: () => void;
  onRename?: (id: string, name: string) => Promise<void>;
  onSuspend: (id: string) => void;
  onReactivate: (id: string) => void;
  isStatusPending: boolean;
  variant?: 'menu' | 'button';
}) => {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [confirmStatusAction, setConfirmStatusAction] = useState<'suspend' | 'reactivate' | null>(null);
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, right: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isMenuOpen) return;
    const close = () => setIsMenuOpen(false);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [isMenuOpen]);

  if (partner.status === 'DELETED') return null;

  // In the table the whole row navigates to the partner detail, so clicks here must not bubble.
  const stop = (e: React.MouseEvent) => e.stopPropagation();

  const canSuspend = partner.status === 'ACTIVE';
  const canReactivate = partner.status === 'SUSPENDED';
  const pendingLabel = partner.status === 'SUSPENDED' ? 'Reactivating partner' : 'Suspending partner';

  const openMenu = () => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setCoords({ top: rect.bottom + 4, right: window.innerWidth - rect.right });
    }
    setIsMenuOpen((open) => !open);
  };

  const handleConfirmStatusAction = () => {
    const action = confirmStatusAction;
    setConfirmStatusAction(null);
    if (action === 'suspend') onSuspend(partner.id);
    else if (action === 'reactivate') onReactivate(partner.id);
  };

  const confirmModal = (
    <DeleteConfirmationDialog
      isOpen={isConfirmOpen}
      entity="partner"
      entityEmail={partner.email}
      description="This will permanently delete the partner, all its sub-accounts and their storage. This action cannot be undone."
      getTwoFactorStatus={wholesalersService.getTwoFactorStatus}
      settingsPath="/wholesalers/settings"
      onDelete={(confirmation) => onDelete(partner.id, confirmation)}
      onDeleted={onDeleted}
      onClose={() => setIsConfirmOpen(false)}
    />
  );

  const statusConfirmModals = (
    <>
      <ConfirmActionModal
        isOpen={confirmStatusAction === 'suspend'}
        title="Suspend partner?"
        description="This will suspend the partner, block panel access, and suspend all its active sub-accounts. You can reactivate it at any time."
        confirmLabel="Suspend"
        variant="danger"
        onConfirm={handleConfirmStatusAction}
        onCancel={() => setConfirmStatusAction(null)}
      />
      <ConfirmActionModal
        isOpen={confirmStatusAction === 'reactivate'}
        title="Reactivate partner?"
        description="This will restore panel access for the partner and reactivate all sub-accounts that were suspended with it."
        confirmLabel="Reactivate"
        variant="success"
        onConfirm={handleConfirmStatusAction}
        onCancel={() => setConfirmStatusAction(null)}
      />
    </>
  );

  if (variant === 'button') {
    const disabledStyle: React.CSSProperties = isStatusPending
      ? { cursor: 'not-allowed', opacity: 0.6 }
      : { cursor: 'pointer' };

    return (
      <div onClick={stop} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        {canSuspend && (
          <button
            type="button"
            disabled={isStatusPending}
            onClick={() => setConfirmStatusAction('suspend')}
            style={{ ...actionButtonStyle, ...disabledStyle, color: '#d97706' }}
            onMouseEnter={(e) => {
              if (!isStatusPending) e.currentTarget.style.background = '#fffbeb';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = T.white;
            }}
          >
            {isStatusPending ? <StatusSpinner label={pendingLabel} /> : <PauseCircle size={17} />}
            {isStatusPending ? 'Suspending…' : 'Suspend'}
          </button>
        )}
        {canReactivate && (
          <button
            type="button"
            disabled={isStatusPending}
            onClick={() => setConfirmStatusAction('reactivate')}
            style={{ ...actionButtonStyle, ...disabledStyle, color: '#059669' }}
            onMouseEnter={(e) => {
              if (!isStatusPending) e.currentTarget.style.background = '#ecfdf5';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = T.white;
            }}
          >
            {isStatusPending ? <StatusSpinner label={pendingLabel} /> : <PlayCircle size={17} />}
            {isStatusPending ? 'Reactivating…' : 'Reactivate'}
          </button>
        )}
        <button
          type="button"
          disabled={isStatusPending}
          onClick={() => setIsConfirmOpen(true)}
          style={{ ...actionButtonStyle, ...disabledStyle, color: T.red }}
          onMouseEnter={(e) => {
            if (!isStatusPending) e.currentTarget.style.background = '#fef2f2';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = T.white;
          }}
        >
          <Trash size={17} />
          Delete
        </button>
        {confirmModal}
        {statusConfirmModals}
      </div>
    );
  }

  if (isStatusPending) {
    return (
      <div
        onClick={stop}
        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 6 }}
      >
        <StatusSpinner label={pendingLabel} />
      </div>
    );
  }

  const hasItemsBeforeDelete = Boolean(onRename) || canSuspend || canReactivate;

  return (
    <div onClick={stop}>
      <button
        type="button"
        ref={triggerRef}
        onClick={openMenu}
        aria-label={`Actions for partner ${partner.name ?? partner.email ?? partner.id}`}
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

      {isMenuOpen &&
        createPortal(
          <>
            <div style={{ position: 'fixed', inset: 0, zIndex: 40 }} onClick={() => setIsMenuOpen(false)} />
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
              {onRename && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    setIsRenameOpen(true);
                  }}
                  style={{ ...menuItemStyle, color: T.gray80 }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = T.gray5;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  Edit name
                </button>
              )}
              {canSuspend && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    setConfirmStatusAction('suspend');
                  }}
                  style={{ ...menuItemStyle, color: '#ef4444' }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#fef2f2';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  Suspend
                </button>
              )}
              {canReactivate && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    setConfirmStatusAction('reactivate');
                  }}
                  style={{ ...menuItemStyle, color: '#059669' }}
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
              {hasItemsBeforeDelete && <div style={{ height: 1, background: T.gray15, margin: '4px 0' }} />}
              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen(false);
                  setIsConfirmOpen(true);
                }}
                style={{ ...menuItemStyle, color: '#ef4444' }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = '#fef2f2';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                }}
              >
                Delete
              </button>
            </div>
          </>,
          document.body,
        )}

      {confirmModal}
      {statusConfirmModals}
      {onRename && (
        <EditClientNameModal
          isOpen={isRenameOpen}
          currentName={partner.name}
          onClose={() => setIsRenameOpen(false)}
          onSubmit={(name) => onRename(partner.id, name)}
        />
      )}
    </div>
  );
};
