import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import type { FloorTable, Order } from '@/lib/api/types';
import type { QuickAction } from './SeatingCard';

/**
 * The one thing to do at a table that needs someone, right on its card: mark a served bill paid.
 */
export function useQuickAction({
  bill,
  mayTakePay,
  onPay,
}: {
  bill: Order | null;
  mayTakePay: boolean;
  onPay: (order: Order) => void;
}) {
  const { t } = useTranslation();
  return (item: FloorTable): QuickAction | undefined => {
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
