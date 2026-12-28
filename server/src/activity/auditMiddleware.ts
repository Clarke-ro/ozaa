import type { Context, Next } from 'hono';
import { recordActivity, staffActor } from './log.ts';
import { signedIn, type OwnerDeps } from '../owner/staff.ts';
import type { ActivityCategory, ActivityTargetType } from '../shared/types.ts';

type AuditRule = {
  method: string;
  match: RegExp;
  category: ActivityCategory;
  action: string;
  title: string;
  targetType?: ActivityTargetType;
};

/**
 * Route-level activity audit rules for venue management domains not logged inline by route
 * handlers (menu, stock, loyalty, promos, links, devices, settings, channels).
 * Strictly zero-PII: derives descriptions only from the route pattern and staff firstName, never
 * from request payloads, secrets, phone numbers, or guest contact fields.
 */
const VENUE_RULES: readonly AuditRule[] = [
  // Menu & catalog (incl. recipes under /menu/items/:id/recipe -> stock)
  {
    method: 'PUT',
    match: /^\/menu\/items\/([^/]+)\/recipe$/,
    category: 'stock',
    action: 'stock.recipe_saved',
    title: 'Updated dish recipe',
    targetType: 'menu_item',
  },
  {
    method: 'POST',
    match: /^\/menu\/categories$/,
    category: 'menu',
    action: 'menu.category_created',
    title: 'Added menu category',
    targetType: 'category',
  },
  {
    method: 'PATCH',
    match: /^\/menu\/categories\/([^/]+)$/,
    category: 'menu',
    action: 'menu.category_updated',
    title: 'Updated menu category',
    targetType: 'category',
  },
  {
    method: 'DELETE',
    match: /^\/menu\/categories\/([^/]+)$/,
    category: 'menu',
    action: 'menu.category_deleted',
    title: 'Removed menu category',
    targetType: 'category',
  },
  {
    method: 'POST',
    match: /^\/menu\/items$/,
    category: 'menu',
    action: 'menu.item_created',
    title: 'Added menu dish',
    targetType: 'menu_item',
  },
  {
    method: 'PATCH',
    match: /^\/menu\/items\/([^/]+)$/,
    category: 'menu',
    action: 'menu.item_updated',
    title: 'Updated menu dish',
    targetType: 'menu_item',
  },
  {
    method: 'DELETE',
    match: /^\/menu\/items\/([^/]+)$/,
    category: 'menu',
    action: 'menu.item_deleted',
    title: 'Removed menu dish',
    targetType: 'menu_item',
  },
  {
    method: 'POST',
    match: /^\/menu\/modifier-groups$/,
    category: 'menu',
    action: 'menu.addons_created',
    title: 'Added add-on group',
  },
  {
    method: 'PATCH',
    match: /^\/menu\/modifier-groups\/([^/]+)$/,
    category: 'menu',
    action: 'menu.addons_updated',
    title: 'Updated add-on group',
  },
  {
    method: 'DELETE',
    match: /^\/menu\/modifier-groups\/([^/]+)$/,
    category: 'menu',
    action: 'menu.addons_deleted',
    title: 'Removed add-on group',
  },
  {
    method: 'POST',
    match: /^\/menu-imports$/,
    category: 'menu',
    action: 'menu.import_started',
    title: 'Started menu import',
  },
  {
    method: 'POST',
    match: /^\/menu-imports\/([^/]+)\/apply$/,
    category: 'menu',
    action: 'menu.import_applied',
    title: 'Applied menu import to menu',
  },
  {
    method: 'POST',
    match: /^\/photo-studio$/,
    category: 'menu',
    action: 'menu.photo_studio',
    title: 'Started Photo Studio edit',
  },

  // Stock & ingredients
  {
    method: 'POST',
    match: /^\/ingredients$/,
    category: 'stock',
    action: 'stock.ingredient_created',
    title: 'Added stock ingredient',
    targetType: 'ingredient',
  },
  {
    method: 'PATCH',
    match: /^\/ingredients\/([^/]+)$/,
    category: 'stock',
    action: 'stock.ingredient_updated',
    title: 'Updated stock ingredient',
    targetType: 'ingredient',
  },
  {
    method: 'DELETE',
    match: /^\/ingredients\/([^/]+)$/,
    category: 'stock',
    action: 'stock.ingredient_deleted',
    title: 'Removed stock ingredient',
    targetType: 'ingredient',
  },
  {
    method: 'POST',
    match: /^\/ingredients\/([^/]+)\/changes$/,
    category: 'stock',
    action: 'stock.adjusted',
    title: 'Recorded stock adjustment',
    targetType: 'ingredient',
  },

  // Loyalty
  {
    method: 'PUT',
    match: /^\/loyalty$/,
    category: 'loyalty',
    action: 'loyalty.program_updated',
    title: 'Updated loyalty programme',
    targetType: 'loyalty',
  },
  {
    method: 'POST',
    match: /^\/loyalty\/confirm$/,
    category: 'loyalty',
    action: 'loyalty.reward_confirmed',
    title: 'Confirmed loyalty reward claim',
    targetType: 'loyalty',
  },
  {
    method: 'POST',
    match: /^\/loyalty\/scan$/,
    category: 'loyalty',
    action: 'loyalty.card_scanned',
    title: 'Scanned loyalty card',
    targetType: 'loyalty',
  },
  {
    method: 'POST',
    match: /^\/loyalty\/customers\/([^/]+)\/stamp$/,
    category: 'loyalty',
    action: 'loyalty.stamped',
    title: 'Added loyalty stamp',
    targetType: 'loyalty',
  },
  {
    method: 'DELETE',
    match: /^\/loyalty\/customers\/([^/]+)$/,
    category: 'loyalty',
    action: 'loyalty.member_removed',
    title: 'Removed loyalty member record',
    targetType: 'loyalty',
  },
  {
    method: 'PATCH',
    match: /^\/loyalty\/automations$/,
    category: 'loyalty',
    action: 'loyalty.automations_updated',
    title: 'Updated loyalty automations',
    targetType: 'loyalty',
  },
  {
    method: 'POST',
    match: /^\/loyalty\/automations\/scan$/,
    category: 'loyalty',
    action: 'loyalty.automations_scanned',
    title: 'Ran loyalty automation scan',
    targetType: 'loyalty',
  },
  {
    method: 'POST',
    match: /^\/loyalty\/automations\/actions\/([^/]+)$/,
    category: 'loyalty',
    action: 'loyalty.automation_decided',
    title: 'Reviewed loyalty outreach action',
    targetType: 'loyalty',
  },

  // Guests: promos & custom links
  {
    method: 'POST',
    match: /^\/promos$/,
    category: 'guest',
    action: 'promo.created',
    title: 'Created promo',
    targetType: 'promo',
  },
  {
    method: 'PATCH',
    match: /^\/promos\/([^/]+)$/,
    category: 'guest',
    action: 'promo.updated',
    title: 'Updated promo',
    targetType: 'promo',
  },
  {
    method: 'DELETE',
    match: /^\/promos\/([^/]+)$/,
    category: 'guest',
    action: 'promo.deleted',
    title: 'Removed promo',
    targetType: 'promo',
  },
  {
    method: 'POST',
    match: /^\/links$/,
    category: 'guest',
    action: 'link.created',
    title: 'Added custom link',
    targetType: 'link',
  },
  {
    method: 'PATCH',
    match: /^\/links\/([^/]+)$/,
    category: 'guest',
    action: 'link.updated',
    title: 'Updated custom link',
    targetType: 'link',
  },
  {
    method: 'DELETE',
    match: /^\/links\/([^/]+)$/,
    category: 'guest',
    action: 'link.deleted',
    title: 'Removed custom link',
    targetType: 'link',
  },

  // Shift & devices
  {
    method: 'POST',
    match: /^\/devices\/pair$/,
    category: 'shift',
    action: 'device.paired',
    title: 'Paired scanner device',
    targetType: 'device',
  },
  {
    method: 'DELETE',
    match: /^\/devices\/([^/]+)$/,
    category: 'shift',
    action: 'device.revoked',
    title: 'Revoked scanner device',
    targetType: 'device',
  },

  // Venue, settings, payments config & channels
  {
    method: 'PATCH',
    match: /^$/,
    category: 'settings',
    action: 'venue.updated',
    title: 'Updated venue settings',
    targetType: 'venue',
  },
  {
    method: 'PUT',
    match: /^\/theme$/,
    category: 'settings',
    action: 'venue.theme_updated',
    title: 'Updated venue branding',
    targetType: 'venue',
  },
  {
    method: 'PUT',
    match: /^\/services$/,
    category: 'settings',
    action: 'venue.services_updated',
    title: 'Updated guest services',
    targetType: 'venue',
  },
  {
    method: 'PUT',
    match: /^\/payment-settings\/manual$/,
    category: 'settings',
    action: 'settings.manual_payments',
    title: 'Updated in-person payment methods',
    targetType: 'venue',
  },
  {
    method: 'PUT',
    match: /^\/payment-settings\/fees$/,
    category: 'settings',
    action: 'settings.fee_passing',
    title: 'Updated payment fee settings',
    targetType: 'venue',
  },
  {
    method: 'PUT',
    match: /^\/payment-settings\/paystack$/,
    category: 'settings',
    action: 'settings.paystack_connected',
    title: 'Connected Paystack account',
    targetType: 'venue',
  },
  {
    method: 'DELETE',
    match: /^\/payment-settings\/paystack$/,
    category: 'settings',
    action: 'settings.paystack_disconnected',
    title: 'Disconnected Paystack account',
    targetType: 'venue',
  },
  {
    method: 'PUT',
    match: /^\/channels\/chowdeck\/keys$/,
    category: 'settings',
    action: 'channel.chowdeck_connected',
    title: 'Connected Chowdeck channel',
    targetType: 'channel',
  },
  {
    method: 'DELETE',
    match: /^\/channels\/chowdeck\/keys$/,
    category: 'settings',
    action: 'channel.chowdeck_disconnected',
    title: 'Disconnected Chowdeck channel',
    targetType: 'channel',
  },
  {
    method: 'PATCH',
    match: /^\/channels\/([^/]+)$/,
    category: 'settings',
    action: 'channel.updated',
    title: 'Updated sales channel',
    targetType: 'channel',
  },
  {
    method: 'POST',
    match: /^\/channels\/([^/]+)\/publish$/,
    category: 'settings',
    action: 'channel.published',
    title: 'Published menu to channel',
    targetType: 'channel',
  },
];

