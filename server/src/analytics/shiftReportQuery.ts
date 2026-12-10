import { sql } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import type { Currency, ShiftReport, StaffRole } from '../shared/types.ts';
import { num, queryRefundsPesewas, rowsOf } from './salesQuery.ts';

/**
 * Computes an end-of-shift cash & payment reconciliation (Z-report) directly in Postgres.
 * Uses integer pesewas and joins `orders.paid_by_membership_id` to show cash & totals per cashier.
 */
export async function queryShiftReport(
  db: Db,
  venueId: string,
  currency: Currency,
  window: { since: Date; until: Date },
): Promise<ShiftReport> {
  const where = sql`
    o.venue_id = ${venueId}
    and o.created_at >= ${window.since}
    and o.created_at < ${window.until}
  `;

  const [totalsRes, discountRes, refundsPesewas, cashierRes] = await Promise.all([
    db.execute(sql`
      select
        coalesce(sum(o.total_pesewas) filter (
          where o.status <> 'cancelled'
            and o.paid_pesewas >= o.total_pesewas and o.paid_pesewas > 0
            and o.payment_method = 'cash'
        ), 0)::bigint as expected_cash,
        coalesce(sum(o.total_pesewas) filter (
          where o.status <> 'cancelled'
            and o.paid_pesewas >= o.total_pesewas and o.paid_pesewas > 0
            and o.payment_method = 'card_machine'
        ), 0)::bigint as card_machine,
        coalesce(sum(o.total_pesewas) filter (
          where o.status <> 'cancelled'
            and o.paid_pesewas >= o.total_pesewas and o.paid_pesewas > 0
            and o.payment_method = 'bank_transfer'
        ), 0)::bigint as bank_transfer,
        coalesce(sum(o.total_pesewas) filter (
          where o.status <> 'cancelled'
            and o.paid_pesewas >= o.total_pesewas and o.paid_pesewas > 0
            and o.payment_method = 'momo_merchant'
        ), 0)::bigint as momo_merchant,
        coalesce(sum(o.total_pesewas) filter (
          where o.status <> 'cancelled'
            and o.paid_pesewas >= o.total_pesewas and o.paid_pesewas > 0
            and o.payment_method in ('online_card', 'online_momo')
        ), 0)::bigint as online_pay,
        coalesce(sum(o.total_pesewas) filter (
          where o.status <> 'cancelled'
            and o.paid_pesewas >= o.total_pesewas and o.paid_pesewas > 0
        ), 0)::bigint as total_collected,
        count(*) filter (
          where o.status <> 'cancelled'
            and (o.paid_pesewas <= 0 or o.paid_pesewas < o.total_pesewas)
        )::int as unpaid_count,
        coalesce(sum(o.total_pesewas) filter (
          where o.status <> 'cancelled'
            and (o.paid_pesewas <= 0 or o.paid_pesewas < o.total_pesewas)
        ), 0)::bigint as unpaid_pesewas,
        count(*) filter (where o.status = 'cancelled')::int as cancelled_count
      from orders o
      where ${where}
    `),

    db.execute(sql`
      select coalesce(sum(ol.discount_pesewas), 0)::bigint as discounts
      from order_lines ol
      inner join orders o on o.id = ol.order_id
      where ${where} and o.status <> 'cancelled'
    `),

    queryRefundsPesewas(db, venueId, window),

    db.execute(sql`
      select
        sm.id as staff_id,
        su.first_name as first_name,
        sm.role as role,
        count(*)::int as orders,
        coalesce(sum(o.total_pesewas) filter (where o.payment_method = 'cash'), 0)::bigint as cash_pesewas,
        coalesce(sum(o.total_pesewas), 0)::bigint as total_pesewas
      from orders o
      inner join staff_memberships sm on sm.id = o.paid_by_membership_id
      inner join staff_users su on su.id = sm.user_id
      where ${where}
        and o.status <> 'cancelled'
        and o.paid_pesewas >= o.total_pesewas
        and o.paid_pesewas > 0
      group by sm.id, su.first_name, sm.role
      order by total_pesewas desc, orders desc
    `),
  ]);

  const row = rowsOf(totalsRes)[0];
  return {
    currency,
    since: window.since.toISOString(),
    until: window.until.toISOString(),
    expectedCashPesewas: num(row, 'expected_cash'),
    cardMachinePesewas: num(row, 'card_machine'),
    bankTransferPesewas: num(row, 'bank_transfer'),
    momoMerchantPesewas: num(row, 'momo_merchant'),
    onlinePesewas: num(row, 'online_pay'),
    totalCollectedPesewas: num(row, 'total_collected'),
    refundsPesewas,
    discountsPesewas: num(rowsOf(discountRes)[0], 'discounts'),
    unpaidCount: num(row, 'unpaid_count'),
    unpaidPesewas: num(row, 'unpaid_pesewas'),
    cancelledCount: num(row, 'cancelled_count'),
    byCashier: rowsOf(cashierRes).map((cashier) => ({
      staffId: String(cashier.staff_id),
      firstName: String(cashier.first_name),
      role: cashier.role as StaffRole,
      orders: num(cashier, 'orders'),
      cashPesewas: num(cashier, 'cash_pesewas'),
      totalPesewas: num(cashier, 'total_pesewas'),
    })),
  };
}
