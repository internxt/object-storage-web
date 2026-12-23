import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import dayjs from 'dayjs';
import { PlusIcon, DownloadSimpleIcon, DotsThreeIcon } from '@phosphor-icons/react';
import { partnersService, PartnerMember, PartnerApiKey, CreatedPartnerApiKey } from '../services/partners.service';
import { exportAsCSV } from '../../utils/exportUtils';
import { ChangePasswordForm } from '../../components/ChangePasswordForm';
import notificationsService from '../../services/notifications.service';
import Modal from '../../components/Modal';
import Input from '../../components/Input';
import Button from '../../components/Button';
import { MemberEmailField, MemberPasswordField } from '../../components/MemberCredentialFields';
import { memberEmailError, memberPasswordError } from '../../components/memberValidation';
import { PASSWORD_MIN_LENGTH } from '../../components/auth/passwordPolicy';
import Dialog from '../../components/Dialog';
import { StatusBadge } from '../../components/StatusBadge';
import { T, text, form, shadow } from '../../sub-account/tokens';
import { usePartners } from '../context/usePartners';
import { TwoFactorSetupForm } from '../components/TwoFactorSetupForm';
import { BrandingTab } from '../components/BrandingTab';
import { apiErrorMessage } from '../../utils/apiError';
import { copyToClipboard } from '../../utils/copyToClipboard';

const Pill = ({ label, tone }: { label: string; tone: 'green' | 'gray' }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      padding: '4px 10px',
      borderRadius: 999,
      fontSize: 12,
      fontWeight: 500,
      background: tone === 'green' ? 'rgba(16,185,129,0.12)' : T.gray10,
      color: tone === 'green' ? '#10b981' : T.gray60,
    }}
  >
    <span
      style={{
        width: 6,
        height: 6,
        borderRadius: '50%',
        background: tone === 'green' ? '#10b981' : T.gray50,
        flexShrink: 0,
      }}
    />
    {label}
  </span>
);

// ─── Shared atoms (mirrors SubAccountSettingsPage design) ─────────────────────

const ReadField = ({ label, value }: { label: string; value: string }) => (
  <div>
    <p style={{ ...text.label, marginBottom: 6 }}>{label}</p>
    <div
      style={{
        minHeight: 40,
        background: T.gray5,
        border: `1px solid ${T.gray20}`,
        borderRadius: 8,
        padding: '8px 12px',
        display: 'flex',
        alignItems: 'center',
        color: T.gray80,
        fontSize: 14,
      }}
    >
      {value || <span style={{ color: T.gray50 }}>—</span>}
    </div>
  </div>
);

const AvatarSquare = ({ initials }: { initials: string }) => (
  <div
    style={{
      width: 132,
      height: 132,
      borderRadius: 16,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: 48,
      fontWeight: 700,
      userSelect: 'none',
      flexShrink: 0,
      background: T.primary,
      color: T.white,
    }}
  >
    {initials}
  </div>
);

