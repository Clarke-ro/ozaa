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
import { clientIp, slidingWindow } from '../http/rateLimit.ts';
import { meOf, type OwnerDeps } from '../owner/staff.ts';
import { deriveTheme } from '../shared/deriveTheme.ts';
import { NO_MANUAL } from '../venues/venueData.ts';

const ONBOARD_PER_USER_PER_HOUR = 10;
const ONBOARD_PER_IP_PER_HOUR = 30;
const HOUR_MS = 60 * 60_000;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const GHANA_PHONE = /^\+233[0-9]{9}$/;
const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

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

const CATEGORIES = [
  'restaurant',
  'chop_bar',
  'cafe',
  'bar',
  'lounge',
  'fast_food',
  'bakery',
  'catering',
] as const;

const HOURS_PRESETS = {
  all_day: { opens: '09:00', closes: '22:00' },
  lunch_dinner: { opens: '11:00', closes: '23:00' },
  morning_cafe: { opens: '07:00', closes: '18:00' },
  late_night: { opens: '12:00', closes: '02:00' },
} as const;

const ORDER_CHANNELS = ['qr_tables', 'counter', 'online', 'delivery_apps'] as const;

const onboardingBody = z.object({
  businessName: z.string().trim().min(2).max(80),
  venueName: z.string().trim().min(2).max(80),
  slug: z.string().trim().toLowerCase().min(2).max(60).regex(SLUG),
  area: z.string().trim().min(2).max(120),
  street: z.string().trim().max(160).optional(),
  description: z.string().trim().max(300).optional(),
  firstName: z.string().trim().min(1).max(40).optional(),
  phone: z.string().trim().regex(GHANA_PHONE).optional(),
  category: z.enum(CATEGORIES).optional(),
  cuisines: z.array(z.string().trim().min(1).max(30)).max(10).optional(),
  accent: z.string().trim().regex(HEX_COLOR).optional(),
  hoursPreset: z.enum(['all_day', 'lunch_dinner', 'morning_cafe', 'late_night']).optional(),
  orderChannels: z.array(z.enum(ORDER_CHANNELS)).max(4).optional(),
  starterTables: z.number().int().min(0).max(40).optional(),
});

function weeklyHoursFor(preset: keyof typeof HOURS_PRESETS | undefined) {
  const span = HOURS_PRESETS[preset ?? 'all_day'];
  return Array.from({ length: 7 }, () => [{ opens: span.opens, closes: span.closes }]);
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  return name.trim().slice(0, 2).toUpperCase() || 'CR';
}

function starterServicesFor(channels: readonly (typeof ORDER_CHANNELS)[number][] | undefined) {
  const hasQr = !channels || channels.includes('qr_tables');
  return [
    { id: 'menu', section: 'table', enabled: true },
    { id: 'waiter', section: 'table', enabled: hasQr },
    { id: 'status', section: 'table', enabled: true },
    { id: 'pay', section: 'table', enabled: true },
    { id: 'wifi', section: 'table', enabled: false },
    { id: 'loyalty', section: 'rewards', enabled: false },
    { id: 'offers', section: 'rewards', enabled: false },
    { id: 'review', section: 'rewards', enabled: true },
    { id: 'play', section: 'fun', enabled: false },
  ];
}

/**
 * Self-serve restaurant signup (POST /owner/onboarding).
 * Unlike other /owner routes, the caller has a verified Clerk token but NO Cravins staff record
 * yet. Creates their business, first unpublished venue, starter tables (0..40, default 5), and
 * owner membership in one transaction, then returns their new StaffUser.
 */
