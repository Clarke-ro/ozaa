import type { Order } from '@/lib/api/types';
import { pesewas, type Pesewas } from '@/lib/brand';
import { sumPesewas } from '@/lib/money';
import { formatWhen } from './noticeForm';

/** The chips on History. Rejected is the contract's `cancelled`. */
export type HistoryFilter = 'all' | 'served' | 'rejected';
export const HISTORY_FILTERS: readonly HistoryFilter[] = ['all', 'served', 'rejected'];

/** History holds finished orders only; the live ones are on the other tabs. */
export const HISTORY_STATUSES: Record<HistoryFilter, Order['status'][]> = {
  all: ['served', 'cancelled'],
  served: ['served'],
  rejected: ['cancelled'],
};

/**
 * The orders that match what staff typed: an order number ("41" or "#41"), a table ("9" finds
 * table 9 too), or any part of where it went ("Kofi", "Table 3"). `where` is the order's place
 * in words, as on its ticket.
 */
export function searchOrders<T extends Order>(
  orders: readonly T[],
  query: string,
  where: (order: T) => string,
): T[] {
  const text = query.trim().toLowerCase();
  if (!text) return [...orders];
  const number = text.replace(/^#/, '');
  const digits = /^\d+$/.test(number);
  return orders.filter((order) => {
    if (digits && (String(order.number) === number || order.tableCode === number)) return true;
    if (text.startsWith('#')) return false;
    return where(order).toLowerCase().includes(text);
  });
}

export type HistoryDay<T> = { day: string; orders: T[] };

/** Orders grouped by the venue's calendar day ("2026-12-07"), newest day and order first. */
export function groupByDay<T extends Pick<Order, 'createdAt'>>(
  orders: readonly T[],
  timeZone: string,
): HistoryDay<T>[] {
  const sorted = [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const days: HistoryDay<T>[] = [];
  for (const order of sorted) {
    const day = formatWhen(order.createdAt, timeZone).slice(0, 10);
    const last = days[days.length - 1];
    if (last?.day === day) last.orders.push(order);
    else days.push({ day, orders: [order] });
  }
  return days;
}

/** How many orders, and the money actually paid for them (an unpaid total counts for nothing). */
export function historyTotals(orders: readonly Pick<Order, 'paidPesewas'>[]): {
  count: number;
  paidPesewas: Pesewas;
} {
  return {
    count: orders.length,
    paidPesewas: sumPesewas(orders.map((o) => pesewas(o.paidPesewas ?? 0))),
  };
}

/** The dishes on one line, as on the ticket: "2× Jollof & chicken, Sobolo". */
export function itemsLine(lines: Order['lines']): string {
  return lines.map((l) => (l.quantity > 1 ? `${l.quantity}× ${l.name}` : l.name)).join(', ');
}

export type HistoryChannel = 'table' | 'pickup' | 'delivery' | 'chowdeck' | 'counter';

/** Where an order came in, for History's Channel column. No table and no menu link: the counter. */
export function historyChannel(
  order: Pick<Order, 'channel' | 'source' | 'tableCode'>,
): HistoryChannel {
  if (order.channel === 'chowdeck') return 'chowdeck';
  if (order.source === 'pickup' || order.source === 'delivery') return order.source;
  return order.tableCode ? 'table' : 'counter';
}
