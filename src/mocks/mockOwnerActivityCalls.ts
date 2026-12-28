import type { ApiClient } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import type { ActivityCategory, ActivityLogEntry, Order, StaffRole } from '@/lib/api/types';
import {
  canLogShiftNote,
  decodeActivityCursor,
  encodeActivityCursor,
  shiftNoteAction,
  shiftNoteTitle,
  trimLogText,
  visibleCategoriesForRole,
} from '@/lib/activityLog';
import { STAFF } from './demo';
import type { MockContext } from './mockContext';
import { accessOf } from './mockRules';
import { nextId, venueBySlug } from './worldLookups';
import type { World } from './worldTypes';

const DEFAULT_LIMIT = 40;
const MAX_LIMIT = 100;
const FEEDBACK_DELAY_MS = 2 * 60 * 60_000;

export type MockActivityInput = {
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
};

function currentStaff(world: World, tokens: MockContext['tokens'], venueId: string) {
  const { phone } = accessOf(world, tokens);
  const member =
    world.staff.find((s) => s.phone === phone && s.venueId === venueId) ??
    STAFF.find((s) => s.phone === phone);
  const role: StaffRole = member?.role ?? 'viewer';
  const profile = world.profiles.get(phone);
  const name = profile?.firstName ?? member?.firstName ?? 'Staff';
  const id = `usr_${phone.slice(-4)}`;
  return { phone, role, name, id };
}

export function recordMockActivity(
  world: World,
  venueId: string,
  now: number,
  input: MockActivityInput,
): ActivityLogEntry {
  const entry: ActivityLogEntry = {
    id: nextId(world, 'log'),
    category: input.category,
    action: input.action,
    title: trimLogText(input.title, 160) ?? input.title,
    detail: input.detail ? trimLogText(input.detail, 280) : null,
    actor: input.actor,
    target: input.target ?? null,
    amountPesewas: input.amountPesewas ?? null,
    tableCode: input.tableCode ?? null,
    orderNumber: input.orderNumber ?? null,
    occurredAt: new Date(now).toISOString(),
  };
  world.activityLog.unshift({
    ...entry,
    venueId,
    visibleAfter: input.visibleAfter ?? null,
  });
  return entry;
}

