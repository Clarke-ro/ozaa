import type { Order, WaiterCall, WrittenReview } from '@/lib/api/types';

/** One row in Recent activity: an order, a waiter call or a review. */
export type Activity =
  | { kind: 'order'; id: string; at: string; number: number; pesewas: number }
  | { kind: 'call'; id: string; at: string; tableCode: string; reason: WaiterCall['reason'] }
  | { kind: 'review'; id: string; at: string; stars: number; firstName: string };

type OrderIn = Pick<Order, 'id' | 'number' | 'totalPesewas' | 'createdAt'> & { status: string };
type CallIn = Pick<WaiterCall, 'id' | 'tableCode' | 'createdAt'> & { reason: string };
type ReviewIn = Pick<WrittenReview, 'id' | 'stars' | 'firstName' | 'createdAt'>;

/**
 * The newest things that happened, mixed from three lists, newest first. Cancelled orders are
 * left out: Recent activity shows money coming in, and a cancelled order brings none.
 */
export function mergeActivity(
  orders: readonly OrderIn[],
  calls: readonly CallIn[],
  reviews: readonly ReviewIn[],
  limit: number,
): Activity[] {
  const all: Activity[] = [
    ...orders
      .filter((o) => o.status !== 'cancelled')
      .map((o) => ({
        kind: 'order' as const,
        id: o.id,
        at: o.createdAt,
        number: o.number,
        pesewas: o.totalPesewas,
      })),
    ...calls.map((c) => ({
      kind: 'call' as const,
      id: c.id,
      at: c.createdAt,
      tableCode: c.tableCode,
      reason: c.reason as WaiterCall['reason'],
    })),
    ...reviews.map((v) => ({
      kind: 'review' as const,
      id: v.id,
      at: v.createdAt,
      stars: v.stars,
      firstName: v.firstName,
    })),
  ];
  return all.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, limit);
}
