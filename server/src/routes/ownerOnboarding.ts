import { randomUUID } from 'node:crypto';
import { eq, or } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import {
  businesses,
  diningTables,
  paymentSettings,
  staffMemberships,
  staffUsers,
  venues,
} from '../db/schema.ts';
import { body, Problem } from '../http/problem.ts';
import { meOf, type OwnerDeps } from '../owner/staff.ts';
import { deriveTheme } from '../shared/deriveTheme.ts';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const GHANA_PHONE = /^\+233[0-9]{9}$/;

// Top-level app and server paths a restaurant slug must never hijack (matches ownerBusiness.ts).
const RESERVED_SLUGS = new Set([
  'owner',
  'api',
  't',
  'legal',
  'help',
  'dev',
  'assets',
  'sample',
  'icons',
  'auth',
  'webhooks',
]);

const onboardingBody = z.object({
  businessName: z.string().trim().min(2).max(80),
  venueName: z.string().trim().min(2).max(80),
  slug: z.string().trim().toLowerCase().min(2).max(60).regex(SLUG),
  area: z.string().trim().min(2).max(120),
  firstName: z.string().trim().min(1).max(40).optional(),
  phone: z.string().trim().regex(GHANA_PHONE).optional(),
});

const DEFAULT_WEEKLY = Array.from({ length: 7 }, () => [{ opens: '09:00', closes: '22:00' }]);
const DEFAULT_MANUAL = {
  cash: true,
  cardMachine: false,
  bankTransfer: { enabled: false },
  momoMerchant: { enabled: false },
};
const STARTER_TABLES = ['1', '2', '3', '4', '5'];

/**
 * Self-serve restaurant signup (POST /owner/onboarding).
 * Unlike other /owner routes, the caller has a verified Clerk token but NO Cravins staff record
 * yet. Creates their business, first unpublished venue, starter tables (1-5), and owner membership
 * in one transaction, then returns their new StaffUser.
 */
export function ownerOnboardingRoutes(deps: OwnerDeps) {
  const app = new Hono();
  const { db } = deps;

  app.post('/owner/onboarding', async (c) => {
    if (!deps.verify) {
      throw new Problem(503, 'sign_in_not_ready', 'Sign-in is not set up on this server yet.');
    }
    const token = c.req.header('Authorization')?.replace(/^Bearer /, '');
    const identity = token ? await deps.verify(token) : null;
    if (!identity) throw new Problem(401, 'unauthorized', 'Sign in again.');

    const input = await body(c, onboardingBody);
    if (RESERVED_SLUGS.has(input.slug)) {
      throw new Problem(400, 'reserved_slug', 'That menu link is reserved. Pick another name.');
    }

    const at = new Date(deps.now());
    const userId = `usr_${randomUUID().replaceAll('-', '')}`;
    const businessId = `bus_${randomUUID().replaceAll('-', '')}`;
    const venueId = `ven_${randomUUID().replaceAll('-', '')}`;
    const membershipId = `mem_${randomUUID().replaceAll('-', '')}`;
    const firstName =
      input.firstName ||
      identity.firstName ||
      (identity.email ? identity.email.split('@')[0]?.slice(0, 40) : null) ||
      'Owner';
    const phone = input.phone ?? identity.phone ?? null;
    if (!phone || !GHANA_PHONE.test(phone)) {
      throw new Problem(400, 'phone_required', 'Enter a Ghana phone number, like 024 123 4567.');
    }

    const created = await db.transaction(async (tx) => {
      const checks = [
        eq(staffUsers.clerkUserId, identity.clerkUserId),
        eq(staffUsers.phone, phone),
      ];
      if (identity.phone && identity.phone !== phone) {
        checks.push(eq(staffUsers.phone, identity.phone));
      }
      if (identity.email) checks.push(eq(staffUsers.email, identity.email.toLowerCase()));
      const [existingUser] = await tx
        .select({ id: staffUsers.id })
        .from(staffUsers)
        .where(or(...checks))
        .limit(1);
      if (existingUser) {
        throw new Problem(
          409,
          'already_onboarded',
          'This account already belongs to a Cravins restaurant.',
        );
      }

      const [existingSlug] = await tx
        .select({ id: venues.id })
        .from(venues)
        .where(eq(venues.slug, input.slug))
        .limit(1);
      if (existingSlug) {
        throw new Problem(409, 'slug_taken', 'That menu link is already taken. Try another.');
      }

      await tx.insert(businesses).values({
        id: businessId,
        name: input.businessName,
        profile: {},
      });

      const accent = '#D24000';
      await tx.insert(venues).values({
        id: venueId,
        businessId,
        slug: input.slug,
        name: input.venueName,
        currency: 'GHS',
        timeZone: 'Africa/Accra',
        published: false,
        profile: {
          description: { en: '' },
          location: { label: input.area },
          hours: { timezone: 'Africa/Accra', weekly: DEFAULT_WEEKLY },
          theme: { accent, fontPair: 'cravins', derived: deriveTheme(accent) },
          offers: [],
        },
        address: {
          city: input.area,
          country: 'Ghana',
          ...(phone ? { phone } : {}),
          ...(identity.email ? { email: identity.email } : {}),
        },
        services: ['menu', 'call_waiter', 'order_status', 'pay_bill'],
        menuUpdatedAt: at,
      });

      await tx.insert(paymentSettings).values({
        venueId,
        manual: DEFAULT_MANUAL,
        updatedAt: at,
      });

      await tx.insert(diningTables).values(
        STARTER_TABLES.map((code) => ({
          id: `tbl_${randomUUID().replaceAll('-', '')}`,
          venueId,
          code,
          label: `Table ${code}`,
        })),
      );

      const [user] = await tx
        .insert(staffUsers)
        .values({
          id: userId,
          clerkUserId: identity.clerkUserId,
          email: identity.email,
          phone,
          firstName,
        })
        .returning();

      const [membership] = await tx
        .insert(staffMemberships)
        .values({
          id: membershipId,
          venueId,
          userId,
          role: 'owner',
          status: 'active',
          joinedAt: at,
          lastActiveAt: at,
        })
        .returning();

      return { user: user!, memberships: [membership!] };
    });

    return c.json(await meOf(db, created), 201);
  });

  return app;
}
