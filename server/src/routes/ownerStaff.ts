import { Hono, type Context } from 'hono';
import { and, eq, ne } from 'drizzle-orm';
import { z } from 'zod';
import { recordActivity, staffActor } from '../activity/log.ts';
import { staffMemberships, staffUsers } from '../db/schema.ts';
import { body, Problem } from '../http/problem.ts';
import type { ClerkAdmin } from '../owner/clerkAdmin.ts';
import {
  roleAt,
  ROLES,
  signedIn,
  waitsForAccept,
  type OwnerDeps,
  type SignedIn,
} from '../owner/staff.ts';
import { memberOf } from '../owner/staffMember.ts';
import { venueRowById } from '../venues/venueData.ts';

type MembershipRow = typeof staffMemberships.$inferSelect;
type UserRow = typeof staffUsers.$inferSelect;

// Anyone but an owner: a second owner could change where the money goes, so that stays a
// support step (the app's invite form leaves "owner" out for the same reason).
const ROLE = z.enum(['manager', 'waiter', 'kitchen', 'viewer', 'staff_scanner']);
const inviteBody = z.object({
  phone: z.string().regex(/^\+233\d{9}$/),
  email: z.email().max(254).optional(),
  firstName: z.string().trim().min(1).max(40),
  role: ROLE,
});
const updateBody = z
  .object({ role: ROLE, tableCodes: z.array(z.string().max(12)).max(200) })
  .partial()
  .refine((u) => u.role !== undefined || u.tableCodes !== undefined, 'Send a role or tables.');

/** The venues this person owns. */
const ownedBy = (who: SignedIn) =>
  new Set(who.memberships.filter((m) => m.role === 'owner').map((m) => m.venueId));

