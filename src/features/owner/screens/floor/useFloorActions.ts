import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { OrderStatus } from '@/features/orders';
import { api } from '@/lib/api';
import { invalidateOwnerQueries } from '../../data/invalidateOwnerQueries';
import { ownerKeys } from '../../data/keys';
import { toast } from '../../kit';

/**
 * Move an order forward from a table's sheet (marking it paid opens the same sheet as Orders).
 * Refreshes the floor, the orders, and Today, because a table's status is derived from orders.
 */
export function useFloorActions(venueId: string) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const refresh = () =>
    invalidateOwnerQueries(client, [
      ownerKeys.floor(venueId),
      ownerKeys.orders(venueId),
      ownerKeys.dashboard(venueId),
    ]);
  const failed = () => toast.error(t('ownerKit.saveFailed'));

  const status = useMutation({
    mutationFn: (input: { id: string; next: OrderStatus }) =>
      api.ownerSetOrderStatus(input.id, { status: input.next }),
    onSuccess: refresh,
    onError: failed,
  });

  return {
    moveOrder: (id: string, next: OrderStatus) => status.mutate({ id, next }),
    moving: status.isPending,
  };
}

export type FloorActions = ReturnType<typeof useFloorActions>;
