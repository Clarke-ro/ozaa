import { and, eq, inArray, isNull, ne } from 'drizzle-orm';
import type { Context } from 'hono';
import type { Db } from '../db/client.ts';
import { staffMemberships, staffUsers, venues } from '../db/schema.ts';
import { Problem } from '../http/problem.ts';
import type { StaffPrefs, StaffRole, StaffUser } from '../shared/types.ts';
import type { Nudge } from '../live/venueEvents.ts';
import type { ClerkIdentity, VerifyOwner } from './clerk.ts';

export type OwnerDeps = { db: Db; verify: VerifyOwner | null; now: () => number; nudge?: Nudge };

const ACTIVE_EVERY_MS = 60_000;

type UserRow = typeof staffUsers.$inferSelect;
type MembershipRow = typeof staffMemberships.$inferSelect;
/**
 * Who is calling. `memberships` are the teams they work on now, and the only ones any /owner
 * check looks at. `pendingInvites` wait for them to accept (POST /me/invites/{id}/accept) and give
 * no access until then. `identity` is what Clerk says about them, including the email Clerk checked.
 */
export type SignedIn = {
  user: UserRow;
  memberships: MembershipRow[];
  pendingInvites: MembershipRow[];
  identity: ClerkIdentity;
};

/** An invite that waits for the person to say yes in the app. */
export const waitsForAccept = (m: MembershipRow) => m.status === 'invited' && m.needsAccept;

/**
 * The signed-in staff member, or a Problem. Clerk proves who they are; Cravins decides what they
 * may do. The first sign-in links the Clerk user to the staff record with the same verified email
 * (staff sign in by email code for now, because Clerk won't text Ghana numbers yet) or phone.
 * After that the Clerk user id finds them.
 *
 * An invite made for a brand-new person turns active on their first sign-in: signing in with the
 * invited email or phone proves it was meant for them. An invite to someone who already had an
 * account waits for them to accept it (waitsForAccept).
 */
export async function signedIn(c: Context, deps: OwnerDeps): Promise<SignedIn> {
  if (!deps.verify)
    throw new Problem(503, 'sign_in_not_ready', 'Sign-in is not set up on this server yet.');
  const token = c.req.header('Authorization')?.replace(/^Bearer /, '');
  const identity = token
    ? await deps.verify(token, { origin: c.req.header('Origin') ?? null })
    : null;
  if (!identity) throw new Problem(401, 'unauthorized', 'Sign in again.');
  const { db } = deps;

  let [user] = await db
    .select()
    .from(staffUsers)
    .where(eq(staffUsers.clerkUserId, identity.clerkUserId));
  // Only a row no other Clerk user has claimed can be linked.
  if (!user && identity.email) {
    [user] = await db
      .update(staffUsers)
      .set({ clerkUserId: identity.clerkUserId })
      .where(and(eq(staffUsers.email, identity.email), isNull(staffUsers.clerkUserId)))
      .returning();
  }
  if (!user && identity.phone) {
    [user] = await db
      .update(staffUsers)
      .set({ clerkUserId: identity.clerkUserId })
      .where(and(eq(staffUsers.phone, identity.phone), isNull(staffUsers.clerkUserId)))
      .returning();
  }
  // If two parallel requests arrive on first sign-in, the other may have just claimed this row.
  if (!user) {
    [user] = await db
      .select()
      .from(staffUsers)
      .where(eq(staffUsers.clerkUserId, identity.clerkUserId));
  }
  if (!user)
    throw new Problem(
      403,
      'not_staff',
      'You are not on a Cravins team. Ask your venue owner for an invite.',
    );
  // Keep the phone in step with Clerk: a number changed in Clerk shows up here on the next call.
  // A number Clerk shows is a checked one, so it is no longer "typed, unchecked".
  if (identity.phone && (identity.phone !== user.phone || user.phoneUnverified)) {
    [user] = await db
      .update(staffUsers)
      .set({ phone: identity.phone, phoneUnverified: false })
      .where(eq(staffUsers.id, user.id))
      .returning();
    if (!user) throw new Problem(401, 'unauthorized', 'Sign in again.');
  }
  const at = new Date(deps.now());
  // The app polls every few seconds, so this runs a lot: read first, and write only what changed.
  const current = () =>
    db
      .select()
      .from(staffMemberships)
      .where(and(eq(staffMemberships.userId, user.id), ne(staffMemberships.status, 'removed')));
  let all = await current();
  const joinsNow = all.filter((m) => m.status === 'invited' && !m.needsAccept);
  if (joinsNow.length) {
    await db
      .update(staffMemberships)
      .set({ status: 'active', joinedAt: at })
      .where(
        inArray(
          staffMemberships.id,
          joinsNow.map((m) => m.id),
        ),
      );
  }
  // "Last active" only needs to be right to the minute. A pending invite is not activity.
  const stale = all.filter(
    (m) =>
      !waitsForAccept(m) &&
      (m.status === 'invited' ||
        !m.lastActiveAt ||
        at.getTime() - m.lastActiveAt.getTime() >= ACTIVE_EVERY_MS),
  );
  if (stale.length) {
    await db
      .update(staffMemberships)
      .set({ lastActiveAt: at })
      .where(
        inArray(
          staffMemberships.id,
          stale.map((m) => m.id),
        ),
      );
    all = await current();
  }
  const memberships = all.filter((m) => !waitsForAccept(m));
  const pendingInvites = all.filter(waitsForAccept);
  // Someone with only a pending invite can still sign in, to see it and say yes or no.
  if (memberships.length === 0 && pendingInvites.length === 0)
    throw new Problem(403, 'not_staff', 'You are not on any team right now.');
  return { user, memberships, pendingInvites, identity };
}