function avatarInitials(email: string | null | undefined): string {
  if (!email) return '—';
  const local = email.split('@')[0] ?? '';
  const parts = local.split(/[.\-_]/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return local.slice(0, 2).toUpperCase();
}

const SectionCard = ({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <div
    style={{
      background: T.white,
      border: `1px solid ${T.gray20}`,
      borderRadius: 12,
      padding: 24,
      boxShadow: '0 1px 2px 0 rgba(0,0,0,0.05)',
    }}
  >
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <div>
        <h2 style={{ fontSize: 16, fontWeight: 600, color: T.gray100, margin: 0 }}>{title}</h2>
        {subtitle && <p style={{ fontSize: 13, color: T.gray50, margin: '2px 0 0' }}>{subtitle}</p>}
      </div>
      {action}
    </div>
    <div style={{ marginTop: 16 }}>{children}</div>
  </div>
);

const MAX_EXPORT_RANGE_DAYS = 40;

// ─── Two-Factor Authentication Card ────────────────────────────────────────────

const TwoFactorCard = () => {
  const [enabled, setEnabled] = useState<boolean | null>(null);

  const [setupOpen, setSetupOpen] = useState(false);

  const [disableOpen, setDisableOpen] = useState(false);
  const [disablePassword, setDisablePassword] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [disableLoading, setDisableLoading] = useState(false);

  const fetchStatus = async () => {
    try {
      const { enabled } = await partnersService.getTwoFactorStatus();
      setEnabled(enabled);
    } catch {
      setEnabled(null);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchStatus();
  }, []);

  const handleDisable = async () => {
    setDisableLoading(true);
    try {
      await partnersService.disableTwoFactor(disablePassword, disableCode);
      notificationsService.success({ text: 'Two-factor authentication disabled' });
      setDisableOpen(false);
      setDisablePassword('');
      setDisableCode('');
      setEnabled(false);
    } catch {
      notificationsService.error({ text: 'Invalid password or code' });
    } finally {
      setDisableLoading(false);
    }
  };

  return (
    <SectionCard
      title="Two-factor authentication"
      subtitle="Add an extra layer of security using an authenticator app"
      action={enabled ? <Pill label="Enabled" tone="green" /> : undefined}
    >
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        {enabled ? (
          <Button variant="secondary" onClick={() => setDisableOpen(true)}>
            Disable 2FA
          </Button>
        ) : (
          <Button onClick={() => setSetupOpen(true)}>Enable 2FA</Button>
        )}
      </div>

      {/* Setup modal */}
      <Modal isOpen={setupOpen} onClose={() => setSetupOpen(false)}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 4 }}>
          <p style={{ ...text.heading, margin: 0 }}>Enable two-factor authentication</p>
          {setupOpen && (
            <TwoFactorSetupForm
              onComplete={() => {
                setSetupOpen(false);
                setEnabled(true);
              }}
              onCancel={() => setSetupOpen(false)}
            />
          )}
        </div>
      </Modal>

      {/* Disable modal */}
      <Modal isOpen={disableOpen} onClose={() => setDisableOpen(false)}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 4 }}>
          <p style={{ ...text.heading, margin: 0 }}>Disable two-factor authentication</p>
          <p style={{ fontSize: 13, color: T.gray60, margin: 0 }}>
            Confirm your password and a current code from your authenticator app.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={form.label}>Password</label>
            <Input value={disablePassword} onChange={setDisablePassword} variant="password" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={form.label}>6-digit code</label>
            <Input value={disableCode} onChange={setDisableCode} placeholder="123456" variant="default" />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
            <Button variant="secondary" type="button" onClick={() => setDisableOpen(false)} disabled={disableLoading}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={disableLoading || !disablePassword || disableCode.length !== 6}
              loading={disableLoading}
              onClick={handleDisable}
            >
              Disable
            </Button>
          </div>
        </div>
      </Modal>
    </SectionCard>
  );
};

// ─── Profile Tab ──────────────────────────────────────────────────────────────

