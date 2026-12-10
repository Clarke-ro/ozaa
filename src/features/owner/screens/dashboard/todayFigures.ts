import type { OwnerDashboard } from '@/lib/api/types';

export type FigureKey = 'sales' | 'ordersToday' | 'pending' | 'openTables';

export type Figure = {
  key: FigureKey;
  /** Pesewas for sales, a count for the rest. */
  value: number;
  /** The page behind the number. */
  href: string;
};

/**
 * Today's top stats row: one venue-tinted sales card, then three live operational cards (orders,
 * pending in kitchen, and open tables). Menu scans moves beside Guest rating in HighlightsRow.
 */
export function todayFigures(d: OwnerDashboard): { hero: Figure; cards: [Figure, Figure, Figure] } {
  return {
    hero: { key: 'sales', value: d.salesTodayPesewas, href: '/owner/sales' },
    cards: [
      { key: 'ordersToday', value: d.ordersToday, href: '/owner/orders' },
      { key: 'pending', value: d.pendingOrders, href: '/owner/orders' },
      { key: 'openTables', value: d.openTables, href: '/owner/floor' },
    ],
  };
}
