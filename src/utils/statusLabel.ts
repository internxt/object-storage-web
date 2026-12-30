export type StatusTone = 'green' | 'red' | 'gray' | 'amber';

export const STATUSES: Record<string, { tone: StatusTone; label: string }> = {
  ACTIVE: { tone: 'green', label: 'Active' },
  PAID_ACCOUNT: { tone: 'green', label: 'Paid' },
  SUSPENDED: { tone: 'gray', label: 'Suspended' },
  PARTNER_SUSPENDED: { tone: 'gray', label: 'Suspended' },
  DEACTIVATED: { tone: 'gray', label: 'Deactivated' },
  EXPIRED: { tone: 'red', label: 'Expired' },
  PENDING_DELETION: { tone: 'amber', label: 'Pending deletion' },
  DELETED: { tone: 'red', label: 'Deleted' },
};

export const statusLabel = (status?: string | null): string => (status ? (STATUSES[status]?.label ?? status) : '');

export const toConsoleStatus = (status: string): 'PAID_ACCOUNT' | 'SUSPENDED' | 'PENDING_DELETION' | 'DELETED' => {
  if (status === 'SUSPENDED' || status === 'PARTNER_SUSPENDED') return 'SUSPENDED';
  if (status === 'PENDING_DELETION' || status === 'DELETED') return status;
  return 'PAID_ACCOUNT';
};
