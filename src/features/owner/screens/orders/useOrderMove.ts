import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import {
  nextFrontMove,
  nextOrderMove,
  orderTransition,
  type OrderStatus,
  type StaffRole,
} from '@/features/orders';
import type { Order } from '@/lib/api/types';
import { finishWord, statusKey } from '@/lib/orderTimeline';
import { invalidateOwnerQueries } from '../../data/invalidateOwnerQueries';
import { ownerKeys } from '../../data/keys';
import { toast } from '../../kit';

/**
 * Move a ticket to its next stage, from Orders or from Today. Every screen that shows orders
 * (Orders, Floor, Today) refreshes after a move. `front` limits it to the counter's steps
 * (Accept and Served) for the Orders board; the kitchen display does the cooking steps.
 */
export function useOrderMove(venueId: string, role: StaffRole, front = false) {
  const nextFor = (status: OrderStatus) =>
    front ? nextFrontMove(status, role) : nextOrderMove(status, role);
  const { t } = useTranslation();
  const client = useQueryClient();
  const move = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: OrderStatus;
      source?: Order['source'];
      undo?: boolean;
    }) => api.ownerSetOrderStatus(id, { status }),
    onSuccess: (_o, { status, source, undo }) => {
      toast.success(undo ? t('ownerOrders.undone') : t(statusKey({ status, source })));
      invalidateOwnerQueries(client, [
        ownerKeys.orders(venueId),
        ownerKeys.floor(venueId),
        ownerKeys.dashboard(venueId),
      ]);
    },
    onError: () => toast.error(t('ownerKit.saveFailed')),
  });
  return {
    /** The next-step label for this person, or null when they have none for this ticket. */
    label: (order: Order) => {
      const next = nextFor(order.status);
      if (!next) return null;
      // Pickup and delivery orders end as picked up or delivered, not served.
      return next.move === 'serve'
        ? t(`ownerOrders.move.${finishWord(order.source)}`)
        : t(`ownerOrders.move.${next.move}`);
    },
    busy: (order: Order) => move.isPending && move.variables?.id === order.id,
    run: (order: Order) => {
      const next = nextFor(order.status);
      if (next) move.mutate({ id: order.id, status: next.status, source: order.source });
    },
    /** Whether this person can send a ready ticket back to cooking (the kitchen's Undo). */
    canUndo: (order: Order) => orderTransition(order.status, 'undo', role) !== null,
    undo: (order: Order) => {
      if (orderTransition(order.status, 'undo', role))
        move.mutate({ id: order.id, status: 'preparing', undo: true });
    },
  };
}