// The app's own defaults (src/features/owner/screens/settings/useProfile.ts). A saved profile
// only holds what the person changed; the reply always carries the full set.
const DEFAULT_PREFS: StaffPrefs = {
  language: 'en',
  appearance: 'system',
  soundForNewOrders: true,
};

export function prefsOf(saved: unknown): StaffPrefs {
  const p = (saved ?? {}) as Partial<StaffPrefs>;
  return {
    language: p.language ?? DEFAULT_PREFS.language,
    appearance: p.appearance ?? DEFAULT_PREFS.appearance,
    soundForNewOrders: p.soundForNewOrders ?? DEFAULT_PREFS.soundForNewOrders,
  };
}

/** GET /me: the person and the venues they can manage. */
export async function meOf(
  db: Db,
  who: Pick<SignedIn, 'user' | 'memberships'> & { pendingInvites?: MembershipRow[] },
): Promise<StaffUser> {
  const pending = who.pendingInvites ?? [];
  const ids = [...who.memberships, ...pending].map((m) => m.venueId);
  const names = await db
    .select({ id: venues.id, name: venues.name })
    .from(venues)
    .where(inArray(venues.id, ids));
  return {
    id: who.user.id,
    firstName: who.user.firstName,
    lastName: who.user.lastName,
    phone: who.user.phone,
    email: who.user.email,
    photo: (who.user.photo as StaffUser['photo']) ?? null,
    prefs: prefsOf(who.user.prefs),
    venues: who.memberships.map((m) => ({
      venueId: m.venueId,
      name: names.find((v) => v.id === m.venueId)?.name ?? '',
      role: m.role,
    })),
    pendingInvites: pending.map((m) => ({
      id: m.id,
      venueId: m.venueId,
      name: names.find((v) => v.id === m.venueId)?.name ?? '',
      role: m.role,
    })),
  };
}

/**
 * What each role may do (StaffRole in the contract): the owner everything, including payment
 * settings and staff; a manager everything else; waiters orders and waiter calls; kitchen moves
 * orders along. Checked on every /owner call against the venue in the request.
 */
export const ROLES = {
  payments: ['owner'],
  orders: ['owner', 'manager', 'waiter', 'kitchen', 'viewer'],
  markPaid: ['owner', 'manager', 'waiter'],
  moveOrder: ['owner', 'manager', 'waiter', 'kitchen'],
  menu: ['owner', 'manager'],
  // Scanning cards, adding stamps and confirming reward codes at the counter.
  loyaltyDesk: ['owner', 'manager', 'waiter', 'staff_scanner'],
} satisfies Record<string, StaffRole[]>;

/** The caller's role at this venue, if it is one of `allowed`; otherwise 403. */
export function roleAt(who: SignedIn, venueId: string, allowed: StaffRole[]): StaffRole {
  const membership = who.memberships.find((m) => m.venueId === venueId);
  if (!membership || !allowed.includes(membership.role)) {
    throw new Problem(403, 'forbidden', 'Your role can’t do this here.');
  }
  return membership.role;
}