/** Mock calls for the Restaurant Log Book: list with filters/pagination and create shift notes. */
export function mockOwnerActivityCalls(ctx: MockContext) {
  const { world, tokens, now, gate } = ctx;
  return {
    async ownerListActivityLog(venueId, query) {
      await gate();
      const { role } = currentStaff(world, tokens, venueId);
      const allowed = new Set(visibleCategoriesForRole(role));
      if (allowed.size === 0) {
        throw new ApiError(403, 'forbidden', 'Your role cannot read the log book.');
      }
      const nowMs = now();
      const sinceMs = query?.since ? Date.parse(query.since) : null;
      const untilMs = query?.until ? Date.parse(query.until) : null;
      const needle = query?.q?.trim().toLowerCase() ?? '';
      const limit = Math.min(Math.max(query?.limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT);
      const cursor = query?.cursor ? decodeActivityCursor(query.cursor) : null;

      // Visible pool (before category chip filter so chip counts stay accurate).
      const visible = world.activityLog
        .filter((row) => row.venueId === venueId)
        .filter((row) => allowed.has(row.category))
        .filter((row) => !row.visibleAfter || Date.parse(row.visibleAfter) <= nowMs)
        .filter((row) => sinceMs === null || Date.parse(row.occurredAt) >= sinceMs)
        .filter((row) => untilMs === null || Date.parse(row.occurredAt) <= untilMs)
        .filter((row) => !query?.actorId || row.actor.id === query.actorId)
        .filter((row) => {
          if (!needle) return true;
          const hay = [
            row.title,
            row.detail ?? '',
            row.actor.name,
            row.tableCode ?? '',
            row.orderNumber !== null && row.orderNumber !== undefined ? `#${row.orderNumber}` : '',
          ]
            .join(' ')
            .toLowerCase();
          return hay.includes(needle);
        })
        .sort((a, b) => {
          const dt = Date.parse(b.occurredAt) - Date.parse(a.occurredAt);
          if (dt !== 0) return dt;
          return b.id < a.id ? -1 : b.id > a.id ? 1 : 0;
        });

      const countsByCategory: Record<string, number> = {};
      for (const row of visible) {
        countsByCategory[row.category] = (countsByCategory[row.category] ?? 0) + 1;
      }

      const filtered = visible
        .filter((row) => !query?.category || row.category === query.category)
        .filter((row) => {
          if (!cursor) return true;
          const rowMs = Date.parse(row.occurredAt);
          const curMs = Date.parse(cursor.occurredAt);
          return rowMs < curMs || (rowMs === curMs && row.id < cursor.id);
        });

      const pageRows = filtered.slice(0, limit);
      const hasMore = filtered.length > limit;
      const last = pageRows[pageRows.length - 1];
      const nextCursor =
        hasMore && last ? encodeActivityCursor({ occurredAt: last.occurredAt, id: last.id }) : null;

      return {
        items: pageRows.map(({ venueId: _v, visibleAfter: _va, ...entry }) => entry),
        countsByCategory,
        nextCursor,
      };
    },
    async ownerCreateShiftNote(venueId, input) {
      await gate();
      const staff = currentStaff(world, tokens, venueId);
      if (!canLogShiftNote(staff.role)) {
        throw new ApiError(403, 'forbidden', 'Your role cannot add log book entries.');
      }
      const note = trimLogText(input.note, 280);
      if (!note) throw new ApiError(422, 'invalid_note', 'Write a short note before saving.');
      return recordMockActivity(world, venueId, now(), {
        category: 'shift',
        action: shiftNoteAction(input.kind),
        title: shiftNoteTitle(input.kind, staff.name),
        detail: note,
        actor: { type: 'staff', id: staff.id, name: staff.name, role: staff.role },
        target: { type: 'staff', id: staff.id },
      });
    },
  } satisfies Partial<ApiClient>;
}

const GUEST_ACTOR: ActivityLogEntry['actor'] = {
  type: 'guest',
  id: null,
  name: 'Guest',
  role: null,
};

/**
 * Mirrors server `activityAuditMiddleware` + route hooks for the mock client so any
 * mutation performed in demo/test mode immediately appears in `/owner/activity`.
 */
export function withMockActivityRecording(api: ApiClient, ctx: MockContext): ApiClient {
  const { world, tokens, now } = ctx;
  const wrapped = { ...api } as Record<string, unknown>;

  const staffFor = (venueId: string): ActivityLogEntry['actor'] => {
    try {
      const s = currentStaff(world, tokens, venueId);
      return { type: 'staff', id: s.id, name: s.name, role: s.role };
    } catch {
      return { type: 'system', id: null, name: 'System', role: null };
    }
  };

  const hook = <K extends keyof ApiClient>(
    name: K,
    onSuccess: (args: Parameters<ApiClient[K]>, result: Awaited<ReturnType<ApiClient[K]>>) => void,
  ) => {
    const fn = api[name] as (...args: unknown[]) => Promise<unknown>;
    wrapped[name] = async (...args: unknown[]) => {
      const result = await fn(...args);
      onSuccess(args as Parameters<ApiClient[K]>, result as Awaited<ReturnType<ApiClient[K]>>);
      return result;
    };
  };

  hook('createOrder', (_args, order: Order) => {
    const place = order.tableCode ? `Table ${order.tableCode}` : 'Pickup / Delivery';
    recordMockActivity(world, order.venueId, now(), {
      category: 'order',
      action: 'order.placed',
      title: `Order #${order.number} placed · ${place}`,
      detail: `${order.lines.reduce((n, l) => n + l.quantity, 0)} items`,
      actor: GUEST_ACTOR,
      target: { type: 'order', id: order.id },
      amountPesewas: order.totalPesewas,
      tableCode: order.tableCode ?? null,
      orderNumber: order.number,
    });
  });

  hook('ownerCreateOrder', ([venueId], order: Order) => {
    const place = order.tableCode ? `Table ${order.tableCode}` : 'Counter';
    recordMockActivity(world, venueId, now(), {
      category: 'order',
      action: 'order.placed_pos',
      title: `Register order #${order.number} · ${place}`,
      detail: `${order.lines.reduce((n, l) => n + l.quantity, 0)} items`,
      actor: staffFor(venueId),
      target: { type: 'order', id: order.id },
      amountPesewas: order.totalPesewas,
      tableCode: order.tableCode ?? null,
      orderNumber: order.number,
    });
  });

  hook('ownerSetOrderStatus', ([_id, body], order: Order) => {
    recordMockActivity(world, order.venueId, now(), {
      category: 'order',
      action: `order.${body.status}`,
      title: `Order #${order.number} marked ${body.status}`,
      actor: staffFor(order.venueId),
      target: { type: 'order', id: order.id },
      tableCode: order.tableCode ?? null,
      orderNumber: order.number,
    });
  });

  hook('ownerRecordManualPayment', ([_id, body], order: Order) => {
    recordMockActivity(world, order.venueId, now(), {
      category: 'payment',
      action: 'payment.manual',
      title: `Manual payment recorded · Order #${order.number}`,
      detail: body.method.toUpperCase(),
      actor: staffFor(order.venueId),
      target: { type: 'order', id: order.id },
      amountPesewas: order.paidPesewas,
      tableCode: order.tableCode ?? null,
      orderNumber: order.number,
    });
  });

  hook('createReview', ([body]) => {
    const tok = tokens.guest();
    const slug = tok ? world.sessions.get(tok)?.slug : null;
    if (!slug) return;
    const venue = venueBySlug(world, slug);
    recordMockActivity(world, venue.id, now(), {
      category: 'guest',
      action: 'guest.review_posted',
      title: `${body.stars}-star guest review posted`,
      actor: GUEST_ACTOR,
      target: { type: 'review', id: venue.id },
    });
  });

  hook('sendFeedback', () => {
    const tok = tokens.guest();
    const slug = tok ? world.sessions.get(tok)?.slug : null;
    if (!slug) return;
    const venue = venueBySlug(world, slug);
    recordMockActivity(world, venue.id, now(), {
      category: 'guest',
      action: 'guest.feedback_received',
      title: 'Private guest feedback received',
      detail: 'Available in Feedback inbox',
      actor: GUEST_ACTOR,
      target: { type: 'feedback', id: venue.id },
      visibleAfter: new Date(now() + FEEDBACK_DELAY_MS).toISOString(),
    });
  });

  const simpleVenueHooks: [keyof ApiClient, ActivityCategory, string, string][] = [
    ['ownerCreateItem', 'menu', 'menu.item_created', 'Menu item added'],
    ['ownerUpdateItem', 'menu', 'menu.item_updated', 'Menu item updated'],
    ['ownerDeleteItem', 'menu', 'menu.item_deleted', 'Menu item removed'],
    ['ownerCreateCategory', 'menu', 'menu.category_created', 'Menu category added'],
    ['ownerCreateIngredient', 'stock', 'stock.ingredient_created', 'Stock item added'],
    ['ownerAddStockChange', 'stock', 'stock.adjusted', 'Stock level updated'],
    ['ownerSetLoyalty', 'loyalty', 'loyalty.settings_updated', 'Loyalty settings updated'],
    ['ownerStampLoyaltyCustomer', 'loyalty', 'loyalty.stamped', 'Loyalty stamp awarded'],
    ['ownerRotateTableKey', 'table', 'table.qr_rotated', 'Table QR code rotated'],
    ['ownerCreateReservation', 'table', 'reservation.created', 'Table booking created'],
    ['ownerUpdateVenue', 'settings', 'settings.venue_updated', 'Venue settings updated'],
    ['ownerSetTheme', 'settings', 'settings.theme_updated', 'Brand theme updated'],
    ['ownerSetServices', 'settings', 'settings.services_updated', 'Service settings updated'],
    ['ownerInviteStaff', 'shift', 'staff.invited', 'Team member invited'],
    ['ownerRevokeStaff', 'shift', 'staff.removed', 'Team member removed'],
  ];

  for (const [method, category, action, title] of simpleVenueHooks) {
    hook(method, (args) => {
      const venueId = typeof args[0] === 'string' ? args[0] : null;
      if (!venueId) return;
      recordMockActivity(world, venueId, now(), {
        category,
        action,
        title,
        actor: staffFor(venueId),
      });
    });
  }

  return wrapped as ApiClient;
}
