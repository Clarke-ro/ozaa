import type { ActivityCategory, ActivityLogEntry } from '@/lib/api/types';
import { RESERVATIONS_ENABLED } from '@/lib/features';
import type { World } from './worldTypes';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/**
 * Seeds a realistic multi-day Restaurant Log Book across all 9 operational domains
 * so the demo Log Book screen is rich on first load without any guest PII (Act 843).
 */
export function seedMockActivityLog(world: World, now: number): void {
  const mama = world.venues['mamas-kitchen'];
  const bean = world.venues['bean-there'];
  const at = (offsetMs: number) => new Date(now - offsetMs).toISOString();

  const ama: ActivityLogEntry['actor'] = {
    type: 'staff',
    id: 'stf_0001',
    name: 'Ama',
    role: 'owner',
  };
  const kwame: ActivityLogEntry['actor'] = {
    type: 'staff',
    id: 'stf_0002',
    name: 'Kwame',
    role: 'waiter',
  };
  const kofi: ActivityLogEntry['actor'] = {
    type: 'staff',
    id: 'stf_0003',
    name: 'Kofi',
    role: 'kitchen',
  };
  const guest: ActivityLogEntry['actor'] = { type: 'guest', id: null, name: 'Guest', role: null };
  const channel: ActivityLogEntry['actor'] = {
    type: 'channel',
    id: 'chowdeck',
    name: 'Chowdeck',
    role: null,
  };

  if (mama) {
    const rows: {
      id: string;
      offsetMs: number;
      category: ActivityCategory;
      action: string;
      title: string;
      detail?: string | null;
      actor: ActivityLogEntry['actor'];
      target?: ActivityLogEntry['target'];
      amountPesewas?: number | null;
      tableCode?: string | null;
      orderNumber?: number | null;
      visibleAfter?: string | null;
    }[] = [
      // Today
      {
        id: 'log_seed01',
        offsetMs: 6 * MIN,
        category: 'order',
        action: 'order.placed',
        title: 'Order #25 placed · Table 4',
        detail: '2 items',
        actor: guest,
        target: { type: 'order', id: 'ord_q1' },
        amountPesewas: 9500,
        tableCode: '4',
        orderNumber: 25,
      },
      {
        id: 'log_seed02',
        offsetMs: 14 * MIN,
        category: 'payment',
        action: 'payment.manual',
        title: 'Cash payment recorded · Order #24',
        detail: 'GH₵ 85.00 cash',
        actor: kwame,
        target: { type: 'order', id: 'ord_mamasbill' },
        amountPesewas: 8500,
        tableCode: '3',
        orderNumber: 24,
      },
      {
        id: 'log_seed03',
        offsetMs: 28 * MIN,
        category: 'order',
        action: 'order.ready',
        title: 'Order #23 marked ready · Table 6',
        detail: 'Sent to pass',
        actor: kofi,
        target: { type: 'order', id: 'ord_q2' },
        tableCode: '6',
        orderNumber: 23,
      },
      {
        id: 'log_seed04',
        offsetMs: 42 * MIN,
        category: 'order',
        action: 'order.channel_placed',
        title: 'Chowdeck order #26 received',
        detail: 'Delivery channel sync',
        actor: channel,
        target: { type: 'order', id: 'ord_chow1' },
        amountPesewas: 12000,
        orderNumber: 26,
      },
      {
        id: 'log_seed05',
        offsetMs: 1 * HOUR + 15 * MIN,
        category: 'stock',
        action: 'stock.adjusted',
        title: 'Stock updated · Jasmine rice',
        detail: '+25 kg delivery received',
        actor: kofi,
        target: { type: 'ingredient', id: 'ing_rice' },
      },
      {
        id: 'log_seed06',
        offsetMs: 2 * HOUR + 5 * MIN,
        category: 'guest',
        action: 'guest.review_posted',
        title: '5-star guest review posted',
        detail: 'Food highlighted',
        actor: guest,
        target: { type: 'review', id: 'rev_mamas1' },
      },
      {
        id: 'log_seed07',
        offsetMs: 3 * HOUR + 10 * MIN,
        category: 'shift',
        action: 'shift.start',
        title: 'Ama started shift',
        detail: 'Morning prep complete. Cash float checked at GH₵ 500.',
        actor: ama,
        target: { type: 'staff', id: 'stf_0001' },
      },
      ...(RESERVATIONS_ENABLED
        ? [
            {
              id: 'log_seed08',
              offsetMs: 4 * HOUR + 20 * MIN,
              category: 'table' as const,
              action: 'reservation.created',
              title: 'Booking created · Party of 4',
              detail: 'Evening dinner seating',
              actor: kwame,
              target: { type: 'reservation' as const, id: 'res_1' },
              tableCode: '7',
            },
          ]
        : []),
      // Yesterday
      {
        id: 'log_seed09',
        offsetMs: 1 * DAY + 2 * HOUR,
        category: 'shift',
        action: 'shift.handover',
        title: 'Kwame logged shift handover',
        detail: 'Evening service closed cleanly; tilapia low for lunch.',
        actor: kwame,
        target: { type: 'staff', id: 'stf_0002' },
      },
      {
        id: 'log_seed10',
        offsetMs: 1 * DAY + 3 * HOUR,
        category: 'menu',
        action: 'menu.item_updated',
        title: 'Menu item updated · Grilled Tilapia',
        detail: 'Price and availability saved',
        actor: ama,
        target: { type: 'menu_item', id: 'itm_mamas0' },
      },
      {
        id: 'log_seed11',
        offsetMs: 1 * DAY + 4 * HOUR,
        category: 'loyalty',
        action: 'loyalty.stamped',
        title: 'Loyalty stamp awarded',
        detail: 'Counter stamp logged',
        actor: kwame,
        target: { type: 'loyalty', id: mama.id },
      },
      {
        id: 'log_seed12',
        offsetMs: 1 * DAY + 6 * HOUR,
        category: 'table',
        action: 'table.qr_rotated',
        title: 'Table 4 QR code rotated',
        detail: 'Previous printed code invalidated',
        actor: ama,
        target: { type: 'table', id: 'tbl_4' },
        tableCode: '4',
      },
      // 3 days ago
      {
        id: 'log_seed13',
        offsetMs: 3 * DAY + 1 * HOUR,
        category: 'settings',
        action: 'settings.venue_updated',
        title: 'Venue settings updated',
        detail: 'Opening hours and service options saved',
        actor: ama,
        target: { type: 'venue', id: mama.id },
      },
      {
        id: 'log_seed14',
        offsetMs: 3 * DAY + 5 * HOUR,
        category: 'guest',
        action: 'guest.feedback_received',
        title: 'Private guest feedback received',
        detail: 'Available in Feedback inbox',
        actor: guest,
        target: { type: 'feedback', id: 'fbk_2' },
        visibleAfter: at(3 * DAY + 3 * HOUR),
      },
    ];

    for (const row of rows) {
      world.activityLog.push({
        id: row.id,
        venueId: mama.id,
        category: row.category,
        action: row.action,
        title: row.title,
        detail: row.detail ?? null,
        actor: row.actor,
        target: row.target ?? null,
        amountPesewas: row.amountPesewas ?? null,
        tableCode: row.tableCode ?? null,
        orderNumber: row.orderNumber ?? null,
        occurredAt: at(row.offsetMs),
        visibleAfter: row.visibleAfter ?? null,
      });
    }
  }

  if (bean) {
    world.activityLog.push({
      id: 'log_seedbean01',
      venueId: bean.id,
      category: 'shift',
      action: 'shift.start',
      title: 'Ama started shift',
      detail: 'Espresso bar calibrated for morning rush.',
      actor: ama,
      target: { type: 'staff', id: 'stf_0001' },
      amountPesewas: null,
      tableCode: null,
      orderNumber: null,
      occurredAt: at(2 * HOUR),
      visibleAfter: null,
    });
  }
}
