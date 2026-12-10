import type { Order } from '@/lib/api/types';

export type TallyItem = {
  name: string;
  quantity: number;
};

/**
 * Aggregates every dish still to fire across active kitchen tickets (`accepted` and `preparing`),
 * skipping any individual line the cook already struck off on the tablet.
 */
export function allDayTally(
  orders: readonly Order[],
  struckLineIds: ReadonlySet<string>,
): TallyItem[] {
  const counts = new Map<string, number>();
  for (const order of orders) {
    if (order.status !== 'accepted' && order.status !== 'preparing') continue;
    for (const line of order.lines) {
      if (struckLineIds.has(line.id)) continue;
      const options = (line.modifiers ?? []).map((m) => m.name).join(', ');
      const label = options ? `${line.name} - ${options}` : line.name;
      counts.set(label, (counts.get(label) ?? 0) + line.quantity);
    }
  }
  return Array.from(counts.entries())
    .map(([name, quantity]) => ({ name, quantity }))
    .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name));
}
