import { useEffect, useEffectEvent, useSyncExternalStore } from 'react';
import { wholesalersService, WholesalerPartnerStatus } from '../services/wholesalers.service';
import notificationsService from '../../services/notifications.service';
import { apiErrorMessage } from '../../utils/apiError';

type StatusAction = 'suspend' | 'reactivate';
type SettledListener = (id: string, newStatus: WholesalerPartnerStatus | null) => void;

const OUTCOMES: Record<StatusAction, { status: WholesalerPartnerStatus; success: string; failure: string }> = {
  suspend: { status: 'SUSPENDED', success: 'Partner suspended', failure: 'Failed to suspend partner' },
  reactivate: { status: 'ACTIVE', success: 'Partner reactivated', failure: 'Failed to reactivate partner' },
};

let pendingPartnerIds: ReadonlySet<string> = new Set();
const pendingListeners = new Set<() => void>();
const settledListeners = new Set<SettledListener>();

const setPendingPartnerIds = (ids: Iterable<string>) => {
  pendingPartnerIds = new Set(ids);
  pendingListeners.forEach((listener) => listener());
};

const subscribeToPending = (listener: () => void) => {
  pendingListeners.add(listener);
  return () => {
    pendingListeners.delete(listener);
  };
};

const getPendingPartnerIds = () => pendingPartnerIds;

async function changePartnerStatus(id: string, action: StatusAction): Promise<void> {
  if (pendingPartnerIds.has(id)) return;
  const { status, success, failure } = OUTCOMES[action];
  let newStatus: WholesalerPartnerStatus | null = null;
  setPendingPartnerIds([...pendingPartnerIds, id]);
  try {
    if (action === 'suspend') await wholesalersService.suspendPartner(id);
    else await wholesalersService.reactivatePartner(id);
    newStatus = status;
    notificationsService.success({ text: success });
  } catch (err) {
    notificationsService.error({ text: apiErrorMessage(err, failure) });
  } finally {
    settledListeners.forEach((listener) => listener(id, newStatus));
    setPendingPartnerIds([...pendingPartnerIds].filter((pendingId) => pendingId !== id));
  }
}

const suspend = (id: string) => changePartnerStatus(id, 'suspend');
const reactivate = (id: string) => changePartnerStatus(id, 'reactivate');

export function usePartnerStatusChange(onSettled: SettledListener) {
  const pendingIds = useSyncExternalStore(subscribeToPending, getPendingPartnerIds);
  const handleSettled = useEffectEvent(onSettled);

  useEffect(() => {
    const listener: SettledListener = (id, newStatus) => handleSettled(id, newStatus);
    settledListeners.add(listener);
    return () => {
      settledListeners.delete(listener);
    };
  }, []);

  return { pendingPartnerIds: pendingIds, suspend, reactivate };
}