export function matchVenueAudit(
  method: string,
  subPath: string,
): { rule: AuditRule; targetId: string | null } | null {
  for (const rule of VENUE_RULES) {
    if (rule.method !== method) continue;
    const hit = rule.match.exec(subPath);
    if (hit) return { rule, targetId: hit[1] ?? null };
  }
  return null;
}

/**
 * Hono middleware mounted on `/owner/venues/:venueId/*` and `/owner/venues/:venueId` that records
 * successful mutations across menu, stock, loyalty, promos, links, devices, and venue settings.
 */
export function activityAuditMiddleware(owner: OwnerDeps) {
  return async (c: Context, next: Next) => {
    await next();
    if (c.req.method === 'GET' || c.res.status >= 400) return;
    const venueId = c.req.param('venueId');
    if (!venueId) return;
    const prefix = `/v1/owner/venues/${venueId}`;
    const full = c.req.path;
    if (!full.startsWith(prefix)) return;
    const subPath = full.slice(prefix.length);
    const matched = matchVenueAudit(c.req.method, subPath);
    if (!matched) return;
    try {
      const who = await signedIn(c, owner);
      const membership = who.memberships.find((m) => m.venueId === venueId);
      if (!membership) return;
      await recordActivity(owner, {
        venueId,
        category: matched.rule.category,
        action: matched.rule.action,
        title: matched.rule.title,
        detail: null,
        actor: staffActor(who, membership.role),
        target: matched.rule.targetType
          ? { type: matched.rule.targetType, id: matched.targetId ?? venueId }
          : null,
      });
    } catch {
      // Never fail a completed mutation if auxiliary log lookup fails.
    }
  };
}
