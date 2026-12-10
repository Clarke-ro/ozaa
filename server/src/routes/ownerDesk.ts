import { Hono, type Context } from 'hono';
import { roleAt, ROLES, signedIn, type OwnerDeps } from '../owner/staff.ts';
import { previousWindow } from '../shared/sales.ts';
import { rangeWindow } from '../shared/insights.ts';
import { Problem } from '../http/problem.ts';
import { memoFor } from '../http/venueMemo.ts';
import type { SalesReport, StaffRole } from '../shared/types.ts';
import { venueRowById } from '../venues/venueData.ts';
import {
  querySalesReport,
  queryPreviousSales,
  queryRefundsPesewas,
} from '../analytics/salesQuery.ts';
import { queryInsightsReport } from '../analytics/insightsQuery.ts';
import { queryShiftReport } from '../analytics/shiftReportQuery.ts';
import { dashboardOf, floorOf } from './deskStats.ts';

/** Several staff phones poll the home page together. One answer serves them for a few seconds. */
const DASHBOARD_TTL_MS = 4_000;

/**
 * The shared home-page answers. The app clears it after any staff change (app.ts), so the person
 * who just acted sees the badges move at once; only plain polling shares the few-second answer.
 */
export const dashboardMemo = (now: () => number) =>
  memoFor<Awaited<ReturnType<typeof dashboardOf>>>(DASHBOARD_TTL_MS, now);

/** The owner home, the floor and Sales (api/openapi.yaml owner-desk). */
export function ownerDeskRoutes(
  deps: OwnerDeps & { siteUrl: string; dashboardCache?: ReturnType<typeof dashboardMemo> },
) {
  const app = new Hono();
  const { db } = deps;
  const dashboardCache = deps.dashboardCache ?? dashboardMemo(deps.now);

  const venueFor = async (c: Context, allowed: StaffRole[]) => {
    roleAt(await signedIn(c, deps), c.req.param('venueId') ?? '', allowed);
    return venueRowById(db, c.req.param('venueId') ?? '');
  };

  app.get('/owner/venues/:venueId/floor', async (c) => {
    const venue = await venueFor(c, ROLES.orders);
    const floor = await floorOf(db, venue.id, venue.slug, deps.now(), deps.siteUrl);
    return c.json({ items: floor.items });
  });

  /**
   * Today at a glance. Sales count money already taken; "today" is the venue's own calendar day.
   * The sums are done in Postgres, then kept for a few seconds so every phone on the desk shares them.
   */
  app.get('/owner/venues/:venueId/dashboard', async (c) => {
    const venue = await venueFor(c, ROLES.orders);
    const now = deps.now();
    return c.json(
      await dashboardCache.read(venue.id, () => dashboardOf(db, venue, now, deps.siteUrl)),
    );
  });

  const parseIsoDate = (value: string | undefined): Date | undefined => {
    if (value === undefined) return undefined;
    // A date that doesn't parse would reach Postgres as "Invalid Date" and fail as a 500.
    if (Number.isNaN(Date.parse(value))) {
      throw new Problem(400, 'validation', 'Use a date like 2026-11-17T09:00:00Z.');
    }
    return new Date(value);
  };

  /** Sales for a date range, with the same window before it to compare. Owners and managers. */
  app.get('/owner/venues/:venueId/sales', async (c) => {
    const venue = await venueFor(c, ROLES.menu);
    const since = c.req.query('since');
    const until = c.req.query('until');
    const sinceDate = parseIsoDate(since);
    const untilDate = parseIsoDate(until);
    const taxEnabled = (venue.tax as { enabled?: boolean } | null)?.enabled ?? false;
    const window = previousWindow(since, until ?? new Date(deps.now()).toISOString());
    const [current, before, refundsPesewas] = await Promise.all([
      querySalesReport(db, venue.id, { since: sinceDate, until: untilDate }, venue.timeZone, {
        taxEnabled,
      }),
      window
        ? queryPreviousSales(db, venue.id, {
            since: new Date(window.since),
            until: new Date(window.until),
          })
        : Promise.resolve(null),
      queryRefundsPesewas(db, venue.id, { since: sinceDate, until: untilDate }),
    ]);
    const report: SalesReport = {
      currency: venue.currency,
      ...current,
      refundsPesewas,
      previous: window && before ? { ...window, ...before } : null,
    };
    return c.json(report);
  });

  /**
   * End-of-shift cash drawer & payment reconciliation (Z-report). Front-of-house staff and
   * managers use this to close out the register and verify cash against orders paid in the window.
   */
  app.get('/owner/venues/:venueId/shift-report', async (c) => {
    const venue = await venueFor(c, ROLES.markPaid);
    const now = deps.now();
    const today = rangeWindow('today', now + 1, venue.timeZone);
    const sinceDate = parseIsoDate(c.req.query('since')) ?? new Date(today.since);
    const untilDate = parseIsoDate(c.req.query('until')) ?? new Date(today.until);
    if (sinceDate.getTime() >= untilDate.getTime()) {
      throw new Problem(400, 'validation', 'Start time must be before end time.');
    }
    const report = await queryShiftReport(db, venue.id, venue.currency, {
      since: sinceDate,
      until: untilDate,
    });
    return c.json(report);
  });

  /**
   * Insights for a range: sales, top dishes, peak hours, the visit-to-order funnel, guest mood and
   * repeat guests (loyalty members with two or more paid visits). Aggregated in Postgres.
   */
  app.get('/owner/venues/:venueId/insights', async (c) => {
    const venue = await venueFor(c, ROLES.menu);
    const range = (c.req.query('range') ?? '7d') as 'today' | '7d' | '30d' | '90d' | 'custom';
    if (!['today', '7d', '30d', '90d', 'custom'].includes(range))
      throw new Problem(400, 'validation', 'Pick a range.');
    const now = deps.now();
    const since = c.req.query('since');
    const until = c.req.query('until');
    if (range === 'custom' && (!since || !until))
      throw new Problem(400, 'validation', 'Pick a start and end date.');
    // A preset range runs up to and including this moment, so a visit made just now counts.
    const span =
      range === 'custom'
        ? { since: parseIsoDate(since)!.toISOString(), until: parseIsoDate(until)!.toISOString() }
        : rangeWindow(range, now + 1, venue.timeZone);
    const report = await queryInsightsReport(db, {
      venueId: venue.id,
      range,
      since: new Date(span.since),
      until: new Date(span.until),
      timeZone: venue.timeZone,
    });
    return c.json({ ...report, currency: venue.currency });
  });

  /**
   * The old split model's ledger. Each venue now sees its online payments and refunds in its own
   * Paystack dashboard (Clarke, 2026-11-08), so there is nothing to list here.
   */
  app.get('/owner/venues/:venueId/transactions', async (c) => {
    await venueFor(c, ROLES.payments);
    return c.json({ items: [] });
  });

  return app;
}
