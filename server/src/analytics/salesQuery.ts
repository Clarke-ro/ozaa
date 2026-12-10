import { sql } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import type { SalesNumbers } from '../shared/sales.ts';
import type { Order, OrderSource, PaymentMethodUsed } from '../shared/types.ts';

type Row = Record<string, unknown>;

/** Extracts rows from `db.execute` on both postgres-js (array) and PGlite (`{ rows }`). */
export function rowsOf(result: unknown): Row[] {
  return (Array.isArray(result) ? result : ((result as { rows?: Row[] }).rows ?? [])) as Row[];
}

export function num(row: Row | undefined, key: string): number {
  const value = row?.[key];
  return value == null ? 0 : Number(value);
}

type Window = { since?: Date; until?: Date };

function orderWhere(venueId: string, range: Window) {
  return sql`
    o.venue_id = ${venueId}
    ${range.since ? sql`and o.created_at >= ${range.since}` : sql``}
    ${range.until ? sql`and o.created_at < ${range.until}` : sql``}
  `;
}

/**
 * Lightweight previous-period totals in one aggregate query (for "vs last period" on Sales),
 * avoiding loading historical orders into Node memory.
 */
export async function queryPreviousSales(
  db: Db,
  venueId: string,
  range: { since: Date; until: Date },
): Promise<{ orderCount: number; valuePesewas: number; avgPesewas: number } | null> {
  const [row] = rowsOf(
    await db.execute(sql`
      select
        count(*) filter (where o.status <> 'cancelled')::int as order_count,
        coalesce(sum(o.total_pesewas) filter (where o.status <> 'cancelled'), 0)::bigint as value_pesewas
      from orders o
      where ${orderWhere(venueId, range)}
    `),
  );
  const orderCount = num(row, 'order_count');
  if (orderCount === 0) return null;
  const valuePesewas = num(row, 'value_pesewas');
  return {
    orderCount,
    valuePesewas,
    avgPesewas: Math.round(valuePesewas / orderCount),
  };
}

/** Total Paystack refunds recorded on orders placed in this window (whole pesewas). */
export async function queryRefundsPesewas(db: Db, venueId: string, range: Window): Promise<number> {
  const [row] = rowsOf(
    await db.execute(sql`
      select coalesce(sum(p.refunded_pesewas), 0)::bigint as refunds
      from payments p
      inner join orders o on o.id = p.order_id
      where ${orderWhere(venueId, range)}
        and p.refunded_pesewas > 0
    `),
  );
  return num(row, 'refunds');
}

/**
 * Computes the full Sales report directly in Postgres (same rules as `shared/sales.ts`).
 * Prevents OOM crashes on large date ranges by aggregating in SQL instead of loading all orders
 * and order lines into Node memory.
 */