/** Staff (api/openapi.yaml owner staff). Owner only: who works here is the owner's call. */
export function ownerStaffRoutes(deps: OwnerDeps & { clerkAdmin: ClerkAdmin | null }) {
  const app = new Hono();
  const { db } = deps;

  const ownerAt = async (c: Context) => {
    const who = await signedIn(c, deps);
    const venueId = c.req.param('venueId') ?? '';
    roleAt(who, venueId, ROLES.payments);
    await venueRowById(db, venueId);
    return { who, venueId };
  };

  /** Their memberships that aren't removed, apart from invites still waiting for a yes. */
  const jobsOf = async (userId: string) =>
    (
      await db
        .select()
        .from(staffMemberships)
        .where(and(eq(staffMemberships.userId, userId), ne(staffMemberships.status, 'removed')))
    ).filter((m) => !waitsForAccept(m));

  /**
   * True when they also work at a venue this owner doesn't own. Their Clerk sign-in and PIN are
   * shared by every job, so one owner must not sign them out or wipe their PIN for another.
   */
  const worksElsewhere = async (who: SignedIn, userId: string) => {
    const owned = ownedBy(who);
    return (await jobsOf(userId)).some((m) => !owned.has(m.venueId));
  };

  app.get('/owner/venues/:venueId/staff', async (c) => {
    const { venueId } = await ownerAt(c);
    const rows = await db
      .select()
      .from(staffMemberships)
      .innerJoin(staffUsers, eq(staffUsers.id, staffMemberships.userId))
      .where(and(eq(staffMemberships.venueId, venueId), ne(staffMemberships.status, 'removed')));
    return c.json({ items: rows.map((r) => memberOf(r.staff_memberships, r.staff_users)) });
  });

  /**
   * Invites someone: their staff record (found by phone, or made now), a membership here, and a
   * Clerk sign-in for their email so they can sign in straight away. Re-inviting someone who was
   * removed brings them back. Someone who already has a Cravins account must accept in the app.
   */
  app.post('/owner/venues/:venueId/staff', async (c) => {
    const { who, venueId } = await ownerAt(c);
    const input = await body(c, inviteBody);
    const email = input.email?.toLowerCase() ?? null;
    let [user] = await db.select().from(staffUsers).where(eq(staffUsers.phone, input.phone));
    if (user?.phoneUnverified) {
      // That number was typed at signup and never checked, so it may not be theirs at all.
      throw new Problem(
        409,
        'phone_unverified',
        'That number is on a Cravins account that hasn’t confirmed it. Check the number, or ask Cravins support.',
      );
    }
    if (email) {
      const [sameEmail] = await db.select().from(staffUsers).where(eq(staffUsers.email, email));
      if (sameEmail && sameEmail.id !== user?.id) {
        throw new Problem(409, 'email_taken', 'Someone else on Cravins signs in with that email.');
      }
    }
    // Someone with a sign-in, or a job at another venue, already has an account: the invite
    // waits for their yes. A record the invite makes now joins on their first sign-in, because
    // signing in with the invited email or phone proves it is theirs.
    const elsewhere = user ? (await jobsOf(user.id)).filter((m) => m.venueId !== venueId) : [];
    const needsAccept = Boolean(user && (user.clerkUserId || elsewhere.length > 0));
    if (!user) {
      [user] = await db
        .insert(staffUsers)
        .values({
          id: `usr_${crypto.randomUUID().replaceAll('-', '')}`,
          phone: input.phone,
          email,
          firstName: input.firstName,
        })
        .returning();
    } else if (email && !user.email) {
      // The email becomes their sign-in. Another venue's owner must not be able to put their own
      // email on someone's account and sign in as them, so it is only added for a person with no
      // sign-in yet who works nowhere but the inviting owner's venues.
      const owned = ownedBy(who);
      if (user.clerkUserId || elsewhere.some((m) => !owned.has(m.venueId))) {
        throw new Problem(
          409,
          'email_not_yours',
          'That number already has a Cravins account. Invite them without an email; they add it themselves.',
        );
      }
      [user] = await db
        .update(staffUsers)
        .set({ email })
        .where(eq(staffUsers.id, user.id))
        .returning();
    }
    user = user!;
    const [current] = await db
      .select()
      .from(staffMemberships)
      .where(and(eq(staffMemberships.venueId, venueId), eq(staffMemberships.userId, user.id)));
    if (current && current.status !== 'removed')
      throw new Problem(409, 'already_staff', 'They are already on your team.');

    // Their Clerk sign-in, made before the membership so a Clerk failure leaves nothing half done.
    if (user.email && !user.clerkUserId) {
      if (!deps.clerkAdmin)
        throw new Problem(503, 'sign_in_not_ready', 'Sign-in is not set up on this server yet.');
      const clerkUserId = await deps.clerkAdmin.ensureUser({
        email: user.email,
        firstName: user.firstName,
      });
      [user] = await db
        .update(staffUsers)
        .set({ clerkUserId })
        .where(eq(staffUsers.id, user.id))
        .returning();
      user = user!;
    }
    const values = {
      role: input.role,
      status: 'invited' as const,
      tableCodes: [],
      joinedAt: null,
      lastActiveAt: null,
      needsAccept,
      invitedName: input.firstName,
    };
    const [member] = current
      ? await db
          .update(staffMemberships)
          .set(values)
          .where(eq(staffMemberships.id, current.id))
          .returning()
      : await db
          .insert(staffMemberships)
          .values({
            id: `mem_${crypto.randomUUID().replaceAll('-', '')}`,
            venueId,
            userId: user.id,
            ...values,
          })
          .returning();
    await recordActivity(deps, {
      venueId,
      category: 'shift',
      action: 'staff.invited',
      title: `Invited ${input.firstName} as ${input.role}`,
      detail: null,
      actor: staffActor(who, 'owner'),
      target: { type: 'staff', id: member!.id },
    });
    return c.json(memberOf(member!, user), 201);
  });

  /** A teammate at this venue, never the owner (whose role and access only support changes). */
  const teammate = async (c: Context, venueId: string) => {
    const [row] = await db
      .select()
      .from(staffMemberships)
      .innerJoin(staffUsers, eq(staffUsers.id, staffMemberships.userId))
      .where(
        and(
          eq(staffMemberships.id, c.req.param('staffId') ?? ''),
          eq(staffMemberships.venueId, venueId),
          ne(staffMemberships.status, 'removed'),
        ),
      );
    if (!row) throw new Problem(404, 'not_found', 'That person is not on your team.');
    return row;
  };
  const notOwner = (m: MembershipRow, code: string, detail: string) => {
    if (m.role === 'owner') throw new Problem(409, code, detail);
  };
  /** An invite nobody has accepted can be removed, nothing more: it may not be theirs yet. */
  const joined = (m: MembershipRow, detail: string) => {
    if (m.status !== 'active') throw new Problem(409, 'not_joined', detail);
  };

  app.patch('/owner/venues/:venueId/staff/:staffId', async (c) => {
    const { who, venueId } = await ownerAt(c);
    const row = await teammate(c, venueId);
    notOwner(row.staff_memberships, 'owner_role', "The owner's role can't be changed.");
    const input = updateBody.safeParse(await c.req.json().catch(() => null));
    if (!input.success) throw new Problem(400, 'validation', 'Send a role or tables.');
    const [member] = await db
      .update(staffMemberships)
      .set(input.data)
      .where(eq(staffMemberships.id, row.staff_memberships.id))
      .returning();
    const parts: string[] = [];
    if (input.data.role) parts.push(`Role: ${input.data.role}`);
    if (input.data.tableCodes) parts.push(`${input.data.tableCodes.length} tables assigned`);
    await recordActivity(deps, {
      venueId,
      category: 'shift',
      action: 'staff.updated',
      title: `Updated ${row.staff_users.firstName}`,
      detail: parts.join(' · ') || null,
      actor: staffActor(who, 'owner'),
      target: { type: 'staff', id: member!.id },
    });
    return c.json(memberOf(member!, row.staff_users));
  });

  /**
   * Removes them from this venue. If they work nowhere else, they are signed out on every device
   * too. Someone who also works for another owner stays signed in for that job.
   */
  app.delete('/owner/venues/:venueId/staff/:staffId', async (c) => {
    const { who, venueId } = await ownerAt(c);
    const row = await teammate(c, venueId);
    notOwner(row.staff_memberships, 'owner_role', "The owner can't be removed.");
    await db
      .update(staffMemberships)
      .set({ status: 'removed', needsAccept: false })
      .where(eq(staffMemberships.id, row.staff_memberships.id));
    if (
      row.staff_memberships.status === 'active' &&
      !(await worksElsewhere(who, row.staff_users.id))
    ) {
      await signOutEverywhere(deps.clerkAdmin, row.staff_users);
    }
    await recordActivity(deps, {
      venueId,
      category: 'shift',
      action: 'staff.removed',
      title: `Removed ${row.staff_users.firstName} from team`,
      detail: null,
      actor: staffActor(who, 'owner'),
      target: { type: 'staff', id: row.staff_memberships.id },
    });
    return c.body(null, 204);
  });

  app.post('/owner/venues/:venueId/staff/:staffId/reset-pin', async (c) => {
    const { who, venueId } = await ownerAt(c);
    const row = await teammate(c, venueId);
    notOwner(row.staff_memberships, 'owner_pin', 'The owner changes their own PIN in Settings.');
    joined(row.staff_memberships, 'They haven’t joined yet, so there is no PIN to reset.');
    if (await worksElsewhere(who, row.staff_users.id)) {
      throw new Problem(
        409,
        'works_elsewhere',
        'They also work at a restaurant you don’t own, so only they can change their PIN.',
      );
    }
    await db
      .update(staffUsers)
      .set({ pinHash: null, pinDeviceId: null, pinFails: 0 })
      .where(eq(staffUsers.id, row.staff_users.id));
    await recordActivity(deps, {
      venueId,
      category: 'shift',
      action: 'shift.pin_reset',
      title: `Reset PIN for ${row.staff_users.firstName}`,
      detail: null,
      actor: staffActor(who, 'owner'),
      target: { type: 'staff', id: row.staff_memberships.id },
    });
    return c.body(null, 204);
  });

  app.post('/owner/venues/:venueId/staff/:staffId/sign-out', async (c) => {
    const { who, venueId } = await ownerAt(c);
    const row = await teammate(c, venueId);
    notOwner(row.staff_memberships, 'owner_sign_out', 'The owner signs out in Settings.');
    joined(row.staff_memberships, 'They haven’t joined yet, so there is nothing to sign out.');
    if (await worksElsewhere(who, row.staff_users.id)) {
      throw new Problem(
        409,
        'works_elsewhere',
        'They also work at a restaurant you don’t own, so they can’t be signed out from here. Remove them instead.',
      );
    }
    await signOutEverywhere(deps.clerkAdmin, row.staff_users);
    await recordActivity(deps, {
      venueId,
      category: 'shift',
      action: 'shift.signed_out',
      title: `Ended shift for ${row.staff_users.firstName}`,
      detail: null,
      actor: staffActor(who, 'owner'),
      target: { type: 'staff', id: row.staff_memberships.id },
    });
    return c.body(null, 204);
  });

  return app;
}

async function signOutEverywhere(admin: ClerkAdmin | null, user: UserRow) {
  if (admin && user.clerkUserId) await admin.revokeSessions(user.clerkUserId);
}
