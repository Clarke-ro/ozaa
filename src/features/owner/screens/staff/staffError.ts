import { ApiError } from '@/lib/api/errors';

// The staff calls' 409 codes the owner can do something about (api/openapi.yaml, owner staff).
const KEYS: Record<string, string> = {
  works_elsewhere: 'ownerStaff.err.worksElsewhere',
  not_joined: 'ownerStaff.err.notJoined',
  phone_unverified: 'ownerStaff.err.phoneUnverified',
  already_staff: 'ownerStaff.err.alreadyStaff',
};

/** The words for a failed staff change: a known reason, or the plain "couldn't save". */
export function staffErrorKey(error: unknown): string {
  return (error instanceof ApiError && KEYS[error.code]) || 'ownerKit.saveFailed';
}
