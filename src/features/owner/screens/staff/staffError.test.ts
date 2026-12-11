import { ApiError } from '@/lib/api/errors';
import { staffErrorKey } from './staffError';

test('staff errors the owner can act on get their own words', () => {
  const err = (code: string) => new ApiError(409, code, 'Conflict');
  expect(staffErrorKey(err('works_elsewhere'))).toBe('ownerStaff.err.worksElsewhere');
  expect(staffErrorKey(err('not_joined'))).toBe('ownerStaff.err.notJoined');
  expect(staffErrorKey(err('phone_unverified'))).toBe('ownerStaff.err.phoneUnverified');
  expect(staffErrorKey(err('already_staff'))).toBe('ownerStaff.err.alreadyStaff');
});

test('anything else is the plain "save failed"', () => {
  expect(staffErrorKey(new ApiError(409, 'something_new', 'Conflict'))).toBe('ownerKit.saveFailed');
  expect(staffErrorKey(new Error('offline'))).toBe('ownerKit.saveFailed');
});
