import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { toMessageKey } from '@/lib/api/errors';
import type { OnlineFulfilment, OrderLineInput } from '@/lib/api/types';
import { ownerKeys } from '../../data/keys';
import { toast } from '../../kit';

/**
 * Send to kitchen (Register v2): the counter order goes to the kitchen unpaid, and staff take the
 * money later from Orders. The key is the register's one id per order, so a retry after a dropped
 * connection never makes a second order.
 */
export function useSendToKitchen(venueId: string, onSent: () => void) {
  const { t } = useTranslation();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (order: {
      clientOrderId: string;
      lines: OrderLineInput[];
      note: string;
      tableCode: string | null;
      fulfilment?: OnlineFulfilment;
      promoCode?: string;
    }) =>
      api.ownerCreateOrder(
        venueId,
        {
          clientOrderId: order.clientOrderId,
          lines: order.lines,
          tableCode: order.tableCode,
          note: order.note.trim() || undefined,
          ...(order.fulfilment ? { fulfilment: order.fulfilment } : {}),
          ...(order.promoCode ? { promoCode: order.promoCode } : {}),
        },
        { idempotencyKey: order.clientOrderId },
      ),
    onSuccess: (order) => {
      toast.success(t('ownerPos.sent', { number: order.number }));
      void client.invalidateQueries({ queryKey: ownerKeys.orders(venueId) });
      void client.invalidateQueries({ queryKey: ownerKeys.floor(venueId) });
      onSent();
    },
    onError: (error) => toast.error(t(toMessageKey(error))),
  });
}
