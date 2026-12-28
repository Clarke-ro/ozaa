import type { ActivityLogEntry } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';

export type ActivityPeriod = 'today' | '7d' | '30d' | 'all';

const DAY_MS = 24 * 60 * 60_000;

/** Start-of-period ISO timestamp for `ownerListActivityLog({ since })`, or undefined for All time. */
export function periodSinceIso(period: ActivityPeriod, now: number): string | undefined {
  if (period === 'all') return undefined;
  const d = new Date(now);
  if (period === 'today') {
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  }
  const days = period === '7d' ? 7 : 30;
  return new Date(now - days * DAY_MS).toISOString();
}

function localDayKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export type ActivityDayGroup = {
  key: string;
  label: string;
  items: ActivityLogEntry[];
};

/** Groups sorted log entries by calendar day ("Today", "Yesterday", or short date). */
export function groupActivityByDay(
  items: readonly ActivityLogEntry[],
  now: number,
  labels: { today: string; yesterday: string },
): ActivityDayGroup[] {
  const todayKey = localDayKey(now);
  const yesterdayKey = localDayKey(now - DAY_MS);
  const map = new Map<string, ActivityDayGroup>();

  for (const item of items) {
    const ms = Date.parse(item.occurredAt);
    const key = Number.isNaN(ms) ? todayKey : localDayKey(ms);
    let group = map.get(key);
    if (!group) {
      let label: string;
      if (key === todayKey) {
        label = labels.today;
      } else if (key === yesterdayKey) {
        label = labels.yesterday;
      } else {
        label = new Date(ms).toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
          year: new Date(ms).getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric',
        });
      }
      group = { key, label, items: [] };
      map.set(key, group);
    }
    group.items.push(item);
  }
  return Array.from(map.values());
}

/** Formats clock time ("14:22") for an entry detail view. */
export function clockTime(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '';
  return new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

/** Deep-link destination in the owner app for a log entry's target, or null when not navigable. */
export function activityHref(entry: ActivityLogEntry): string | null {
  const target = entry.target;
  if (!target) return null;
  switch (target.type) {
    case 'order':
    case 'payment':
      return target.id ? `/owner/orders/${target.id}` : '/owner/orders';
    case 'table':
      return '/owner/tables';
    case 'reservation':
      return '/owner/floor';
    case 'menu_item':
    case 'category':
      return '/owner/menu';
    case 'ingredient':
      return '/owner/stock';
    case 'loyalty':
      return '/owner/loyalty';
    case 'review':
      return '/owner/reviews';
    case 'feedback':
      return '/owner/feedback';
    case 'promo':
      return '/owner/promos';
    case 'link':
      return '/owner/links';
    case 'staff':
      return '/owner/staff';
    case 'device':
      return '/owner/devices';
    case 'channel':
      return '/owner/integrations';
    case 'venue':
      return '/owner/business';
    default:
      return null;
  }
}

function csvCell(value: string): string {
  // Guard spreadsheet formula injection and RFC 4180 quoting.
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** Builds an Act 843 safe CSV export of the currently loaded log book entries. */
export function buildActivityCsv(items: readonly ActivityLogEntry[], currency: string): string {
  const header = [
    'Occurred at',
    'Category',
    'Action',
    'Title',
    'Detail',
    'Actor',
    'Role',
    'Table',
    'Order',
    'Amount',
  ];
  const lines = [header.join(',')];
  for (const row of items) {
    const amount =
      row.amountPesewas !== null && row.amountPesewas !== undefined
        ? formatMoney(pesewas(row.amountPesewas), currency)
        : '';
    lines.push(
      [
        row.occurredAt,
        row.category,
        row.action,
        row.title,
        row.detail ?? '',
        row.actor.name ?? '',
        row.actor.role ?? '',
        row.tableCode ?? '',
        row.orderNumber !== null && row.orderNumber !== undefined ? `#${row.orderNumber}` : '',
        amount,
      ]
        .map(csvCell)
        .join(','),
    );
  }
  return lines.join('\n');
}
