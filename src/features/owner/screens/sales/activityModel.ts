import type { Order, WrittenReview } from '@/lib/api/types';

/** One row in Recent activity: an order or a review. */
export type Activity =
  | { kind: 'order'; id: string; at: string; number: number; pesewas: number }
  | { kind: 'review'; id: string; at: string; stars: number; firstName: string };

type OrderIn = Pick<Order, 'id' | 'number' | 'totalPesewas' | 'createdAt'> & { status: string };
type ReviewIn = Pick<WrittenReview, 'id' | 'stars' | 'firstName' | 'createdAt'>;

/**
 * The newest things that happened, mixed from orders and reviews, newest first. Cancelled orders
 * are left out: Recent activity shows money coming in, and a cancelled order brings none.
 */
export function mergeActivity(
  orders: readonly OrderIn[],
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
