import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import {
  TrashIcon,
  LockKeyIcon,
  EyeIcon,
  EyeSlashIcon,
  GearIcon,
  InfoIcon,
  DotsThreeVerticalIcon,
  CaretDownIcon,
  PencilSimpleIcon,
  PlusIcon,
  KeyIcon,
  ArrowCounterClockwiseIcon,
} from '@phosphor-icons/react';
import subAccountAxios from '../core/sub-account-axios';
import { subAccountS3CredentialsService, MemberAccessKey } from '../services/sub-account-s3-credentials.service';
import { subAccountAuthService } from '../services/sub-account-auth.service';
import { useSubAccount } from '../context/useSubAccount';
import notificationsService from '../../services/notifications.service';
import { AddMemberModal } from '../components/AddMemberModal';
import { SsoSection } from '../../components/sso/SsoSection';
import { subAccountSsoService } from '../services/sub-account-sso.service';
import { SectionCard, ReadField } from '../components/SettingsAtoms';
import { PublicSharingSection } from '../components/PublicSharingSection';
import { TwoFactorCard } from '../components/TwoFactorCard';
import { AssignPermissionsModal } from '../components/permissions-manager/AssignPermissionsModal';
import { PolicyDocument } from '../services/iamPolicy.service';
import Dialog from '../../components/Dialog';
import { ChangePasswordForm } from '../../components/ChangePasswordForm';
import { PASSWORD_MIN_LENGTH } from '../../components/auth/passwordPolicy';
import { Dropdown } from '../../components/Dropdown';
import { formatDate, formatDateTime } from '../../utils/formatDate';
import { copyToClipboard } from '../../utils/copyToClipboard';
import { auditService, AuditEventItem } from '../services/audit.service';
import { apiErrorMessage, hasApiErrorStatus } from '../../utils/apiError';

// ─── Design tokens (from design spec)
// surface-muted / input bg  → bg-gray-5   = #F3F3F8
// border                    → border-gray-10 = #E5E5EB
// fg-1 (primary text)       → text-gray-100 = #18181B
// fg-2 (secondary text)     → text-gray-80  = #3A3A3B
// fg-3 (tertiary/labels)    → text-gray-60  = #636367
// fg-4 (muted)              → text-gray-50  = #8E8E94
// primary blue              → bg-primary / text-primary = #0066FF
// primary hover             → bg-blue-60 = #0F62FE
// primary tint bg           → bg-primary/[0.08]
// success text/dot          → text-green / bg-green
// success bg                → bg-green/[0.12]

type Tab = 'profile' | 'members' | 'access-keys' | 'account' | 'audit';

interface MemberItem {
  id: string;
  email: string;
  role: string;
  createdAt: string;
}

