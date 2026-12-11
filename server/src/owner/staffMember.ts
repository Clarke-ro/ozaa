import type { staffMemberships, staffUsers } from '../db/schema.ts';
import type { StaffMember } from '../shared/types.ts';

type MembershipRow = typeof staffMemberships.$inferSelect;
type UserRow = typeof staffUsers.$inferSelect;

/** 024 *** 4567: enough for the owner to tell people apart, without showing the number. */
export const masked = (phone: string) => `0${phone.slice(4, 6)} *** ${phone.slice(-4)}`;

/**
 * One person on the owner's staff list. Until they join, the owner sees only what the owner typed
 * on the invite (the first name) and the masked number. Any owner can invite any number, so the
 * person's own name, last activity and PIN stay hidden until they say yes.
 */
export function memberOf(m: MembershipRow, u: UserRow): StaffMember {
  if (m.status === 'invited') {
    return {
      id: m.id,
      firstName: m.invitedName ?? u.firstName,
      role: m.role,
      phoneMasked: masked(u.phone),
      status: m.status,
      lastActiveAt: null,
      hasPin: false,
    } as StaffMember;
  }
  return {
    id: m.id,
    firstName: u.firstName,
    ...(u.lastName ? { lastName: u.lastName } : {}),
    role: m.role,
    phoneMasked: masked(u.phone),
    status: m.status,
    ...(m.joinedAt ? { joinedAt: m.joinedAt.toISOString() } : {}),
    lastActiveAt: m.lastActiveAt?.toISOString() ?? null,
    hasPin: u.pinHash !== null,
  } as StaffMember;
}
