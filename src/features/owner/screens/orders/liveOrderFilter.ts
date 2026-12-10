import type { Order } from '@/lib/api/types';
import { orderChannel } from '@/lib/channels';

export type LiveChannelFilter = 'all' | 'table' | 'counter' | 'online' | 'chowdeck';

export const LIVE_CHANNEL_FILTERS: readonly LiveChannelFilter[] = [
  'all',
  'table',
  'counter',
  'online',
  'chowdeck',
];

/** Classifies a live order into its operator inbox channel: Table QR, Counter, Online, or Chowdeck. */
export function orderLiveChannel(order: Order): Exclude<LiveChannelFilter, 'all'> {
  if (orderChannel(order) === 'chowdeck') return 'chowdeck';
  if (order.source === 'pickup' || order.source === 'delivery') return 'online';
  if (!order.tableCode) return 'counter';
  return 'table';
}

/** Filters live orders by channel and a free-text search across number, place, contact, and dishes. */
export function filterLiveOrders(
  orders: readonly Order[],
  channel: LiveChannelFilter,
  query: string,
  whereOf: (order: Order) => string,
): Order[] {
  const needle = query.trim().toLowerCase().replace(/^#/, '');
  return orders.filter((order) => {
    if (channel !== 'all' && orderLiveChannel(order) !== channel) return false;
    if (!needle) return true;
    if (String(order.number).includes(needle)) return true;
    if (whereOf(order).toLowerCase().includes(needle)) return true;
    if (order.contact?.name.toLowerCase().includes(needle)) return true;
    return order.lines.some((line) => line.name.toLowerCase().includes(needle));
  });
}
