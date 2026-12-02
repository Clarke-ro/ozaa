import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import type { Order } from '@/lib/api/types';
import { invalidateOwnerQueries } from '../../data/invalidateOwnerQueries';
import { ownerKeys } from '../../data/keys';
import { ConfirmDialog, toast } from '../../kit';

/**
 * Turn a new order away from its ticket, after a confirm. Rejecting is a cancel on the server
 * (received -> cancelled), which only owners and managers may do.
 */
export function useRejectOrder(venueId: string) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [asking, setAsking] = useState<Order | null>(null);
  const reject = useMutation({
    mutationFn: (id: string) => api.ownerSetOrderStatus(id, { status: 'cancelled' }),
    onSuccess: () => {
      setAsking(null);
      invalidateOwnerQueries(client, [
        ownerKeys.orders(venueId),
        ownerKeys.floor(venueId),
        ownerKeys.dashboard(venueId),
      ]);
    },
    onError: () => toast.error(t('ownerKit.saveFailed')),
  });
  const dialog = (
    <ConfirmDialog
      visible={asking != null}
      title={t('ownerOrders.rejectTitle')}
      message={t('ownerOrders.rejectBody')}
      confirmLabel={t('ownerOrders.reject')}
      onConfirm={() => asking && reject.mutate(asking.id)}
      onCancel={() => setAsking(null)}
    />
  );
  return { ask: setAsking, dialog };
}
