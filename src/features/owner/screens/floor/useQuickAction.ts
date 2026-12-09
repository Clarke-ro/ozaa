import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import type { FloorTable, Order, WaiterCall } from '@/lib/api/types';
import type { QuickAction } from './SeatingCard';
import type { FloorActions } from './useFloorActions';

/**
 * The one thing to do at a table that needs someone, right on its card: answer a call, or mark a
 * served bill paid. Unchanged from the old Floor cards.
 */
export function useQuickAction({
  calls,
  actions,
  bill,
  mayTakePay,
  onPay,
}: {
  calls: readonly WaiterCall[];
  actions: FloorActions;
  bill: Order | null;
  mayTakePay: boolean;
  onPay: (order: Order) => void;
}) {
  const { t } = useTranslation();
  return (item: FloorTable): QuickAction | undefined => {
    if (item.status === 'needs_waiter' && item.waiterCallId) {
      const id = item.waiterCallId;
      const call = calls.find((c) => c.id === id);
      const next = call?.status === 'acknowledged' ? 'resolved' : 'acknowledged';
      return {
        label: next === 'acknowledged' ? t('owner.onTheWay') : t('owner.doneCall'),
        busy: actions.answering,
        tint: 'alert',
        onPress: () => actions.answerCall(id, next),
      };
    }
    if (item.status === 'waiting_to_pay' && item.orderId && mayTakePay) {
      const id = item.orderId;
      return {
        label: t('ownerOrders.markPaid.open'),
        busy: false,
        tint: 'bill',
        onPress: () => {
          if (bill?.id === id) {
            onPay(bill);
            return;
          }
          void api
            .ownerGetOrder(id)
            .then(onPay)
            .catch(() => undefined);
        },
      };
    }
    return undefined;
  };
}