export function ownerOnboardingRoutes(deps: OwnerDeps) {
  const app = new Hono();
  const { db } = deps;
  const perUser = slidingWindow({
    limit: ONBOARD_PER_USER_PER_HOUR,
    windowMs: HOUR_MS,
    now: deps.now,
  });
  const perIp = slidingWindow({ limit: ONBOARD_PER_IP_PER_HOUR, windowMs: HOUR_MS, now: deps.now });

  app.post('/owner/onboarding', async (c) => {
    if (!deps.verify) {
      throw new Problem(503, 'sign_in_not_ready', 'Sign-in is not set up on this server yet.');
    }
    const token = c.req.header('Authorization')?.replace(/^Bearer /, '');
    const identity = token
      ? await deps.verify(token, { origin: c.req.header('Origin') ?? null })
      : null;
    if (!identity) throw new Problem(401, 'unauthorized', 'Sign in again.');
    const ip = clientIp(c.req.header('x-forwarded-for'));
    if (!perUser.hit(identity.clerkUserId) || !perIp.hit(ip)) {
      throw new Problem(
        429,
        'rate_limited',
        'Too many signup attempts. Wait a little and try again.',
      );
    }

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
    // Prefer the phone Clerk verified. Clerk can't text Ghana numbers yet, so most owners type
    // theirs. A typed number is kept, but marked unchecked: anyone can type anyone's number, so
    // invites sent to that number never land on this account (ownerStaff.ts).
    const phone = identity.phone ?? input.phone ?? null;
    const phoneUnverified = !identity.phone;
    if (!phone || !GHANA_PHONE.test(phone)) {
      throw new Problem(400, 'phone_required', 'Enter a Ghana phone number, like 024 123 4567.');
    }

    const tableCount = input.starterTables ?? 5;
    const accent = input.accent ?? '#D24000';
    const description = input.description ?? '';
    const onlineEnabled = input.orderChannels?.includes('online') ?? false;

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
        profile: {
          ...(description ? { description } : {}),
          ...(input.category ? { categories: [input.category] } : {}),
          ...(input.cuisines?.length ? { cuisines: input.cuisines } : {}),
          phone,
          ...(identity.email ? { email: identity.email } : {}),
        },
      });

      await tx.insert(venues).values({
        id: venueId,
        businessId,
        slug: input.slug,
        name: input.venueName,
        currency: 'GHS',
        timeZone: 'Africa/Accra',
        published: false,
        profile: {
          initials: initialsOf(input.venueName),
          description: { en: description },
          location: { label: input.street ? `${input.street}, ${input.area}` : input.area },
          hours: { timezone: 'Africa/Accra', weekly: weeklyHoursFor(input.hoursPreset) },
          theme: { accent, fontPair: 'cravins', derived: deriveTheme(accent) },
          banner: null,
          logo: null,
          languages: ['en'],
          onlineOrdering: {
            enabled: onlineEnabled,
            pickup: { enabled: onlineEnabled, leadMinutes: 20 },
            delivery: { enabled: false, feePesewas: 0, leadMinutes: 40 },
          },
          offers: [],
        },
        address: {
          ...(input.street ? { address1: input.street } : {}),
          city: input.area,
          country: 'Ghana',
          phone,
          ...(identity.email ? { email: identity.email } : {}),
        },
        services: starterServicesFor(input.orderChannels),
        menuUpdatedAt: at,
      });

      await tx.insert(paymentSettings).values({
        venueId,
        manual: NO_MANUAL,
        updatedAt: at,
      });

      if (tableCount > 0) {
        const codes = Array.from({ length: tableCount }, (_, i) => String(i + 1));
        await tx.insert(diningTables).values(
          codes.map((code) => ({
            id: `tbl_${randomUUID().replaceAll('-', '')}`,
            venueId,
            code,
            label: `Table ${code}`,
          })),
        );
      }

      const [user] = await tx
        .insert(staffUsers)
        .values({
          id: userId,
          clerkUserId: identity.clerkUserId,
          email: identity.email,
          phone,
          phoneUnverified,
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

      return { user: user!, memberships: [membership!], pendingInvites: [] };
    });

    return c.json(await meOf(db, created), 201);
  });

  return app;
}