function avatarInitials(email: string): string {
  const local = email.split('@')[0] ?? '';
  const parts = local.split(/[.\-_]/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return local.slice(0, 2).toUpperCase();
}

// ─── Shared atoms ────────────────────────────────────────────────────────────

/** Password input with eye toggle */
const AvatarSquare = ({ initials, variant }: { initials: string; variant: 'primary' | 'tint' }) => (
  <div
    className={`w-[132px] h-[132px] rounded-2xl flex items-center justify-center text-[48px] font-bold select-none shrink-0 ${
      variant === 'primary'
        ? 'bg-primary text-[color:var(--sub-account-primary-contrast,#FFFFFF)]'
        : 'bg-primary/[0.08] text-primary'
    }`}
  >
    {initials}
  </div>
);

/** Active / Primary pill */
const Pill = ({ type }: { type: 'active' | 'primary' }) => {
  const { t } = useTranslation('subaccount');
  return type === 'active' ? (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green/[0.12] text-green">
      <span className="w-1.5 h-1.5 rounded-full bg-green shrink-0" />
      {t('settings.accessKeys.active')}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-primary/[0.08] text-primary">
      <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
      {t('settings.accessKeys.primary')}
    </span>
  );
};

// ─── Profile Tab ──────────────────────────────────────────────────────────────

const ProfileTab = ({ entityId, memberId, role }: { entityId: string; memberId: string; role: string }) => {
  const { t } = useTranslation('subaccount');
  const [savedEmail, setSavedEmail] = useState('');
  const [email, setEmail] = useState('');
  const [memberCreatedAt, setMemberCreatedAt] = useState('');
  const [isSavingEmail, setIsSavingEmail] = useState(false);

  useEffect(() => {
    subAccountAxios
      .get<MemberItem[]>(`/sub-accounts/${entityId}/members`)
      .then((res) => {
        const me = res.data.find((m) => m.id === memberId);
        if (me) {
          setSavedEmail(me.email);
          setEmail(me.email);
          if (me.createdAt) setMemberCreatedAt(new Date(me.createdAt).toLocaleDateString());
        }
      })
      .catch(() => {});
  }, [entityId, memberId]);

  const initials = email ? avatarInitials(email) : '—';
  const canUpdate = email.trim().length > 0 && email !== savedEmail;
  const handleUpdateEmail = async () => {
    if (!canUpdate) return;
    setIsSavingEmail(true);
    try {
      await subAccountAxios.patch(`/sub-accounts/${entityId}/members/${memberId}`, { email: email.trim() });
      setSavedEmail(email.trim());
      notificationsService.success({ text: t('settings.profile.emailUpdated') });
    } catch (err) {
      notificationsService.error({ text: apiErrorMessage(err, t('settings.profile.emailUpdateFailed')) });
    } finally {
      setIsSavingEmail(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <SectionCard
        title={t('settings.profile.sectionTitle')}
        action={
          <button
            disabled={!canUpdate || isSavingEmail}
            className="inline-flex items-center gap-2 h-8 px-3 bg-surface border border-gray-100/10 text-gray-80 rounded-lg text-sm font-medium hover:bg-gray-1 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            onClick={handleUpdateEmail}
          >
            <PencilSimpleIcon size={14} />
            {isSavingEmail ? t('settings.profile.saving') : t('settings.profile.update')}
          </button>
        }
      >
        <div className="flex gap-8">
          <div className="flex flex-col items-center gap-3">
            <AvatarSquare initials={initials} variant="primary" />
            <Pill type="active" />
          </div>
          <div className="flex-1 flex flex-col gap-4">
            <div>
              <p className="text-sm font-medium text-gray-100 mb-1.5">{t('settings.profile.emailLabel')}</p>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 bg-gray-5 border border-gray-10 rounded-lg px-3 text-sm text-gray-80 outline-none transition-colors focus:bg-white focus:border-primary"
              />
            </div>
            <ReadField label={t('settings.profile.memberRoleLabel')} value={role} />
            <ReadField label={t('settings.profile.createdAtLabel')} value={memberCreatedAt} />
          </div>
        </div>
      </SectionCard>

      <SectionCard title={t('settings.profile.changePasswordTitle')}>
        <ChangePasswordForm
          labels={{
            oldPassword: t('settings.profile.oldPasswordLabel'),
            newPassword: t('settings.profile.newPasswordLabel'),
            newPasswordPlaceholder: t('settings.profile.newPasswordPlaceholder', { min: PASSWORD_MIN_LENGTH }),
            confirmPassword: t('settings.profile.confirmPasswordLabel'),
            confirmPasswordPlaceholder: t('settings.profile.confirmPasswordPlaceholder'),
            sameAsCurrent: t('settings.profile.passwordSameAsCurrent'),
            mismatch: t('settings.profile.passwordsDoNotMatch'),
            submit: t('settings.profile.update'),
            saving: t('settings.profile.saving'),
            success: t('settings.profile.passwordUpdated'),
            failure: t('settings.profile.passwordUpdateFailed'),
          }}
          onSubmit={async (oldPassword, newPassword) => {
            const { data } = await subAccountAxios.patch<{ token?: string }>(
              `/sub-accounts/${entityId}/members/${memberId}`,
              { oldPassword, newPassword },
            );
            if (data?.token) subAccountAuthService.setToken(data.token);
          }}
        />
      </SectionCard>

      <TwoFactorCard />
    </div>
  );
};

// ─── Members Tab ──────────────────────────────────────────────────────────────

const MembersTab = ({
  entityId,
  ssoEnabled,
  currentMemberId,
}: {
  entityId: string;
  ssoEnabled: boolean;
  currentMemberId: string;
}) => {
  const { t } = useTranslation('subaccount');
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [deletingMemberId, setDeletingMemberId] = useState<string | null>(null);
  const [memberToDelete, setMemberToDelete] = useState<MemberItem | null>(null);
  const [permissionMember, setPermissionMember] = useState<MemberItem | null>(null);
  const [isAssigningPermission, setIsAssigningPermission] = useState(false);
  // The session JWT's `ssoEnabled` claim is only as fresh as the token itself —
  // it won't reflect SSO being configured/disabled in a different tab or session.
  // Fetch the live value so "password optional when SSO is enabled" actually holds.
  const [ssoConfigured, setSsoConfigured] = useState(ssoEnabled);

  const fetchMembers = async () => {
    setIsLoading(true);
    try {
      const res = await subAccountAxios.get<MemberItem[]>(`/sub-accounts/${entityId}/members`);
      setMembers(res.data);
    } catch {
      notificationsService.error({ text: t('settings.members.loadFailed') });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!entityId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchMembers();
    subAccountSsoService
      .getSsoConfig(entityId)
      .then((config) => setSsoConfigured(config.configured))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityId]);

  const onAddMember = async (email: string, password: string | undefined, role: 'admin' | 'standard') => {
    setIsAddingMember(true);
    try {
      await subAccountAxios.post(`/sub-accounts/${entityId}/members`, { email, password, role });
      notificationsService.success({ text: t('settings.members.memberAdded') });
      setIsAddMemberOpen(false);
      await fetchMembers();
    } catch (err) {
      notificationsService.error({ text: apiErrorMessage(err, t('settings.members.addMemberFailed')) });
    } finally {
      setIsAddingMember(false);
    }
  };

  const onDeleteMember = async () => {
    if (!memberToDelete) return;
    setDeletingMemberId(memberToDelete.id);
    try {
      await subAccountAxios.delete(`/sub-accounts/${entityId}/members/${memberToDelete.id}`);
      notificationsService.success({ text: t('settings.members.memberRemoved') });
      setMemberToDelete(null);
      await fetchMembers();
    } catch {
      notificationsService.error({ text: t('settings.members.removeMemberFailed') });
    } finally {
      setDeletingMemberId(null);
    }
  };

  const onAssignPermissions = async (policy: PolicyDocument) => {
    if (!permissionMember) return;
    setIsAssigningPermission(true);
    try {
      await subAccountAxios.put(`/sub-accounts/${entityId}/members/${permissionMember.id}/permissions`, {
        statement: policy.Statement,
      });
      notificationsService.success({ text: t('settings.members.permissionsUpdated') });
      setPermissionMember(null);
    } catch {
      notificationsService.error({ text: t('settings.members.permissionsUpdateFailed') });
    } finally {
      setIsAssigningPermission(false);
    }
  };

  const onFetchPermissions = async (): Promise<PolicyDocument | null> => {
    if (!permissionMember) return null;
    try {
      const { data } = await subAccountAxios.get(
        `/sub-accounts/${entityId}/members/${permissionMember.id}/permissions`,
      );
      if (!data?.statement?.length) return null;
      return { Version: '2012-10-17', Statement: data.statement };
    } catch {
      return null;
    }
  };

  return (
    <SectionCard
      title={t('settings.members.sectionTitle')}
      action={
        <button
          onClick={() => setIsAddMemberOpen(true)}
          className="inline-flex items-center gap-2 h-10 px-4 bg-primary hover:bg-primary-dark text-[color:var(--sub-account-primary-contrast,#FFFFFF)] rounded-lg text-sm font-medium transition-colors"
        >
          <PlusIcon size={14} weight="bold" />
          {t('settings.members.addMember')}
        </button>
      }
    >
      {ssoConfigured && <p className="text-sm text-gray-60 mb-4">{t('settings.members.ssoEnabledHint')}</p>}
      {isLoading ? (
        <p className="text-sm text-gray-50">{t('settings.members.loading')}</p>
      ) : members.length === 0 ? (
        <p className="text-sm text-gray-50">{t('settings.members.empty')}</p>
      ) : (
        <table className="w-full">
          <thead>
            <tr className="border-t border-b border-gray-10">
              <th className="text-left py-3 text-xs font-medium uppercase tracking-[0.04em] text-gray-60">
                {t('settings.members.columnEmail')}
              </th>
              <th className="text-left py-3 text-xs font-medium uppercase tracking-[0.04em] text-gray-60">
                {t('settings.members.columnRole')}
              </th>
              <th className="text-left py-3 text-xs font-medium uppercase tracking-[0.04em] text-gray-60">
                {t('settings.members.columnAdded')}
              </th>
              <th className="w-[88px]" />
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id} className="border-b border-gray-10/60">
                <td className="py-3.5">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/[0.08] text-primary flex items-center justify-center text-xs font-bold shrink-0 select-none">
                      {avatarInitials(m.email)}
                    </div>
                    <span className="text-sm text-gray-100">{m.email}</span>
                  </div>
                </td>
                <td className="py-3.5 text-sm text-gray-80">
                  {m.role ? m.role.charAt(0).toUpperCase() + m.role.slice(1) : t('settings.members.roleStandard')}
                </td>
                <td className="py-3.5 text-sm text-gray-80">
                  {m.createdAt ? new Date(m.createdAt).toLocaleDateString() : '—'}
                </td>
                <td className="py-3.5">
                  <div className="flex items-center gap-1 justify-end">
                    <button
                      onClick={() => setPermissionMember(m)}
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-60 hover:text-gray-80 transition-colors"
                      title={t('settings.members.assignPermissions')}
                    >
                      <LockKeyIcon size={16} />
                    </button>
                    {m.id !== currentMemberId && (
                      <button
                        onClick={() => setMemberToDelete(m)}
                        disabled={deletingMemberId === m.id}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-60 hover:text-red disabled:opacity-40 transition-colors"
                        title={t('settings.members.removeMember')}
                      >
                        <TrashIcon size={16} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <AddMemberModal
        isOpen={isAddMemberOpen}
        isLoading={isAddingMember}
        ssoEnabled={ssoConfigured}
        onClose={() => setIsAddMemberOpen(false)}
        onAdd={onAddMember}
      />
      {permissionMember && (
        <AssignPermissionsModal
          isOpen={!!permissionMember}
          isLoading={isAssigningPermission}
          memberEmail={permissionMember.email}
          onClose={() => setPermissionMember(null)}
          onAssign={onAssignPermissions}
          onFetchPermissions={onFetchPermissions}
        />
      )}
      <Dialog
        isOpen={!!memberToDelete}
        onClose={() => setMemberToDelete(null)}
        onPrimaryAction={onDeleteMember}
        onSecondaryAction={() => setMemberToDelete(null)}
        isLoading={!!deletingMemberId}
        primaryAction={t('settings.members.removeMember')}
        secondaryAction={t('actions.cancel')}
        primaryActionColor="danger"
        title={t('settings.members.removeMemberConfirmTitle')}
        subtitle={t('settings.members.removeMemberConfirmSubtitle', { email: memberToDelete?.email })}
      />
    </SectionCard>
  );
};

// ─── Access Keys Tab ──────────────────────────────────────────────────────────

const MAX_ACCESS_KEYS = 2;

const AccessKeysTab = ({ entityId, memberId }: { entityId: string; memberId: string }) => {
  const { t } = useTranslation('subaccount');
  const [accessKeys, setAccessKeys] = useState<MemberAccessKey[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [revealedKeyIds, setRevealedKeyIds] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [keyToDelete, setKeyToDelete] = useState<MemberAccessKey | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchAccessKeys = async () => {
    setIsLoading(true);
    try {
      setAccessKeys(await subAccountS3CredentialsService.listAccessKeys(entityId, memberId));
    } catch {
      notificationsService.error({ text: t('settings.accessKeys.loadFailed') });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchAccessKeys();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityId, memberId]);

  const toggleRevealed = (accessKeyId: string) =>
    setRevealedKeyIds((ids) =>
      ids.includes(accessKeyId) ? ids.filter((id) => id !== accessKeyId) : [...ids, accessKeyId],
    );

  const onRegenerate = async () => {
    setIsRegenerating(true);
    try {
      await subAccountS3CredentialsService.regenerateCredentials(entityId, memberId);
      setRevealedKeyIds([]);
      setConfirmOpen(false);
      notificationsService.success({ text: t('settings.accessKeys.regenerated') });
      await fetchAccessKeys();
    } catch {
      notificationsService.error({ text: t('settings.accessKeys.regenerateFailed') });
    } finally {
      setIsRegenerating(false);
    }
  };

  const onGenerate = async () => {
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

  const onDelete = async () => {
    if (!keyToDelete) return;
    setIsDeleting(true);
    try {
      await subAccountS3CredentialsService.deleteAccessKey(entityId, memberId, keyToDelete.accessKeyId);
      setKeyToDelete(null);
      notificationsService.success({ text: t('settings.accessKeys.deleted') });
      await fetchAccessKeys();
    } catch {
      notificationsService.error({ text: t('settings.accessKeys.deleteFailed') });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="bg-surface border border-gray-10 rounded-xl p-6"
      style={{ boxShadow: '0 1px 2px 0 rgba(0,0,0,0.05)' }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-gray-100">{t('settings.accessKeys.title')}</h2>
          <InfoIcon size={15} className="text-gray-50" />
        </div>
        <Dropdown
          width="w-60"
          button={
            <div className="inline-flex items-center gap-2 h-8 px-3 bg-surface border border-gray-100/10 text-gray-80 rounded-lg text-sm font-medium hover:bg-gray-1 cursor-pointer select-none whitespace-nowrap transition-colors">
              <GearIcon size={14} />
              {t('settings.accessKeys.manage')}
              <CaretDownIcon size={12} />
            </div>
          }
          items={[
            {
              label: t('settings.accessKeys.generate'),
              onClick: onGenerate,
              disabled: isLoading || isGenerating || accessKeys.length >= MAX_ACCESS_KEYS,
              render: () => (
                <span className="flex items-center gap-3 text-sm">
                  <KeyIcon size={16} />
                  {t('settings.accessKeys.generate')}
                </span>
              ),
            },
            {
              label: t('settings.accessKeys.regenerate'),
              onClick: () => setConfirmOpen(true),
              render: () => (
                <span className="flex items-center gap-3 text-sm text-red">
                  <ArrowCounterClockwiseIcon size={16} />
                  {t('settings.accessKeys.regenerate')}
                </span>
              ),
            },
          ]}
        />
      </div>

      <div className="mt-4">
        {isLoading && accessKeys.length === 0 ? (
          <p className="text-sm text-gray-50 pt-5">{t('settings.accessKeys.loading')}</p>
        ) : accessKeys.length === 0 ? (
          <p className="text-sm text-gray-50 pt-5">{t('settings.accessKeys.empty')}</p>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-t border-b border-gray-10">
                <th className="text-left py-3 text-xs font-medium uppercase tracking-[0.04em] text-gray-60 w-[1.2fr]">
                  {t('settings.accessKeys.columnName')}
                </th>
                <th className="text-left py-3 text-xs font-medium uppercase tracking-[0.04em] text-gray-60">
                  {t('settings.accessKeys.columnKey')}
                </th>
                <th className="text-left py-3 text-xs font-medium uppercase tracking-[0.04em] text-gray-60">
                  {t('settings.accessKeys.columnCreatedOn')}
                </th>
                <th className="w-[120px]" />
              </tr>
            </thead>
            <tbody>
              {accessKeys.map((accessKey) => {
                const revealed = revealedKeyIds.includes(accessKey.accessKeyId);
                return (
                  <tr key={accessKey.accessKeyId} className="border-b border-gray-10/60">
                    <td className="py-3.5 text-sm font-medium text-gray-100">
                      {accessKey.primary
                        ? t('settings.accessKeys.rootAccessKey')
                        : t('settings.accessKeys.secondaryAccessKey')}
                    </td>
                    <td className="py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm text-gray-80">
                          {revealed ? accessKey.accessKeyId : accessKey.accessKeyId.slice(0, 8) + '••••••••••••'}
                        </span>
                        <button
                          onClick={() => toggleRevealed(accessKey.accessKeyId)}
                          className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-60 hover:text-gray-80 transition-colors"
                        >
                          {revealed ? <EyeSlashIcon size={15} /> : <EyeIcon size={15} />}
                        </button>
                      </div>
                    </td>
                    <td className="py-3.5 text-sm text-gray-50">
                      {formatDate(accessKey.createdAt ? new Date(accessKey.createdAt) : undefined)}
                    </td>
                    <td className="py-3.5">
                      <div className="flex items-center gap-2 justify-end">
                        {accessKey.primary && <Pill type="primary" />}
                        <Dropdown
                          width="w-44"
                          button={
                            <button className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-80 hover:text-gray-100 transition-colors">
                              <DotsThreeVerticalIcon size={17} />
                            </button>
                          }
                          items={[
                            {
                              label: t('settings.accessKeys.copyAccessKey'),
                              onClick: async () => {
                                await copyToClipboard(accessKey.accessKeyId);
                                notificationsService.success({ text: t('settings.accessKeys.accessKeyCopied') });
                              },
                            },
                            {
                              label: t('settings.accessKeys.copySecretKey'),
                              onClick: async () => {
                                await copyToClipboard(accessKey.secretAccessKey);
                                notificationsService.success({ text: t('settings.accessKeys.secretKeyCopied') });
                              },
                            },
                            ...(accessKey.primary
                              ? []
                              : [
                                  {
                                    label: t('settings.accessKeys.deleteKey'),
                                    onClick: () => setKeyToDelete(accessKey),
                                    render: () => (
                                      <span className="text-red">{t('settings.accessKeys.deleteKey')}</span>
                                    ),
                                  },
                                ]),
                          ]}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <Dialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onPrimaryAction={onRegenerate}
        onSecondaryAction={() => setConfirmOpen(false)}
        isLoading={isRegenerating}
        primaryAction={t('settings.accessKeys.regenerate')}
        secondaryAction={t('actions.cancel')}
        primaryActionColor="danger"
        title={t('settings.accessKeys.regenerateConfirmTitle')}
        subtitle={t('settings.accessKeys.regenerateConfirmSubtitle')}
      />
      <Dialog
        isOpen={!!keyToDelete}
        onClose={() => setKeyToDelete(null)}
        onPrimaryAction={onDelete}
        onSecondaryAction={() => setKeyToDelete(null)}
        isLoading={isDeleting}
        primaryAction={t('settings.accessKeys.deleteKey')}
        secondaryAction={t('actions.cancel')}
        primaryActionColor="danger"
        title={t('settings.accessKeys.deleteConfirmTitle')}
        subtitle={t('settings.accessKeys.deleteConfirmSubtitle')}
      />
    </div>
  );
};

// ─── Account Tab ──────────────────────────────────────────────────────────────

const AccountTab = ({ entityId, memberId, isAdmin }: { entityId: string; memberId: string; isAdmin?: boolean }) => {
  const { t } = useTranslation('subaccount');
  const { entityCreatedAt, refreshClaims } = useSubAccount();
  const [email, setEmail] = useState('');

  useEffect(() => {
    subAccountAxios
      .get<MemberItem[]>(`/sub-accounts/${entityId}/members`)
      .then((res) => {
        const me = res.data.find((m) => m.id === memberId);
        if (me) setEmail(me.email);
      })
      .catch(() => {});
  }, [entityId, memberId]);

  const createdAt = entityCreatedAt ? new Date(entityCreatedAt).toLocaleDateString() : '';
  const initials = email ? avatarInitials(email) : '—';

  return (
    <div className="flex flex-col gap-6">
      <SectionCard title={t('settings.account.sectionTitle')}>
        <div className="flex gap-8">
          <div className="flex flex-col items-center gap-3">
            <AvatarSquare initials={initials} variant="tint" />
            <Pill type="active" />
          </div>
          <div className="flex-1 flex flex-col gap-4">
            <ReadField label={t('settings.account.emailLabel')} value={email} />
            <ReadField label={t('settings.account.accountNumberLabel')} value={entityId} mono />
            <ReadField label={t('settings.account.createdAtLabel')} value={createdAt} />
          </div>
        </div>
      </SectionCard>
      {isAdmin && <PublicSharingSection entityId={entityId} />}
      {isAdmin && (
        <SsoSection
          entityId={entityId}
          memberId={memberId}
          onTokenReissued={(token) => {
            subAccountAuthService.setToken(token);
            refreshClaims();
          }}
        />
      )}
    </div>
  );
};

// ─── Audit Log Tab ────────────────────────────────────────────────────────────

const AUDIT_PAGE_SIZE = 50;
const ELLIPSIS = '...';
const RESOURCE_MAX_CHARS = 31;
const RESOURCE_MIN_ROOT_CHARS = 8;

const EMPTY_FILTERS = { from: '', to: '', actorEmail: '', resourcePath: '' };

const clip = (value: string, max: number) => `${value.slice(0, max - ELLIPSIS.length)}${ELLIPSIS}`;

const shortenResourcePath = (path: string): string => {
  if (path.length <= RESOURCE_MAX_CHARS) return path;

  const isFolder = path.endsWith('/');
  const segments = path.replace(/\/+$/, '').split('/');
  if (segments.length === 1) return clip(path, RESOURCE_MAX_CHARS);

  const name = `${segments[segments.length - 1]}${isFolder ? '/' : ''}`;
  const prefix = `${ELLIPSIS}/`;
  if (name.length > RESOURCE_MAX_CHARS - prefix.length) {
    return `${prefix}${clip(name, RESOURCE_MAX_CHARS - prefix.length)}`;
  }

  const middle = segments.length > 2 ? `${ELLIPSIS}/` : '';
  const rootBudget = RESOURCE_MAX_CHARS - name.length - middle.length - 1;
  if (rootBudget < RESOURCE_MIN_ROOT_CHARS) return `${prefix}${name}`;

  const root = segments[0];
  return `${root.length > rootBudget ? clip(root, rootBudget) : root}/${middle}${name}`;
};

const TruncatedCell = ({ text, title, className }: { text: string; title?: string; className?: string }) => (
  <div className={`truncate ${className ?? ''}`} title={title ?? text}>
    {text}
  </div>
);

const FilterField = ({
  label,
  type = 'text',
  value,
  placeholder,
  onChange,
}: {
  label: string;
  type?: string;
  value: string;
  placeholder?: string;
  onChange: (v: string) => void;
}) => (
  <div className="flex flex-col gap-1.5">
    <label className="text-xs font-medium text-gray-60">{label}</label>
    <input
      type={type}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="h-9 bg-gray-5 border border-gray-10 rounded-lg px-3 text-sm text-gray-80 outline-none transition-colors focus:bg-white focus:border-primary"
    />
  </div>
);

const AuditTab = ({ entityId }: { entityId: string }) => {
  const { t } = useTranslation('subaccount');
  const [draftFilters, setDraftFilters] = useState(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_FILTERS);
  const [events, setEvents] = useState<AuditEventItem[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  const fetchEvents = async () => {
    setIsLoading(true);
    try {
      const { from, to, actorEmail, resourcePath } = appliedFilters;
      const response = await auditService.listAuditEvents(entityId, {
        from: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
        to: to ? new Date(`${to}T23:59:59.999`).toISOString() : undefined,
        actorEmail: actorEmail || undefined,
        resourcePath: resourcePath || undefined,
        limit: AUDIT_PAGE_SIZE,
        offset,
      });
      setEvents(response.events);
      setTotal(response.total);
    } catch {
      notificationsService.error({ text: t('settings.audit.loadFailed') });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!entityId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchEvents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityId, appliedFilters, offset]);

  const onApply = () => {
    setOffset(0);
    setAppliedFilters(draftFilters);
  };

  const onClear = () => {
    setOffset(0);
    setDraftFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
  };

  const rangeStart = total === 0 ? 0 : offset + 1;
  const rangeEnd = Math.min(offset + AUDIT_PAGE_SIZE, total);

  return (
    <SectionCard title={t('settings.audit.title')}>
      <p className="text-sm text-gray-60 mb-4">{t('settings.audit.subtitle')}</p>

      <div className="grid grid-cols-4 gap-3 mb-4">
        <FilterField
          label={t('settings.audit.filterFrom')}
          type="date"
          value={draftFilters.from}
          onChange={(v) => setDraftFilters({ ...draftFilters, from: v })}
        />
        <FilterField
          label={t('settings.audit.filterTo')}
          type="date"
          value={draftFilters.to}
          onChange={(v) => setDraftFilters({ ...draftFilters, to: v })}
        />
        <FilterField
          label={t('settings.audit.filterActor')}
          value={draftFilters.actorEmail}
          placeholder={t('settings.audit.filterActorPlaceholder')}
          onChange={(v) => setDraftFilters({ ...draftFilters, actorEmail: v })}
        />
        <FilterField
          label={t('settings.audit.filterResource')}
          value={draftFilters.resourcePath}
          placeholder={t('settings.audit.filterResourcePlaceholder')}
          onChange={(v) => setDraftFilters({ ...draftFilters, resourcePath: v })}
        />
      </div>

      <div className="flex items-center gap-2 mb-4">
        <button
          onClick={onApply}
          className="h-9 px-4 rounded-lg bg-primary text-sm font-medium text-[color:var(--sub-account-primary-contrast,#FFFFFF)] hover:bg-blue-60 transition-colors"
        >
          {t('settings.audit.applyFilters')}
        </button>
        <button
          onClick={onClear}
          className="h-9 px-4 rounded-lg border border-gray-10 text-sm font-medium text-gray-80 hover:bg-gray-5 transition-colors"
        >
          {t('settings.audit.clearFilters')}
        </button>
      </div>

      {isLoading ? (
        <p className="text-sm text-gray-50">{t('settings.audit.loading')}</p>
      ) : events.length === 0 ? (
        <p className="text-sm text-gray-50">{t('settings.audit.empty')}</p>
      ) : (
        <>
          <table className="w-full table-fixed">
            <thead>
              <tr className="border-t border-b border-gray-10">
                <th className="w-[14%] text-left py-3 text-xs font-medium uppercase tracking-[0.04em] text-gray-60">
                  {t('settings.audit.columnEvent')}
                </th>
                <th className="w-[19%] text-left py-3 text-xs font-medium uppercase tracking-[0.04em] text-gray-60">
                  {t('settings.audit.columnActor')}
                </th>
                <th className="w-[33%] text-left py-3 text-xs font-medium uppercase tracking-[0.04em] text-gray-60">
                  {t('settings.audit.columnResource')}
                </th>
                <th className="w-[14%] text-left py-3 text-xs font-medium uppercase tracking-[0.04em] text-gray-60">
                  {t('settings.audit.columnIp')}
                </th>
                <th className="w-[20%] text-left py-3 text-xs font-medium uppercase tracking-[0.04em] text-gray-60">
                  {t('settings.audit.columnTimestamp')}
                </th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id} className="border-b border-gray-10/60">
                  <td className="py-3.5 pr-4 text-sm text-gray-100">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="min-w-0 break-words">{t(`settings.audit.eventType.${event.eventType}`)}</span>
                      {event.status === 'incomplete' && (
                        <span
                          className="shrink-0 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-5 text-gray-60"
                          title={t('settings.audit.incompleteHint')}
                        >
                          {t('settings.audit.incomplete')}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 pr-4 text-sm text-gray-80">
                    <TruncatedCell
                      text={event.actorEmail ?? (event.anonymous ? t('settings.audit.anonymousActor') : '—')}
                    />
                  </td>
                  <td className="py-3.5 pr-4 text-sm text-gray-80">
                    {event.resourcePath ? (
                      <TruncatedCell text={shortenResourcePath(event.resourcePath)} title={event.resourcePath} />
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="py-3.5 pr-4 text-sm text-gray-80">
                    <TruncatedCell text={event.ip ?? '—'} />
                  </td>
                  <td className="py-3.5 text-sm text-gray-80">
                    <TruncatedCell text={formatDateTime(new Date(event.timestamp))} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex items-center justify-between mt-4">
            <p className="text-sm text-gray-60">
              {t('settings.audit.pageRange', { start: rangeStart, end: rangeEnd, total })}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setOffset(Math.max(0, offset - AUDIT_PAGE_SIZE))}
                disabled={offset === 0}
                className="h-9 px-4 rounded-lg border border-gray-10 text-sm font-medium text-gray-80 hover:bg-gray-5 disabled:opacity-40 transition-colors"
              >
                {t('settings.audit.previous')}
              </button>
              <button
                onClick={() => setOffset(offset + AUDIT_PAGE_SIZE)}
                disabled={rangeEnd >= total}
                className="h-9 px-4 rounded-lg border border-gray-10 text-sm font-medium text-gray-80 hover:bg-gray-5 disabled:opacity-40 transition-colors"
              >
                {t('settings.audit.next')}
              </button>
            </div>
          </div>
        </>
      )}
    </SectionCard>
  );
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export const SubAccountSettingsPage = () => {
  const { t } = useTranslation('subaccount');
  const { entityId, memberId, isAdmin, ssoEnabled, auditLogEnabled } = useSubAccount();
  const [searchParams, setSearchParams] = useSearchParams();

  const TABS: { key: Tab; label: string }[] = [
    { key: 'profile', label: t('settings.tabProfile') },
    { key: 'members', label: t('settings.tabMembers') },
    { key: 'access-keys', label: t('settings.tabAccessKeys') },
    { key: 'account', label: t('settings.tabAccount') },
    ...(isAdmin && auditLogEnabled ? [{ key: 'audit' as Tab, label: t('settings.tabAudit') }] : []),
  ];

  const role = (() => {
    try {
      const token = localStorage.getItem('subAccountToken');
      if (!token) return 'standard';
      const payload = JSON.parse(atob(token.split('.')[1]));
      return (payload.role as string) ?? 'standard';
    } catch {
      return 'standard';
    }
  })();

  const visibleTabs = isAdmin ? TABS : TABS.filter((t) => t.key !== 'members');
  const activeTab = visibleTabs.find((tab) => tab.key === searchParams.get('tab'))?.key ?? 'profile';
  const setActiveTab = (tab: Tab) => setSearchParams({ tab });

  return (
    <div className="max-w-[920px] mx-auto px-8 py-8 flex flex-col gap-6">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-semibold text-gray-100">{t('settings.title')}</h1>
        <p className="text-sm text-gray-60 mt-1.5">{t('settings.subtitle')}</p>
      </div>

      {/* Tab bar */}
      <div className="border-b border-gray-10">
        <div className="flex">
          {visibleTabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-1 py-3 mx-3 text-sm font-medium border-b-2 -mb-px transition-colors first:ml-0 ${
                activeTab === tab.key
                  ? 'border-primary text-gray-100'
                  : 'border-transparent text-gray-60 hover:text-gray-80'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      {activeTab === 'profile' && entityId && memberId && (
        <ProfileTab entityId={entityId} memberId={memberId} role={role} />
      )}
      {activeTab === 'members' && entityId && memberId && (
        <MembersTab entityId={entityId} ssoEnabled={ssoEnabled} currentMemberId={memberId} />
      )}
      {activeTab === 'access-keys' && entityId && memberId && <AccessKeysTab entityId={entityId} memberId={memberId} />}
      {activeTab === 'account' && entityId && memberId && (
        <AccountTab entityId={entityId} memberId={memberId} isAdmin={isAdmin} />
      )}
      {activeTab === 'audit' && entityId && isAdmin && auditLogEnabled && <AuditTab entityId={entityId} />}
    </div>
  );
};
