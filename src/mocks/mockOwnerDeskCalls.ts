import type { ApiClient } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import type { SalesReport } from '@/lib/api/types';
import { replyFor, writtenFor } from './ownerDesk';
import { insightsFor } from './ownerInsights';
import { previousWindow, salesReport } from '@/lib/sales';
import { feedbackSummary } from '@/lib/feedbackSummary';
import { venueById } from './world';
import { accessOf } from './mockRules';
import type { MockContext } from './mockContext';

/** Mock calls: what the owner reads: reviews, sales, insights and guest feedback. */
export function mockOwnerDeskCalls(ctx: MockContext) {
  const { world, tokens, now, gate, remember } = ctx;
  return {
    async ownerListWrittenReviews(venueId) {
      await gate();
      accessOf(world, tokens);
      return writtenFor(world, venueId);
    },
    async ownerReplyToReview(reviewId, body, call) {
      await gate();
      accessOf(world, tokens);
      return remember(call?.idempotencyKey, () => replyFor(world, reviewId, body.text));
    },
    async ownerGetSales(venueId, filter) {
      await gate();
      accessOf(world, tokens);
      const venue = venueById(world, venueId);
      const timeZone = venue.hours.timezone;
      const taxEnabled = world.tax[venueId]?.enabled ?? false;
      // No end means "up to now and anything placed this very moment".
      const until = filter?.until;
      const rows = (from: string | undefined, to: string | undefined) =>
        world.orders
          .filter((row) => row.order.venueId === venueId)
          .filter((row) => {
            const at = Date.parse(row.order.createdAt);
            return (
              (from === undefined || at >= Date.parse(from)) &&
              (to === undefined || at < Date.parse(to))
            );
          })
          .map((row) => ({ ...row.order, handledBy: row.handledBy ?? null }));
      const current = salesReport(rows(filter?.since, until), timeZone, { taxEnabled });
      const window = previousWindow(filter?.since, until ?? new Date(now()).toISOString());
      const before = window ? salesReport(rows(window.since, window.until), timeZone) : null;
      const refundsPesewas = world.transactions
        .filter((item) => item.venueId === venueId && item.settlement === 'refunded')
        .filter((item) => {
          const at = Date.parse(item.createdAt);
          return (
            (!filter?.since || at >= Date.parse(filter.since)) && (!until || at < Date.parse(until))
          );
        })
        .reduce((sum, item) => sum + item.amountPesewas, 0);
      const report: SalesReport = {
        currency: venue.currency,
        ...current,
        refundsPesewas,
        // No orders before means nothing to compare with, so the page says so.
        previous:
          window && before && before.orderCount > 0
            ? {
                ...window,
                orderCount: before.orderCount,
                valuePesewas: before.valuePesewas,
                avgPesewas: before.avgPesewas,
              }
            : null,
      };
      return report;
    },
    async ownerGetShiftReport(venueId, filter) {
      await gate();
      accessOf(world, tokens);
      const venue = venueById(world, venueId);
      const nowMs = now();
      const startOfDay = new Date(nowMs);
      startOfDay.setUTCHours(0, 0, 0, 0);
      const since = filter?.since ?? startOfDay.toISOString();
      const until = filter?.until ?? new Date(nowMs + 1).toISOString();
      const sinceMs = Date.parse(since);
      const untilMs = Date.parse(until);

      const rows = world.orders.filter((row) => {
        if (row.order.venueId !== venueId) return false;
        const at = Date.parse(row.order.createdAt);
        return at >= sinceMs && at < untilMs;
      });

      let expectedCashPesewas = 0;
      let cardMachinePesewas = 0;
      let bankTransferPesewas = 0;
      let momoMerchantPesewas = 0;
      let onlinePesewas = 0;
      let totalCollectedPesewas = 0;
      let discountsPesewas = 0;
      let unpaidCount = 0;
      let unpaidPesewas = 0;
      let cancelledCount = 0;
      const byCashierMap = new Map<
        string,
        {
          staffId: string;
          firstName: string;
          role: 'owner' | 'manager' | 'waiter' | 'kitchen' | 'viewer' | 'staff_scanner';
          orders: number;
          cashPesewas: number;
          totalPesewas: number;
        }
      >();

      for (const row of rows) {
        const { order, handledBy } = row;
        if (order.status === 'cancelled') {
          cancelledCount += 1;
          continue;
        }
        discountsPesewas += order.lines.reduce((s, l) => s + (l.discountPesewas ?? 0), 0);
        if (order.paymentStatus !== 'paid') {
          unpaidCount += 1;
          unpaidPesewas += order.totalPesewas;
          continue;
        }
        totalCollectedPesewas += order.totalPesewas;
        if (order.paymentMethod === 'cash') expectedCashPesewas += order.totalPesewas;
        else if (order.paymentMethod === 'card_machine') cardMachinePesewas += order.totalPesewas;
        else if (order.paymentMethod === 'bank_transfer') bankTransferPesewas += order.totalPesewas;
        else if (order.paymentMethod === 'momo_merchant') momoMerchantPesewas += order.totalPesewas;
        else if (order.paymentMethod === 'online_card' || order.paymentMethod === 'online_momo') {
          onlinePesewas += order.totalPesewas;
        }
        if (handledBy) {
          const prev = byCashierMap.get(handledBy.staffId) ?? {
            staffId: handledBy.staffId,
            firstName: handledBy.firstName,
            role: handledBy.role,
            orders: 0,
            cashPesewas: 0,
            totalPesewas: 0,
          };
          prev.orders += 1;
          prev.totalPesewas += order.totalPesewas;
          if (order.paymentMethod === 'cash') prev.cashPesewas += order.totalPesewas;
          byCashierMap.set(handledBy.staffId, prev);
        }
      }

      const refundsPesewas = world.transactions
        .filter((item) => item.venueId === venueId && item.settlement === 'refunded')
        .filter((item) => {
          const at = Date.parse(item.createdAt);
          return at >= sinceMs && at < untilMs;
        })
        .reduce((sum, item) => sum + item.amountPesewas, 0);

      return {
        currency: venue.currency,
        since,
        until,
        expectedCashPesewas,
        cardMachinePesewas,
        bankTransferPesewas,
        momoMerchantPesewas,
        onlinePesewas,
        totalCollectedPesewas,
        refundsPesewas,
        discountsPesewas,
        unpaidCount,
        unpaidPesewas,
        cancelledCount,
        byCashier: [...byCashierMap.values()].sort((a, b) => b.totalPesewas - a.totalPesewas),
      };
    },
    async ownerGetInsights(venueId, range = '7d', window) {
      await gate();
      accessOf(world, tokens);
      return insightsFor(world, venueId, range, now(), window);
    },
    async ownerListFeedback(venueId, query) {
      await gate();
      const nowTime = now();
      let items = (world.feedback ?? []).filter((fb) => fb.venueId === venueId);
      // Enforce anonymity delay: items with future visibleAfter remain hidden
      items = items.filter((fb) => new Date(fb.visibleAfter).getTime() <= nowTime);
      if (query?.state === 'new') items = items.filter((fb) => !fb.archived);
      else if (query?.state === 'archived') items = items.filter((fb) => fb.archived);
      if (query?.search) {
        const q = query.search.toLowerCase();
        // Like the server: the note's words only, never the guest's name or phone, which would
        // sit in the web address. The owner app searches on the device instead.
        items = items.filter((fb) => fb.text.toLowerCase().includes(q));
      }
      return { items };
    },
    async ownerArchiveFeedback(venueId, feedbackId, body) {
      await gate();
      const item = (world.feedback ?? []).find((fb) => fb.id === feedbackId);
      if (!item) throw new ApiError(404, 'not_found', 'Feedback item not found');
      item.archived = body.archived;
      return item;
    },
    async ownerAskFeedbackAi(venueId, body) {
      await gate();
      const nowTime = now();
      // Notes still inside the privacy delay stay out, as on the Feedback list.
      const items = (world.feedback ?? []).filter(
        (fb) => fb.venueId === venueId && new Date(fb.visibleAfter).getTime() <= nowTime,
      );
      return {
        reply: feedbackSummary(items, body.question),
        suggestions: items.length
          ? ['What are my biggest complaints?', 'What are guests loving?', 'Summarise my notes']
          : [],
      };
    },
  } satisfies Partial<ApiClient>;
}