const ProfileTab = () => {
  const { isViewer } = usePartners();
  const [profile, setProfile] = useState<{
    name: string | null;
    email: string | null;
    createdAt: string;
  } | null>(null);

  useEffect(() => {
    partnersService
      .getMe()
      .then(setProfile)
      .catch(() => {});
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <SectionCard title="Profile">
        <div style={{ display: 'flex', gap: 32 }}>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <AvatarSquare initials={avatarInitials(profile?.email)} />
          </div>
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <ReadField label="Name" value={profile?.name ?? ''} />
            <ReadField label="Email" value={profile?.email ?? ''} />
          </div>
        </div>
      </SectionCard>

      <TwoFactorCard />

      {!isViewer && (
        <SectionCard title="Change password">
          <ChangePasswordForm onSubmit={partnersService.changePassword} />
        </SectionCard>
      )}
    </div>
  );
};

// ─── Usage Tab ────────────────────────────────────────────────────────────────

const UsageTab = () => {
  const [profile, setProfile] = useState<{ createdAt: string; hasWholesaler?: boolean } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportFrom, setExportFrom] = useState(() => dayjs().startOf('month').format('YYYY-MM-DD'));
  const [exportTo, setExportTo] = useState(() => dayjs().format('YYYY-MM-DD'));

  useEffect(() => {
    partnersService
      .getMe()
      .then(setProfile)
      .catch(() => {});
  }, []);

  const handleExportUsages = async () => {
    setIsExporting(true);
    try {
      const data = await partnersService.exportDailyUsage({
        startDate: exportFrom,
        endDate: exportTo,
      });
      exportAsCSV(
        data as unknown as Record<string, unknown>[],
        new Set(['usageGb']),
        `partner_usage_export_${exportFrom}_to_${exportTo}`,
      );
    } catch (err) {
      notificationsService.error({ text: apiErrorMessage(err, 'Export failed') });
    } finally {
      setIsExporting(false);
    }
  };

  if (profile?.hasWholesaler) {
    return (
      <SectionCard title="Export Usage" subtitle="Usage export is managed by your wholesaler">
        <p style={{ fontSize: 14, color: T.gray50 }}>
          Your usage is billed and reported through your wholesaler, so it isn't available here.
        </p>
      </SectionCard>
    );
  }

  return (
    <SectionCard title="Export Usage" subtitle="Download your global daily usage as a CSV file (max. 40 days)">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input
          type="date"
          value={exportFrom}
          min={profile?.createdAt?.slice(0, 10)}
          max={dayjs(exportTo).subtract(1, 'day').format('YYYY-MM-DD')}
          onChange={(e) => {
            const newFrom = e.target.value;
            setExportFrom(newFrom);
            if (dayjs(exportTo).diff(dayjs(newFrom), 'day') > MAX_EXPORT_RANGE_DAYS) {
              setExportTo(dayjs(newFrom).add(MAX_EXPORT_RANGE_DAYS, 'day').format('YYYY-MM-DD'));
            }
          }}
          style={{
            height: 40,
            background: T.white,
            border: `1px solid ${T.gray20}`,
            borderRadius: 8,
            padding: '0 12px',
            fontSize: 14,
            color: T.gray80,
            outline: 'none',
          }}
        />
        <span style={{ fontSize: 13, color: T.gray50 }}>–</span>
        <input
          type="date"
          value={exportTo}
          min={dayjs(exportFrom).add(1, 'day').format('YYYY-MM-DD')}
          max={dayjs().format('YYYY-MM-DD')}
          onChange={(e) => setExportTo(e.target.value)}
          style={{
            height: 40,
            background: T.white,
            border: `1px solid ${T.gray20}`,
            borderRadius: 8,
            padding: '0 12px',
            fontSize: 14,
            color: T.gray80,
            outline: 'none',
          }}
        />
        <button
          onClick={handleExportUsages}
          disabled={isExporting}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            height: 40,
            padding: '0 16px',
            background: T.primary,
            color: T.white,
            border: 'none',
            borderRadius: 8,
            cursor: isExporting ? 'not-allowed' : 'pointer',
            fontSize: 14,
            fontWeight: 500,
            whiteSpace: 'nowrap',
            opacity: isExporting ? 0.4 : 1,
          }}
        >
          <DownloadSimpleIcon size={15} />
          {isExporting ? 'Exporting…' : 'Export CSV'}
        </button>
      </div>
    </SectionCard>
  );
};

// ─── Member row actions menu ────────────────────────────────────────────────

const MemberActionsMenu = ({
  member,
  onEdit,
  onDelete,
  onDisableTwoFactor,
  onResetTwoFactor,
}: {
  member: PartnerMember;
  onEdit: () => void;
  onDelete: () => void;
  onDisableTwoFactor: () => void;
  onResetTwoFactor: () => void;
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, right: 0 });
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

  const itemStyle: React.CSSProperties = {
    display: 'block',
    width: '100%',
    textAlign: 'left',
    padding: '8px 16px',
    fontSize: 14,
    color: T.gray80,
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
  };

  return (
    <div>
      <button
        ref={btnRef}
        onClick={handleOpen}
        title="Actions"
        style={{
          padding: 6,
          borderRadius: 8,
          color: T.gray50,
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          display: 'flex',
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
        <DotsThreeIcon size={18} weight="bold" />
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
                minWidth: 160,
                zIndex: 50,
                overflow: 'hidden',
                padding: '4px 0',
              }}
            >
              <button
                style={itemStyle}
                onClick={() => {
                  setOpen(false);
                  onEdit();
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = T.gray5)}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                Edit
              </button>

              {member.twoFactorEnabled && (
                <>
                  <div style={{ height: 1, background: T.gray15, margin: '4px 0' }} />
                  <button
                    style={itemStyle}
                    onClick={() => {
                      setOpen(false);
                      onResetTwoFactor();
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = T.gray5)}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    Reset 2FA
                  </button>
                  <button
                    style={itemStyle}
                    onClick={() => {
                      setOpen(false);
                      onDisableTwoFactor();
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = T.gray5)}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    Disable 2FA
                  </button>
                </>
              )}

              <div style={{ height: 1, background: T.gray15, margin: '4px 0' }} />
              <button
                style={{ ...itemStyle, color: T.red }}
                onClick={() => {
                  setOpen(false);
                  onDelete();
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = '#fef2f2')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                Delete
              </button>
            </div>
          </>,
          document.body,
        )}
    </div>
  );
};

