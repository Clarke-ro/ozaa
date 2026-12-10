import { sql } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import type { InsightsReport } from '../shared/types.ts';
import { num, rowsOf } from './salesQuery.ts';

const DAY_MS = 86_400_000;

type Range = InsightsReport['range'];

function venueParts(at: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(at));
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { y: get('year'), m: get('month'), d: get('day'), h: get('hour') };
}

function dayLabel(at: number, timeZone: string): string {
  const p = venueParts(at, timeZone);
  return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
}

/**
 * Computes the Insights report directly in Postgres (same rules as `shared/insights.ts`).
 * Aggregates orders, visits, feedback and repeat loyalty visits in SQL so 90-day reports stay
 * fast and constant-memory on a small dyno.
 */
export async function queryInsightsReport(
  db: Db,
  input: {
    venueId: string;
    range: Range;
    since: Date;
    until: Date;
    timeZone: string;
  },
): Promise<Omit<InsightsReport, 'currency'>> {
  const { venueId, range, since, until, timeZone } = input;
  const byHourBucket = range === 'today';

  const [seriesRes, peakRes, topItemsRes, visitsRes, moodRes, repeatRes] = await Promise.all([
    db.execute(
      byHourBucket
        ? sql`
            select
              extract(hour from o.created_at at time zone ${timeZone})::int::text as label,
              coalesce(sum(o.total_pesewas), 0)::bigint as pesewas
            from orders o
            where o.venue_id = ${venueId}
              and o.status <> 'cancelled'
              and o.created_at >= ${since}
              and o.created_at < ${until}
            group by 1
          `
        : sql`
            select
              to_char(o.created_at at time zone ${timeZone}, 'YYYY-MM-DD') as label,
              coalesce(sum(o.total_pesewas), 0)::bigint as pesewas
            from orders o
            where o.venue_id = ${venueId}
              and o.status <> 'cancelled'
              and o.created_at >= ${since}
              and o.created_at < ${until}
            group by 1
          `,
    ),

    db.execute(sql`
      select
        extract(hour from o.created_at at time zone ${timeZone})::int as hour,
        count(*)::int as orders,
        coalesce(sum(o.total_pesewas), 0)::bigint as pesewas
      from orders o
      where o.venue_id = ${venueId}
        and o.status <> 'cancelled'
        and o.created_at >= ${since}
        and o.created_at < ${until}
      group by 1
      order by 1 asc
    `),

    db.execute(sql`
      select
        ol.name,
        coalesce(sum(ol.quantity), 0)::int as count,
        coalesce(sum(ol.total_pesewas), 0)::bigint as pesewas
      from order_lines ol
      inner join orders o on o.id = ol.order_id
      where o.venue_id = ${venueId}
        and o.status <> 'cancelled'
        and o.created_at >= ${since}
        and o.created_at < ${until}
      group by ol.name
      order by count desc, pesewas desc
      limit 5
    `),

    db.execute(sql`
      select
        extract(hour from v.started_at at time zone ${timeZone})::int as hour,
        count(*)::int as visits
      from visits v
      where v.venue_id = ${venueId}
        and v.started_at >= ${since}
        and v.started_at < ${until}
      group by 1
      order by 1 asc
    `),

    db.execute(sql`
      select f.sentiment, count(*)::int as cnt
      from feedback f
      where f.venue_id = ${venueId}
        and f.created_at >= ${since}
        and f.created_at < ${until}
      group by f.sentiment
    `),

    db.execute(sql`
      select
        count(*)::int as visited,
        count(*) filter (where visits > 1)::int as repeat_count
      from (
        select lf.member_id, count(*)::int as visits
        from loyalty_facts lf
        where lf.venue_id = ${venueId}
          and lf.kind = 'earn'
          and lf.details->'source'->>'type' = 'paid_visit'
          and lf.at >= ${since}
          and lf.at < ${until}
        group by lf.member_id
      ) members
    `),
  ]);

  const labels: string[] = [];
  if (byHourBucket) {
    const endHour = venueParts(until.getTime() - 1, timeZone).h;
    for (let h = 0; h <= endHour; h += 1) labels.push(String(h));
  } else {
    for (let at = since.getTime(); at < until.getTime(); at += DAY_MS) {
      labels.push(dayLabel(at, timeZone));
    }
  }
  const buckets = new Map<string, number>();
  for (const row of rowsOf(seriesRes)) {
    buckets.set(String(row.label), num(row, 'pesewas'));
  }

  const peakRows = rowsOf(peakRes);
  const salesPesewas = peakRows.reduce((sum, row) => sum + num(row, 'pesewas'), 0);

  const visitRows = rowsOf(visitsRes);
  const scansCount = visitRows.reduce((sum, row) => sum + num(row, 'visits'), 0);

  const mood = { positive: 0, neutral: 0, negative: 0 };
  for (const row of rowsOf(moodRes)) {
    const sentiment = row.sentiment as keyof typeof mood;
    if (sentiment in mood) mood[sentiment] = num(row, 'cnt');
  }

  const repeatRow = rowsOf(repeatRes)[0];
  const visited = num(repeatRow, 'visited');
  const repeat = num(repeatRow, 'repeat_count');

  return {
    range,
    since: since.toISOString(),
    until: until.toISOString(),
    salesPesewas,
    sample: false,
    scansCount,
    menuViewsCount: 0,
    ordersCount: 0,
    visitsByHour: visitRows.map((row) => ({ hour: num(row, 'hour'), visits: num(row, 'visits') })),
    mood,
    series: labels.map((label) => ({ label, pesewas: buckets.get(label) ?? 0 })),
    topItems: rowsOf(topItemsRes).map((row) => ({
      name: String(row.name),
      count: num(row, 'count'),
      pesewas: num(row, 'pesewas'),
    })),
    peakHours: peakRows.map((row) => ({ hour: num(row, 'hour'), orders: num(row, 'orders') })),
    repeatGuests: {
      count: repeat,
      sharePercent: visited === 0 ? 0 : Math.round((repeat / visited) * 100),
    },
  };
}
