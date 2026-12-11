import { setupOf } from './worldLookups';
import { DEMO_CODE, DEMO_TABLE_KEY } from './demo';
import { keyOfTable } from './tableKeys';
import type { ApiClient } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { rememberOpenOrder } from './openOrder';
import { nextId, publicVenue, STAFF, venueBySlug } from './world';
import { accessOf, sessionOf } from './mockRules';
import type { MockContext } from './mockContext';
import type { World } from './worldTypes';
import type { StaffPrefs, StaffUser } from '@/lib/api/types';
import { mockUploadedImage } from './mediaRegistry';

const DEFAULT_PREFS: StaffPrefs = {
  language: 'en',
  appearance: 'system',
  soundForNewOrders: true,
  notify: { order: true, call: true, bill: true, guest_note: true, review: true },
};

/** The profile extras for a staff member, with defaults until they change something. */
export function profileOf(world: World, phone: string) {
  const staff = STAFF.find((person) => person.phone === phone);
  return (
    world.profiles.get(phone) ?? {
      firstName: staff?.firstName ?? 'Owner',
      lastName: null,
      email: null,
      photo: null,
      phone,
      prefs: DEFAULT_PREFS,
    }
  );
}

/** Mock calls: the loyalty code, the signed-in profile and the guest session. */
export function mockAuthCalls(ctx: MockContext) {
  const { world, tokens, now, gate } = ctx;
  const meOf = (phone: string): StaffUser => {
    const profile = profileOf(world, phone);
    const venueName = (venueId: string) =>
      Object.values(world.venues).find((venue) => venue.id === venueId)?.name ?? '';
    // Jobs added by an invite they accepted, beside the sample staff list.
    const joined = world.staff
      .filter((s) => s.phone === phone && s.status === 'active' && s.needsAccept === false)
      .map((s) => ({ venueId: s.venueId, name: venueName(s.venueId), role: s.role }));
    const pendingInvites = world.staff
      .filter((s) => s.phone === phone && s.status === 'invited' && s.needsAccept)
      .map((s) => ({ id: s.id, venueId: s.venueId, name: venueName(s.venueId), role: s.role }));
    return {
      id: `usr_${phone.slice(-4)}`,
      firstName: profile.firstName,
      lastName: profile.lastName,
      phone: profile.phone,
      email: profile.email,
      photo: profile.photo,
      prefs: profile.prefs,
      venues: STAFF.filter((person) => person.phone === phone)
        .flatMap((person) => {
          const venue = world.venues[person.slug];
          return venue ? [{ venueId: venue.id, name: venue.name, role: person.role }] : [];
        })
        .concat(joined),
      pendingInvites,
    };
  };
  /** One of the signed-in person's own invites that still waits for a yes. */
  const myInvite = (membershipId: string) => {
    const { phone } = accessOf(world, tokens);
    const invite = world.staff.find(
      (s) => s.id === membershipId && s.phone === phone && s.status === 'invited' && s.needsAccept,
    );
    if (!invite) throw new ApiError(404, 'invite_not_found', 'That invite is not open any more');
    return { phone, invite };
  };
  // Loyalty only: owners and staff sign in through mockOwnerAuth, the stand-in for Clerk.
  const verifyOtp: ApiClient['verifyOtp'] = async (body) => {
    await gate();
    const fails = world.otpFails.get(body.phone) ?? 0;
    if (fails >= 3) throw new ApiError(429, 'rate_limited', 'Too many tries');
    if (body.code !== DEMO_CODE) {
      world.otpFails.set(body.phone, fails + 1);
      throw new ApiError(401, 'bad_code', 'That code is wrong');
    }
    world.otpFails.set(body.phone, 0);
    const accessToken = `acc_${body.purpose}_${body.phone}`;
    world.access.set(accessToken, { phone: body.phone, purpose: body.purpose });
    return { accessToken, expiresAt: new Date(now() + 3600_000).toISOString() };
  };

  return {
    verifyOtp,
    async requestOtp() {
      await gate();
      // As on the server: texts go to a table visit, or a visit whose order has been paid, so a
      // bare menu link can't be used to send codes to any number.
      const session = sessionOf(world, tokens);
      const paid = world.orders.some(
        ({ order }) => order.id === session.orderId && order.paidPesewas > 0,
      );
      if (session.tableCode === null && !paid)
        throw new ApiError(
          403,
          'otp_needs_table',
          'Scan the code on your table to join, or join after you pay for an order.',
        );
      return { expiresInSeconds: 300, resendInSeconds: 30 };
    },
    async getMe() {
      await gate();
      const row = accessOf(world, tokens);
      const me = meOf(row.phone);
      // Signed in, but on no team: the server answers the same way (api/openapi.yaml, getMe).
      if (me.venues.length === 0 && (me.pendingInvites ?? []).length === 0)
        throw new ApiError(403, 'not_staff', 'This number is not on a Cravins team');
      return me;
    },
    async acceptMyInvite(membershipId) {
      await gate();
      const { phone, invite } = myInvite(membershipId);
      invite.status = 'active';
      invite.needsAccept = false;
      invite.joinedAt = new Date(now()).toISOString();
      return meOf(phone);
    },
    async declineMyInvite(membershipId) {
      await gate();
      const { invite } = myInvite(membershipId);
      world.staff = world.staff.filter((s) => s !== invite);
    },
    async updateMyProfile(body) {
      await gate();
      const { phone } = accessOf(world, tokens);
      const current = profileOf(world, phone);
      if (body.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.email))
        throw new ApiError(422, 'email_not_valid', 'Check the email address');
      // Like the server: the email is the one the sign-in checked. The mock signs in by phone,
      // so it checks no email, and only the current one can be sent back.
      if (body.email !== undefined && body.email !== current.email)
        throw new ApiError(
          422,
          'email_not_verified',
          'Your email comes from how you sign in. Sign in with the new email to change it.',
        );
      world.profiles.set(phone, {
        ...current,
        firstName: body.firstName?.trim() || current.firstName,
        lastName: body.lastName === undefined ? current.lastName : body.lastName,
        email: body.email === undefined ? current.email : body.email,
        photo:
          body.photoMediaId === undefined
            ? current.photo
            : body.photoMediaId === null
              ? null
              : (mockUploadedImage(body.photoMediaId) ?? current.photo),
        prefs: body.prefs ?? current.prefs,
      });
      return meOf(phone);
    },
    async createGuestSession(body) {
      await gate();
      const venue = venueBySlug(world, body.venueSlug);
      const tableCode = body.tableCode ?? null;
      const known = world.tables[venue.id]?.find((table) => table.code === tableCode);
      if (tableCode && !/^([1-9]|[1-3]\d|40)$/.test(tableCode) && !known) {
        throw new ApiError(404, 'venue_not_found', 'That table code is not in this venue');
      }
      // Like the server: a table visit needs the key in the table's QR code. Sample codes with
      // no table row take the sample key.
      if (tableCode && body.tableKey !== (known ? keyOfTable(known) : DEMO_TABLE_KEY)) {
        throw new ApiError(
          403,
          'table_key_invalid',
          'This table’s QR code has changed. Scan the code on your table again, or ask a member of staff.',
        );
      }
      const token = `gst_${venue.slug}_${tableCode ?? 'walkin'}_${nextId(world, 's')}`;
      const open = world.orders.find(
        (item) =>
          item.order.venueId === venue.id &&
          item.order.tableCode === tableCode &&
          item.order.status !== 'served' &&
          item.order.status !== 'cancelled',
      );
      const orderId = open?.order.id ?? null;
      world.sessions.set(token, {
        slug: venue.slug,
        tableCode,
        orderId,
        startedAt: new Date(now()).toISOString(),
      });
      rememberOpenOrder(token, orderId);
      // The guest's copy of the table never carries its key (no qrUrl), like the server's.
      const table = tableCode
        ? {
            id: known?.id ?? `tbl_${tableCode}`,
            code: tableCode,
            label: known?.label ?? `Table ${tableCode}`,
          }
        : undefined;
      return {
        guestToken: token,
        // Like the server: a table visit lasts 2 hours, a venue-link visit 4.
        expiresAt: new Date(now() + (tableCode ? 2 : 4) * 3600_000).toISOString(),
        venue: publicVenue(
          venue,
          world.notices[venue.slug],
          now(),
          world.paymentSettings[venue.id],
          setupOf(world, venue),
          world.written
            .filter((review) => review.venueId === venue.id)
            .map((review) => review.stars),
        ),
        table,
      };
    },
    async deleteAccount() {
      await gate();
    },
  } satisfies Partial<ApiClient>;
}