// ─── Members Tab ──────────────────────────────────────────────────────────────

const PER_PAGE = 20;

const MembersTab = () => {
  const [members, setMembers] = useState<PartnerMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);

  const [createOpen, setCreateOpen] = useState(false);
  const [createEmail, setCreateEmail] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [createLoading, setCreateLoading] = useState(false);

  const [editTarget, setEditTarget] = useState<PartnerMember | null>(null);
  const [editEmail, setEditEmail] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editStaff, setEditStaff] = useState(false);
  const [editLoading, setEditLoading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<PartnerMember | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [tfaTarget, setTfaTarget] = useState<{ member: PartnerMember; action: 'disable' | 'reset' } | null>(null);
  const [tfaLoading, setTfaLoading] = useState(false);

  const fetch = async () => {
    setLoading(true);
    try {
      setMembers(await partnersService.listMembers());
    } catch (e) {
      notificationsService.error({ text: apiErrorMessage(e, 'Failed to load members') });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetch();
  }, []);

  const handleCreate = async () => {
    setCreateLoading(true);
    try {
      await partnersService.createMember(createEmail, createPassword);
      notificationsService.success({ text: 'Member account created' });
      setCreateOpen(false);
      setCreateEmail('');
      setCreatePassword('');
      fetch();
    } catch (e) {
      notificationsService.error({ text: apiErrorMessage(e, 'Failed to create member') });
    } finally {
      setCreateLoading(false);
    }
  };

  const handleUpdate = async () => {
    if (!editTarget) return;
    setEditLoading(true);
    try {
      const dto: { email?: string; newPassword?: string; role?: 'standard' | 'staff' } = {};
      if (editEmail && editEmail !== editTarget.email) dto.email = editEmail;
      if (editPassword) dto.newPassword = editPassword;
      if (editStaff !== (editTarget.role === 'staff')) dto.role = editStaff ? 'staff' : 'standard';
      await partnersService.updateMember(editTarget.id, dto);
      notificationsService.success({ text: 'Member updated' });
      setEditTarget(null);
      fetch();
    } catch (e) {
      notificationsService.error({ text: apiErrorMessage(e, 'Failed to update member') });
    } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      await partnersService.deleteMember(deleteTarget.id);
      notificationsService.success({ text: 'Member deleted' });
      setDeleteTarget(null);
      fetch();
    } catch (e) {
      notificationsService.error({ text: apiErrorMessage(e, 'Failed to delete member') });
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleTfaAction = async () => {
    if (!tfaTarget) return;
    setTfaLoading(true);
    try {
      await partnersService.updateMemberTwoFactor(tfaTarget.member.id, tfaTarget.action);
      notificationsService.success({
        text:
          tfaTarget.action === 'disable'
            ? '2FA disabled for this member'
            : '2FA reset — the member must set it up again',
      });
      setTfaTarget(null);
      fetch();
    } catch (e) {
      notificationsService.error({ text: apiErrorMessage(e, 'Failed to update the member 2FA') });
    } finally {
      setTfaLoading(false);
    }
  };

  const paged = members.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
  const totalPages = Math.ceil(members.length / PER_PAGE);
  const hasPrev = page > 0;
  const hasNext = page < totalPages - 1;

  const isCreateValid = !memberEmailError(createEmail) && !memberPasswordError(createPassword);
  const isEditValid =
    !memberEmailError(editEmail) &&
    !memberPasswordError(editPassword, true) &&
    (editEmail !== editTarget?.email || !!editPassword || editStaff !== (editTarget?.role === 'staff'));

  return (
    <SectionCard
      title="Member Accounts"
      subtitle="Read-only access to sub-accounts and usage data"
      action={
        <button
          onClick={() => setCreateOpen(true)}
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
          <PlusIcon size={14} weight="bold" />
          Add member
        </button>
      }
    >
      {loading ? (
        <p style={{ fontSize: 14, color: T.gray50 }}>Loading...</p>
      ) : members.length === 0 ? (
        <p style={{ fontSize: 14, color: T.gray50 }}>No member accounts yet.</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr
              style={{
                borderTop: `1px solid ${T.gray20}`,
                borderBottom: `1px solid ${T.gray20}`,
              }}
            >
              <th
                style={{
                  textAlign: 'left',
                  padding: '12px 0',
                  fontSize: 10,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: T.gray60,
                }}
              >
                Email
              </th>
              <th
                style={{
                  textAlign: 'left',
                  padding: '12px 0',
                  fontSize: 10,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: T.gray60,
                }}
              >
                Created
              </th>
              <th
                style={{
                  textAlign: 'left',
                  padding: '12px 0',
                  fontSize: 10,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: T.gray60,
                }}
              >
                2FA
              </th>
              <th style={{ width: 140 }} />
            </tr>
          </thead>
          <tbody>
            {paged.map((m) => (
              <tr key={m.id} style={{ borderBottom: `1px solid ${T.gray15}` }}>
                <td style={{ padding: '14px 0', fontSize: 14, color: T.gray100 }}>
                  {m.email}
                  {m.role === 'staff' && (
                    <span style={{ marginLeft: 8 }}>
                      <Pill label="Staff" tone="gray" />
                    </span>
                  )}
                </td>
                <td
                  style={{
                    padding: '14px 0',
                    fontSize: 13,
                    color: T.gray50,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {m.createdAt
                    ? new Date(m.createdAt).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                    : '—'}
                </td>
                <td style={{ padding: '14px 0' }}>
                  {m.twoFactorEnabled ? (
                    <Pill label="Enabled" tone="green" />
                  ) : (
                    <span style={{ fontSize: 13, color: T.gray50 }}>Off</span>
                  )}
                </td>
                <td style={{ padding: '14px 0' }}>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <MemberActionsMenu
                      member={m}
                      onEdit={() => {
                        setEditTarget(m);
                        setEditEmail(m.email);
                        setEditPassword('');
                        setEditStaff(m.role === 'staff');
                      }}
                      onDelete={() => setDeleteTarget(m)}
                      onResetTwoFactor={() => setTfaTarget({ member: m, action: 'reset' })}
                      onDisableTwoFactor={() => setTfaTarget({ member: m, action: 'disable' })}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {totalPages > 1 && (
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
          <span style={{ fontSize: 13, color: T.gray50 }}>{members.length} members</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              disabled={!hasPrev}
              onClick={() => setPage((p) => p - 1)}
              style={{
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
              Prev
            </button>
            <span style={{ padding: '0 8px', fontSize: 13, color: T.gray50 }}>
              {page + 1} / {totalPages}
            </span>
            <button
              disabled={!hasNext}
              onClick={() => setPage((p) => p + 1)}
              style={{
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
            </button>
          </div>
        </div>
      )}

      {/* Create modal */}
      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
            paddingTop: 4,
          }}
        >
          <p style={{ ...text.heading, margin: 0 }}>Add Member Account</p>
          <p
            style={{
              fontSize: 12,
              color: T.gray60,
              background: T.gray5,
              borderRadius: 8,
              padding: '8px 12px',
              margin: 0,
            }}
          >
            Member accounts have <span style={{ fontWeight: 500, color: T.gray80 }}>read-only</span> access — they can
            view usage and export CSV, but cannot create or modify accounts. Give a member the Staff role to let it
            create, suspend and reactivate accounts.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={form.label}>Email</label>
            <MemberEmailField value={createEmail} onChange={setCreateEmail} placeholder="member@example.com" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={form.label}>Password</label>
            <MemberPasswordField
              value={createPassword}
              onChange={setCreatePassword}
              placeholder={`Min. ${PASSWORD_MIN_LENGTH} characters`}
            />
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 8,
              paddingTop: 4,
            }}
          >
            <Button variant="secondary" type="button" onClick={() => setCreateOpen(false)} disabled={createLoading}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={createLoading || !isCreateValid}
              loading={createLoading}
              onClick={handleCreate}
            >
              Create
            </Button>
          </div>
        </div>
      </Modal>

      {/* Edit modal */}
      <Modal isOpen={!!editTarget} onClose={() => setEditTarget(null)}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
            paddingTop: 4,
          }}
        >
          <p style={{ ...text.heading, margin: 0 }}>Edit member — {editTarget?.email}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={form.label}>Email</label>
            <MemberEmailField value={editEmail} onChange={setEditEmail} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={form.label}>New password</label>
            <MemberPasswordField
              value={editPassword}
              onChange={setEditPassword}
              placeholder="Leave blank to keep current"
              optional
            />
          </div>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={editStaff}
              onChange={(e) => setEditStaff(e.target.checked)}
              style={{ marginTop: 3 }}
            />
            <span style={{ fontSize: 14, color: T.gray80 }}>
              Staff
              <span style={{ display: 'block', fontSize: 13, color: T.gray50 }}>
                Can create, suspend and reactivate sub-accounts.
              </span>
            </span>
          </label>
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 8,
              paddingTop: 4,
            }}
          >
            <Button variant="secondary" type="button" onClick={() => setEditTarget(null)} disabled={editLoading}>
              Cancel
            </Button>
            <Button type="button" disabled={editLoading || !isEditValid} loading={editLoading} onClick={handleUpdate}>
              Save
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete confirmation */}
      <Dialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onPrimaryAction={handleDelete}
        onSecondaryAction={() => setDeleteTarget(null)}
        isLoading={deleteLoading}
        primaryAction="Delete"
        secondaryAction="Cancel"
        primaryActionColor="danger"
        title="Delete member account?"
        subtitle={`This will permanently remove ${deleteTarget?.email}. They will no longer be able to log in.`}
      />

      {/* Disable/Reset 2FA confirmation */}
      <Dialog
        isOpen={!!tfaTarget}
        onClose={() => setTfaTarget(null)}
        onPrimaryAction={handleTfaAction}
        onSecondaryAction={() => setTfaTarget(null)}
        isLoading={tfaLoading}
        primaryAction={tfaTarget?.action === 'disable' ? 'Disable' : 'Reset'}
        secondaryAction="Cancel"
        primaryActionColor="danger"
        title={tfaTarget?.action === 'disable' ? 'Disable 2FA?' : 'Reset 2FA?'}
        subtitle={
          tfaTarget?.action === 'disable'
            ? `${tfaTarget?.member.email} will be able to log in with just their password. They can re-enable 2FA themselves at any time.`
            : `${tfaTarget?.member.email} will be required to set up two-factor authentication again before they can use the console.`
        }
      />
    </SectionCard>
  );
};

// ─── API Keys Tab ─────────────────────────────────────────────────────────────

const MAX_ACTIVE_API_KEYS = 2;

const apiKeyHeaderCell: React.CSSProperties = {
  textAlign: 'left',
  padding: '12px 0',
  fontSize: 10,
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  color: T.gray60,
};

const apiKeyCell: React.CSSProperties = { padding: '14px 0', fontSize: 14, color: T.gray80 };

const formatApiKeyDate = (date: string | null, empty: string) => (date ? dayjs(date).format('D MMM YYYY') : empty);

const isApiKeyExpired = ({ expiresAt }: PartnerApiKey) => !!expiresAt && !dayjs(expiresAt).isAfter(dayjs());

const ApiKeysTab = () => {
  const [apiKeys, setApiKeys] = useState<PartnerApiKey[]>([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createExpiresOn, setCreateExpiresOn] = useState('');
  const [createLoading, setCreateLoading] = useState(false);
  const [createdKey, setCreatedKey] = useState<CreatedPartnerApiKey | null>(null);

  const [revokeTarget, setRevokeTarget] = useState<PartnerApiKey | null>(null);
  const [revokeLoading, setRevokeLoading] = useState(false);
  const [reactivatingId, setReactivatingId] = useState<string | null>(null);

  const fetch = async () => {
    setLoading(true);
    try {
      setApiKeys(await partnersService.listApiKeys());
    } catch (e) {
      notificationsService.error({ text: apiErrorMessage(e, 'Failed to load API keys') });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetch();
  }, []);

  const closeCreate = () => {
    setCreateOpen(false);
    setCreateName('');
    setCreateExpiresOn('');
  };

  const handleCreate = async () => {
    setCreateLoading(true);
    try {
      const created = await partnersService.createApiKey({
        name: createName.trim(),
        expiresAt: createExpiresOn ? dayjs(createExpiresOn).endOf('day').toISOString() : undefined,
      });
      closeCreate();
      setCreatedKey(created);
      fetch();
    } catch (e) {
      notificationsService.error({ text: apiErrorMessage(e, 'Failed to create the API key') });
    } finally {
      setCreateLoading(false);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setRevokeLoading(true);
    try {
      await partnersService.revokeApiKey(revokeTarget.id);
      notificationsService.success({ text: 'API key revoked' });
      setRevokeTarget(null);
      fetch();
    } catch (e) {
      notificationsService.error({ text: apiErrorMessage(e, 'Failed to revoke the API key') });
    } finally {
      setRevokeLoading(false);
    }
  };

  const handleReactivate = async (apiKey: PartnerApiKey) => {
    setReactivatingId(apiKey.id);
    try {
      await partnersService.reactivateApiKey(apiKey.id);
      notificationsService.success({ text: 'API key reactivated' });
      fetch();
    } catch (e) {
      notificationsService.error({ text: apiErrorMessage(e, 'Failed to reactivate the API key') });
    } finally {
      setReactivatingId(null);
    }
  };

  const keysTowardLimit = apiKeys.filter((apiKey) => apiKey.status === 'ACTIVE');
  const isAtLimit = keysTowardLimit.length >= MAX_ACTIVE_API_KEYS;
  const hasExpiredKeyTowardLimit = keysTowardLimit.some(isApiKeyExpired);

  return (
    <SectionCard
      title="API Keys"
      subtitle={`Automate sub-account management without logging in. Up to ${MAX_ACTIVE_API_KEYS} active keys.`}
      action={
        <Button type="button" onClick={() => setCreateOpen(true)} disabled={loading || isAtLimit}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <PlusIcon size={14} weight="bold" />
            Create API key
          </span>
        </Button>
      }
    >
      {loading ? (
        <p style={{ fontSize: 14, color: T.gray50 }}>Loading...</p>
      ) : apiKeys.length === 0 ? (
        <p style={{ fontSize: 14, color: T.gray50 }}>No API keys yet.</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderTop: `1px solid ${T.gray20}`, borderBottom: `1px solid ${T.gray20}` }}>
              <th style={apiKeyHeaderCell}>Name</th>
              <th style={apiKeyHeaderCell}>Key</th>
              <th style={apiKeyHeaderCell}>Status</th>
              <th style={apiKeyHeaderCell}>Created</th>
              <th style={apiKeyHeaderCell}>Expires</th>
              <th style={apiKeyHeaderCell}>Last used</th>
              <th style={apiKeyHeaderCell} />
            </tr>
          </thead>
          <tbody>
            {apiKeys.map((apiKey) => (
              <tr key={apiKey.id} style={{ borderBottom: `1px solid ${T.gray15}` }}>
                <td style={{ ...apiKeyCell, fontWeight: 500, color: T.gray100 }}>{apiKey.name}</td>
                <td style={{ ...apiKeyCell, fontFamily: 'monospace' }}>{apiKey.keyPrefix}…</td>
                <td style={apiKeyCell}>
                  <StatusBadge status={isApiKeyExpired(apiKey) ? 'EXPIRED' : apiKey.status} />
                </td>
                <td style={apiKeyCell}>{formatApiKeyDate(apiKey.createdAt, '—')}</td>
                <td style={apiKeyCell}>{formatApiKeyDate(apiKey.expiresAt, 'Never')}</td>
                <td style={apiKeyCell}>{formatApiKeyDate(apiKey.lastUsedAt, 'Never')}</td>
                <td style={{ ...apiKeyCell, textAlign: 'right' }}>
                  <div style={{ display: 'inline-flex', gap: 8 }}>
                    {apiKey.status === 'DEACTIVATED' && !isApiKeyExpired(apiKey) && (
                      <Button
                        variant="secondary"
                        type="button"
                        onClick={() => handleReactivate(apiKey)}
                        disabled={isAtLimit || reactivatingId !== null}
                        loading={reactivatingId === apiKey.id}
                      >
                        Reactivate
                      </Button>
                    )}
                    <Button variant="secondary" type="button" onClick={() => setRevokeTarget(apiKey)}>
                      Revoke
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {isAtLimit && (
        <p style={{ fontSize: 13, color: T.gray50, margin: '12px 0 0' }}>
          {hasExpiredKeyTowardLimit
            ? `Expired keys count toward the limit of ${MAX_ACTIVE_API_KEYS}. Revoke one to create a new one.`
            : `You have ${MAX_ACTIVE_API_KEYS} active keys. Revoke one to create a new one.`}
        </p>
      )}

      <Modal isOpen={createOpen} onClose={closeCreate}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 4 }}>
          <p style={{ ...text.heading, margin: 0 }}>Create API key</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={form.label}>Name</label>
            <Input value={createName} onChange={setCreateName} placeholder="e.g. Provisioning script" maxLength={100} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={form.label}>Expiration date (optional)</label>
            <input
              type="date"
              value={createExpiresOn}
              min={dayjs().add(1, 'day').format('YYYY-MM-DD')}
              onChange={(e) => setCreateExpiresOn(e.target.value)}
              style={{
                height: 40,
                background: T.white,
                border: `1px solid ${T.gray20}`,
                borderRadius: 8,
                padding: '0 12px',
                fontSize: 14,
                color: T.gray80,
                outline: 'none',
              }}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
            <Button variant="secondary" type="button" onClick={closeCreate} disabled={createLoading}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={createLoading || !createName.trim()}
              loading={createLoading}
              onClick={handleCreate}
            >
              Create
            </Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={!!createdKey} onClose={() => setCreatedKey(null)} preventClosing>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 4 }}>
          <p style={{ ...text.heading, margin: 0 }}>Copy your API key</p>
          <p
            style={{
              fontSize: 12,
              color: T.gray60,
              background: T.gray5,
              borderRadius: 8,
              padding: '8px 12px',
              margin: 0,
            }}
          >
            This is the only time the full key is shown. Store it somewhere safe: if you lose it, revoke it and create a
            new one.
          </p>
          <ReadField label={createdKey?.name ?? ''} value={createdKey?.key ?? ''} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
            <Button
              variant="secondary"
              type="button"
              onClick={async () => {
                if (!createdKey) return;
                await copyToClipboard(createdKey.key);
                notificationsService.success({ text: 'API key copied' });
              }}
            >
              Copy
            </Button>
            <Button type="button" onClick={() => setCreatedKey(null)}>
              Done
            </Button>
          </div>
        </div>
      </Modal>

      <Dialog
        isOpen={!!revokeTarget}
        onClose={() => setRevokeTarget(null)}
        onPrimaryAction={handleRevoke}
        onSecondaryAction={() => setRevokeTarget(null)}
        isLoading={revokeLoading}
        primaryAction="Revoke"
        secondaryAction="Cancel"
        primaryActionColor="danger"
        title="Revoke API key?"
        subtitle={`Requests using "${revokeTarget?.name}" will be rejected right away. This cannot be undone.`}
      />
    </SectionCard>
  );
};

// ─── Page ─────────────────────────────────────────────────────────────────────

type Tab = 'profile' | 'usage' | 'members' | 'branding' | 'api-keys';

const TABS: { key: Tab; label: string }[] = [
  { key: 'profile', label: 'Profile' },
  { key: 'usage', label: 'Usage' },
  { key: 'members', label: 'Members' },
  { key: 'branding', label: 'Branding' },
  { key: 'api-keys', label: 'API Keys' },
];

export const PartnersSettingsPage = () => {
  const { isViewer } = usePartners();
  const [activeTab, setActiveTab] = useState<Tab>('profile');

  const tabs = isViewer ? TABS.filter((tab) => tab.key === 'profile') : TABS;

  return (
    <div
      style={{
        maxWidth: 920,
        margin: '0 auto',
        padding: '32px 32px',
        display: 'flex',
        flexDirection: 'column',
        gap: 24,
      }}
    >
      <div>
        <h1 style={{ fontSize: 24, fontWeight: 600, color: T.gray100, margin: 0 }}>Settings</h1>
        <p style={{ fontSize: 14, color: T.gray60, margin: '6px 0 0' }}>
          {isViewer ? 'Manage your profile.' : 'Manage your profile, usage and team.'}
        </p>
      </div>

      {!isViewer && (
        <div style={{ borderBottom: `1px solid ${T.gray20}` }}>
          <div style={{ display: 'flex' }}>
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                style={{
                  padding: '12px 4px',
                  margin: '0 12px',
                  fontSize: 14,
                  fontWeight: 500,
                  border: 'none',
                  borderBottom: activeTab === tab.key ? `2px solid ${T.primary}` : '2px solid transparent',
                  marginBottom: -1,
                  color: activeTab === tab.key ? T.gray100 : T.gray60,
                  background: 'transparent',
                  cursor: 'pointer',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {(isViewer || activeTab === 'profile') && <ProfileTab />}
      {!isViewer && activeTab === 'usage' && <UsageTab />}
      {!isViewer && activeTab === 'members' && <MembersTab />}
      {!isViewer && activeTab === 'branding' && <BrandingTab />}
      {!isViewer && activeTab === 'api-keys' && <ApiKeysTab />}
    </div>
  );
};
