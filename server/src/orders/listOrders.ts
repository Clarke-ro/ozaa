import { and, desc, eq, gte, inArray, lt, or } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { orderLines, orders } from '../db/schema.ts';
import type { Order } from '../shared/types.ts';
import { orderFromRows } from './orderStore.ts';

const LIVE = ['received', 'accepted', 'preparing', 'ready'] as const;
type Status = (typeof LIVE)[number] | 'served' | 'cancelled';

/** At most this many orders in one reply. A poll that asks for changes comes back with far fewer. */
export const ORDER_PAGE = 300;

/** Where the last page ended: its oldest order. Opaque to the app. */
export function encodeCursor(row: { createdAt: Date; id: string }): string {
  return Buffer.from(`${row.createdAt.toISOString()}|${row.id}`).toString('base64url');
}

/** The order a cursor points at, or null when it is not one we made. */
export function decodeCursor(cursor: string): { createdAt: Date; id: string } | null {
  const [at, id] = Buffer.from(cursor, 'base64url').toString().split('|');
  if (!at || !id || Number.isNaN(Date.parse(at))) return null;
  return { createdAt: new Date(at), id };
}

/**
 * The owner's order list. With no extra filters this is the newest 300, which older apps expect.
 * `live` keeps only tickets the kitchen still has. `updatedSince` keeps only what changed, so a
 * poll every few seconds does not send the whole page again.
 * A full page comes with `nextCursor`: pass it back to get the orders before it (History's
 * "Show older orders"). Pages step by creation time, then id, so two orders made in the same
 * instant are neither skipped nor shown twice.
 */
export async function listOwnerOrders(
  db: Db,
  venueId: string,
  filter: {
    statuses: Status[];
    since?: Date;
    until?: Date;
    updatedSince?: Date;
    live: boolean;
    cursor?: string;
    pageSize?: number;
  },
): Promise<{ items: Order[]; nextCursor: string | null }> {
  const size = filter.pageSize ?? ORDER_PAGE;
  const after = filter.cursor ? decodeCursor(filter.cursor) : null;
  const rows = await db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.venueId, venueId),
        filter.statuses.length ? inArray(orders.status, filter.statuses) : undefined,
        filter.live ? inArray(orders.status, [...LIVE]) : undefined,
        filter.since ? gte(orders.createdAt, filter.since) : undefined,
        filter.until ? lt(orders.createdAt, filter.until) : undefined,
        filter.updatedSince ? gte(orders.updatedAt, filter.updatedSince) : undefined,
        after
          ? or(
              lt(orders.createdAt, after.createdAt),
              and(eq(orders.createdAt, after.createdAt), lt(orders.id, after.id)),
            )
          : undefined,
      ),
    )
    .orderBy(
      ...(filter.updatedSince
        ? [desc(orders.updatedAt)]
        : [desc(orders.createdAt), desc(orders.id)]),
    )
    .limit(size);
  // A poll for changes is never paged: it asks again from its own newest time.
  const last = rows[rows.length - 1];
  const nextCursor =
    last && rows.length === size && !filter.updatedSince ? encodeCursor(last) : null;
  if (rows.length === 0) return { items: [], nextCursor: null };
  const lines = await db
    .select()
    .from(orderLines)
    .where(
      inArray(
        orderLines.orderId,
        rows.map((row) => row.id),
      ),
    );
  const byOrder = new Map<string, typeof lines>();
  for (const line of lines) {
    const list = byOrder.get(line.orderId);
    if (list) list.push(line);
    else byOrder.set(line.orderId, [line]);
  }
  return { items: rows.map((row) => orderFromRows(row, byOrder.get(row.id) ?? [])), nextCursor };
}
