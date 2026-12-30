import { useEffect, useRef, useState } from 'react';
import {
  wholesalersService,
  WholesalerPartnerDetail,
  WholesalerPartnerUsageSummary,
} from '../services/wholesalers.service';
import notificationsService from '../../services/notifications.service';
import { apiErrorMessage, hasApiErrorStatus } from '../../utils/apiError';
import { usePartnerStatusChange } from './usePartnerStatusChange';

const NOT_FOUND_STATUSES = [400, 403, 404];

export type WholesalerPartnerLoad =
  | {
      kind: 'loaded';
      partner: WholesalerPartnerDetail;
      usage: WholesalerPartnerUsageSummary | null;
      usageError?: string;
    }
  | { kind: 'notFound' }
  | { kind: 'error'; message: string };

export async function loadWholesalerPartner(id: string): Promise<WholesalerPartnerLoad> {
  const [partner, usage] = await Promise.allSettled([
    wholesalersService.getPartner(id),
    wholesalersService.getPartnerUsageSummary(id),
  ]);

  // When the partner can't be loaded the usage request fails for the same reason, so only the partner error counts.
  if (partner.status === 'rejected') {
    if (NOT_FOUND_STATUSES.some((status) => hasApiErrorStatus(partner.reason, status))) return { kind: 'notFound' };
    return { kind: 'error', message: apiErrorMessage(partner.reason, 'Failed to load partner') };
  }
  if (usage.status === 'rejected') {
    return {
      kind: 'loaded',
      partner: partner.value,
      usage: null,
      usageError: apiErrorMessage(usage.reason, 'Failed to load partner usage'),
    };
  }
  return { kind: 'loaded', partner: partner.value, usage: usage.value };
}

export function useWholesalerPartner(id: string | undefined) {
  const [partner, setPartner] = useState<WholesalerPartnerDetail>();
  const [usage, setUsage] = useState<WholesalerPartnerUsageSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const loadedIdRef = useRef<string>(undefined);

  useEffect(() => {
    if (!id) return;
    let stale = false;
    if (loadedIdRef.current !== id) {
      loadedIdRef.current = undefined;
      setPartner(undefined);
      setNotFound(false);
      setLoading(true);
    }
    loadWholesalerPartner(id).then((result) => {
      if (stale) return;
      if (result.kind === 'notFound') {
        setNotFound(true);
      } else if (result.kind === 'error') {
        notificationsService.error({ text: result.message });
      } else {
        loadedIdRef.current = id;
        setPartner(result.partner);
        setUsage(result.usage);
        if (result.usageError) notificationsService.error({ text: result.usageError });
      }
      setLoading(false);
    });
    return () => {
      stale = true;
    };
  }, [id, reloadKey]);

  const reload = () => setReloadKey((key) => key + 1);

  const rename = async (name: string) => {
    if (!partner) return;
    await wholesalersService.updatePartnerName(partner.id, name);
    setPartner((current) => (current?.id === partner.id ? { ...current, name } : current));
    reload();
  };

  const { pendingPartnerIds, suspend, reactivate } = usePartnerStatusChange((changedId, newStatus) => {
    if (changedId !== id) return;
    if (newStatus) setPartner((current) => (current?.id === id ? { ...current, status: newStatus } : current));
    reload();
  });
  const isStatusPending = Boolean(id && pendingPartnerIds.has(id));

  return { partner, usage, loading, notFound, isStatusPending, rename, suspend, reactivate };
}
