import type { Order } from '@/lib/api/types';

/**
 * The one option on the Payment page that doesn't pay now, if any: at a table, ask for the bill
 * after the meal. Online pickup and delivery orders are paid in the app (cash is for counter and
 * table orders only).
 */
export function laterOption(order: Pick<Order, 'tableCode' | 'source'>): string | null {
  if (order.tableCode) return 'payment.billLater';
  return null;
}