export async function querySalesReport(
  db: Db,
  venueId: string,
  range: Window,
  timeZone: string,
  options: { taxEnabled?: boolean } = {},
): Promise<SalesNumbers> {
  const where = orderWhere(venueId, range);

  const [
    summaryRes,
    statusRes,
    methodRes,
    sourceRes,
    hourRes,
    dayRes,
    lineTotalsRes,
    topItemsRes,
    taxRes,
  ] = await Promise.all([
    db.execute(sql`
        select
          count(*) filter (where o.status <> 'cancelled')::int as order_count,
          coalesce(sum(o.total_pesewas) filter (where o.status <> 'cancelled'), 0)::bigint as value_pesewas,
          coalesce(sum(o.delivery_fee_pesewas) filter (where o.status <> 'cancelled'), 0)::bigint as delivery_fees,
          coalesce(sum(o.total_pesewas) filter (
            where o.status <> 'cancelled'
              and o.paid_pesewas >= o.total_pesewas and o.paid_pesewas > 0
              and o.payment_method in ('online_card', 'online_momo')
          ), 0)::bigint as online_pesewas,
          coalesce(sum(o.total_pesewas) filter (
            where o.status <> 'cancelled'
              and o.paid_pesewas >= o.total_pesewas and o.paid_pesewas > 0
              and (o.payment_method is null or o.payment_method not in ('online_card', 'online_momo'))
          ), 0)::bigint as in_person_pesewas,
          coalesce(sum(o.total_pesewas) filter (
            where o.status <> 'cancelled'
              and (o.paid_pesewas <= 0 or o.paid_pesewas < o.total_pesewas)
          ), 0)::bigint as unpaid_pesewas
        from orders o
        where ${where}
      `),

    db.execute(sql`
        select o.status, count(*)::int as cnt
        from orders o
        where ${where}
        group by o.status
      `),

    db.execute(sql`
        select
          o.payment_method as method,
          count(*)::int as orders,
          coalesce(sum(o.total_pesewas), 0)::bigint as pesewas
        from orders o
        where ${where}
          and o.status <> 'cancelled'
          and o.paid_pesewas >= o.total_pesewas and o.paid_pesewas > 0
          and o.payment_method is not null
        group by o.payment_method
        order by pesewas desc
      `),

    db.execute(sql`
        select
          o.source,
          count(*)::int as orders,
          coalesce(sum(o.total_pesewas), 0)::bigint as pesewas
        from orders o
        where ${where} and o.status <> 'cancelled'
        group by o.source
        order by pesewas desc
      `),

    db.execute(sql`
        select
          extract(hour from o.created_at at time zone ${timeZone})::int as hour,
          count(*)::int as orders,
          coalesce(sum(o.total_pesewas), 0)::bigint as pesewas
        from orders o
        where ${where} and o.status <> 'cancelled'
        group by 1
        order by 1 asc
      `),

    db.execute(sql`
        select
          to_char(o.created_at at time zone ${timeZone}, 'YYYY-MM-DD') as date,
          count(*)::int as orders,
          coalesce(sum(o.total_pesewas), 0)::bigint as pesewas
        from orders o
        where ${where} and o.status <> 'cancelled'
        group by 1
        order by 1 asc
      `),

    db.execute(sql`
        select coalesce(sum(ol.discount_pesewas), 0)::bigint as discounts
        from order_lines ol
        inner join orders o on o.id = ol.order_id
        where ${where} and o.status <> 'cancelled'
      `),

    db.execute(sql`
        select
          ol.name,
          coalesce(sum(ol.quantity), 0)::int as count,
          coalesce(sum(ol.total_pesewas), 0)::bigint as pesewas
        from order_lines ol
        inner join orders o on o.id = ol.order_id
        where ${where} and o.status <> 'cancelled'
        group by ol.name
        order by pesewas desc, count desc
        limit 5
      `),

    options.taxEnabled
      ? db.execute(sql`
            select
              t->>'code' as code,
              coalesce(sum((t->>'amountPesewas')::bigint), 0)::bigint as amount
            from orders o
            cross join lateral jsonb_array_elements(o.taxes) as t
            where ${where} and o.status <> 'cancelled'
            group by 1
          `)
      : Promise.resolve([]),
  ]);

  const summary = rowsOf(summaryRes)[0];
  const orderCount = num(summary, 'order_count');
  const valuePesewas = num(summary, 'value_pesewas');

  const byStatus: SalesNumbers['byStatus'] = {
    received: 0,
    accepted: 0,
    preparing: 0,
    ready: 0,
    served: 0,
    cancelled: 0,
  };
  for (const row of rowsOf(statusRes)) {
    const status = row.status as Order['status'];
    if (status in byStatus) byStatus[status] = num(row, 'cnt');
  }

  let tax: SalesNumbers['tax'] = null;
  if (options.taxEnabled) {
    let vatPesewas = 0;
    let nhilPesewas = 0;
    let getfundPesewas = 0;
    for (const row of rowsOf(taxRes)) {
      const amount = num(row, 'amount');
      if (row.code === 'vat') vatPesewas += amount;
      else if (row.code === 'nhil') nhilPesewas += amount;
      else getfundPesewas += amount;
    }
    tax = {
      vatPesewas,
      nhilPesewas,
      getfundPesewas,
      totalPesewas: vatPesewas + nhilPesewas + getfundPesewas,
    };
  }

  return {
    orderCount,
    valuePesewas,
    avgPesewas: orderCount === 0 ? 0 : Math.round(valuePesewas / orderCount),
    byStatus,
    discountsPesewas: num(rowsOf(lineTotalsRes)[0], 'discounts'),
    deliveryFeesPesewas: num(summary, 'delivery_fees'),
    payments: {
      onlinePesewas: num(summary, 'online_pesewas'),
      inPersonPesewas: num(summary, 'in_person_pesewas'),
      unpaidPesewas: num(summary, 'unpaid_pesewas'),
      byMethod: rowsOf(methodRes).map((row) => ({
        method: row.method as PaymentMethodUsed,
        orders: num(row, 'orders'),
        pesewas: num(row, 'pesewas'),
      })),
    },
    byHour: rowsOf(hourRes).map((row) => ({
      hour: num(row, 'hour'),
      orders: num(row, 'orders'),
      pesewas: num(row, 'pesewas'),
    })),
    // Server orders do not populate handledBy on reads; matches ownerDesk.ts behavior.
    byStaff: [],
    tax,
    bySource: rowsOf(sourceRes).map((row) => ({
      source: (row.source as OrderSource) ?? 'table',
      orders: num(row, 'orders'),
      pesewas: num(row, 'pesewas'),
    })),
    topItems: rowsOf(topItemsRes).map((row) => ({
      name: String(row.name),
      count: num(row, 'count'),
      pesewas: num(row, 'pesewas'),
    })),
    days: rowsOf(dayRes).map((row) => ({
      date: String(row.date),
      orders: num(row, 'orders'),
      pesewas: num(row, 'pesewas'),
    })),
  };
}
