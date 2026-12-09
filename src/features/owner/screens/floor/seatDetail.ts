import type { TFunction } from 'i18next';
import type { FloorTable } from '@/lib/api/types';

/**
 * The grey line on a list card: what the guest asked for, or where the order is in the kitchen,
 * with the minutes it has waited.
 */
export function seatDetail(table: FloorTable, minutes: number | null, t: TFunction): string | null {
  const mins = minutes != null ? t('ownerCalls.minutes', { count: minutes }) : null;
  const order =
    table.orderNumber != null ? t('ownerFloor.orderNumber', { number: table.orderNumber }) : null;
  const join = (...parts: (string | null)[]) => parts.filter(Boolean).join(' · ') || null;
  switch (table.status) {
    case 'needs_waiter':
      return join(table.waiterReason ? t(`ownerFloor.askedFor.${table.waiterReason}`) : null, mins);
    case 'ordered':
      return join(table.orderStatus ? t(`ownerFloor.stage.${table.orderStatus}`) : null, mins);
    case 'waiting_to_pay':
      return order;
    case 'seated':
      return t('ownerFloor.noOrder');
    default:
      return null;
  }
}
